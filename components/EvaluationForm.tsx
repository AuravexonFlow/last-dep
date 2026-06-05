"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  getSchemaForIndicator,
  RATING_SCALE_DESCRIPTIONS,
  type FormField,
  type IndicatorSchema,
} from "@/lib/evaluationSchemas";
import { calculateIndicatorScore, percentageToBand, bandToLabel } from "@/lib/gradingEngine";
import { createClient as createBrowserClient } from "@/utils/supabase/client";

export type EvaluationFormProps = {
  indicatorCode: string;
  perspectiveId: number;
  schoolSlug: string;
  onSuccess?: () => void;
  inline?: boolean;
  externalFormData?: Record<string, unknown>;
  onFormDataChange?: (data: Record<string, unknown>) => void;
};

function clampNumber(value: unknown, min: number, max: number): number | null {
  const num = Number(value);
  if (!Number.isFinite(num)) return null;
  return Math.max(min, Math.min(max, num));
}

export default function EvaluationForm({
  indicatorCode,
  perspectiveId,
  schoolSlug,
  onSuccess,
  inline,
  externalFormData,
  onFormDataChange,
}: EvaluationFormProps) {
  const schema = useMemo(() => getSchemaForIndicator(indicatorCode), [indicatorCode]);
  const [internalFormData, setInternalFormData] = useState<Record<string, unknown>>({});
  const formData = externalFormData ?? internalFormData;
  const setFormData = useCallback(
    (updater: (prev: Record<string, unknown>) => Record<string, unknown>) => {
      const next = updater(formData);
      if (onFormDataChange) {
        onFormDataChange(next);
      } else {
        setInternalFormData(next);
      }
    },
    [formData, onFormDataChange]
  );

  const [files, setFiles] = useState<FileList | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [computedScore, setComputedScore] = useState<number | null>(null);

  // Auto-calculate score whenever form data changes
  useEffect(() => {
    if (!schema) return;
    const score = calculateIndicatorScore(indicatorCode, formData);
    setComputedScore(score);
  }, [formData, indicatorCode, schema]);

  // Auto-populate readonly fields (average, mid, marks) from grade-column values
  useEffect(() => {
    if (!schema) return;

    let needsUpdate = false;
    const updates: Record<string, Record<string, unknown>> = {};

    for (const field of schema.fields) {
      if (field.type !== 'grade-columns') continue;

      const nested = (formData[field.name] as Record<string, unknown>) || {};
      const columns = field.columns || [];

      if (field.subSubjects && field.subSubjects.length > 0) {
        // Sub-subject mode (1.2.2.7–1.2.2.10): compute average, mid, marks
        const flatValues: number[] = [];
        const gradeColumnTotals: Record<string, number[]> = {};
        columns.forEach((g) => { gradeColumnTotals[g] = []; });

        for (const subName of field.subSubjects) {
          const subGrades = (nested[subName] as Record<string, unknown>) || {};
          for (const g of columns) {
            const v = Number(subGrades[g]);
            if (Number.isFinite(v)) {
              flatValues.push(v);
              gradeColumnTotals[g].push(v);
            }
          }
        }

        const avg = flatValues.length > 0
          ? Math.round(flatValues.reduce((s, v) => s + v, 0) / flatValues.length)
          : null;

        const gradeAverages = Object.values(gradeColumnTotals)
          .map((vals) => (vals.length > 0 ? vals.reduce((s, v) => s + v, 0) / vals.length : null))
          .filter((v): v is number => v !== null);
        const mid = gradeAverages.length > 0
          ? Math.round(gradeAverages.reduce((s, g) => s + g, 0) / gradeAverages.length)
          : null;

        const marks = percentageToBand(mid);

        if (nested['average'] !== avg || nested['mid'] !== mid || nested['marks'] !== marks) {
          needsUpdate = true;
          updates[field.name] = { ...nested, average: avg, mid, marks };
        }
      } else {
        // Single-row mode (1.2.2.1–1.2.2.6): compute average, marks
        const gradeValues = columns
          .map((g) => Number(nested[g]))
          .filter((v) => Number.isFinite(v));
        const avg = gradeValues.length > 0
          ? Math.round(gradeValues.reduce((s, v) => s + v, 0) / gradeValues.length)
          : null;
        const marks = percentageToBand(avg);

        if (nested['average'] !== avg || nested['marks'] !== marks) {
          needsUpdate = true;
          updates[field.name] = { ...nested, average: avg, marks };
        }
      }
    }

    if (needsUpdate) {
      setFormData((prev) => {
        let next = { ...prev };
        for (const [key, val] of Object.entries(updates)) {
          next = { ...next, [key]: val };
        }
        return next;
      });
    }
  }, [formData, schema, indicatorCode]);

  const updateField = useCallback((name: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  }, [setFormData]);

  const updateNestedField = useCallback(
    (parentName: string, key: string, value: unknown) => {
      setFormData((prev) => {
        const parent = (prev[parentName] as Record<string, unknown>) || {};
        const nextParent = { ...parent, [key]: value };
        return { ...prev, [parentName]: nextParent };
      });
    },
    [setFormData]
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!schema) {
      setMessage("Unknown indicator code");
      return;
    }

    setMessage(null);
    setLoading(true);

    try {
      const supabase = createBrowserClient();
      const { data: { user } } = await supabase.auth.getUser();
      const userId = user?.id;

      const uploadedUrls: string[] = [];
      if (files && files.length) {
        for (const f of Array.from(files)) {
          const timestamp = Date.now();
          const path = `${userId || "anonymous"}/${timestamp}_${f.name}`;
          const { error: uploadError } = await supabase.storage
            .from("evidence")
            .upload(path, f as File, { cacheControl: "3600", upsert: false })
            .catch((e) => ({ error: e }));
          if (uploadError) {
            console.error("Upload error", uploadError);
            throw new Error("Upload failed");
          }
          const { data: publicData } = supabase.storage.from("evidence").getPublicUrl(path);
          uploadedUrls.push(publicData.publicUrl);
        }
      }

      const payload = {
        title: `${schema.code} - ${schema.title}`,
        perspective_number: perspectiveId,
        schoolSlug,
        indicator_code: indicatorCode,
        form_data: formData,
        files: uploadedUrls,
        academicYear: new Date().getFullYear(),
        term: 1,
      };

      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.error || "Submission failed");

      setMessage(`Submitted ${schema.code} successfully. Score: ${computedScore ?? "—"}/6`);
      setFormData(() => ({}));
      setFiles(null);
      onSuccess?.();
    } catch (err: unknown) {
      console.error(err);
      const msg = err instanceof Error ? err.message : String(err || "Unknown error");
      setMessage(msg);
    } finally {
      setLoading(false);
    }
  }

  if (!schema) {
    return (
      <div className="rounded-2xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">
        No evaluation schema found for indicator <strong>{indicatorCode}</strong>. Please check the indicator code.
      </div>
    );
  }

  const fieldContent = (
    <>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white">{schema.code}</h3>
          <p className="text-sm text-slate-300">{schema.title}</p>
        </div>
        {computedScore != null && (
          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-right">
            <p className="text-xs text-emerald-200">Computed marks</p>
            <p className="text-lg font-black text-emerald-100">{computedScore}/6</p>
            <p className="text-[11px] text-emerald-200/80">{bandToLabel(computedScore)}</p>
          </div>
        )}
      </div>

      {schema.fields.map((field) => (
        <FormFieldRenderer
          key={field.name}
          field={field}
          value={formData[field.name]}
          onChange={(val) => updateField(field.name, val)}
          onNestedChange={(key, val) => updateNestedField(field.name, key, val)}
          formData={formData}
        />
      ))}
    </>
  );

  if (inline) {
    return <div className="space-y-5">{fieldContent}</div>;
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5 rounded-3xl border border-white/10 bg-white/5 p-5 shadow-lg">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold text-white">{schema.code}</h3>
          <p className="text-sm text-slate-300">{schema.title}</p>
        </div>
        {computedScore != null && (
          <div className="rounded-2xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-2 text-right">
            <p className="text-xs text-emerald-200">Computed marks</p>
            <p className="text-lg font-black text-emerald-100">{computedScore}/6</p>
            <p className="text-[11px] text-emerald-200/80">{bandToLabel(computedScore)}</p>
          </div>
        )}
      </div>

      {fieldContent}

      {!inline && (
        <>
          <div>
            <label className="block text-sm font-semibold text-white mb-2">Evidence files (optional)</label>
            <input
              type="file"
              multiple
              onChange={(e) => setFiles(e.target.files)}
              className="block w-full text-sm text-slate-200 file:mr-4 file:rounded-xl file:border-0 file:bg-sky-500 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-sky-400"
            />
          </div>

          {message && (
            <div
              className={`rounded-2xl px-4 py-3 text-sm ${
                message.includes("successfully") || message.includes("Submitted")
                  ? "border border-emerald-400/20 bg-emerald-400/10 text-emerald-100"
                  : "border border-rose-400/20 bg-rose-400/10 text-rose-100"
              }`}
            >
              {message}
            </div>
          )}

          <div className="text-right">
            <button
              type="submit"
              disabled={loading}
              className="rounded-2xl bg-sky-500 px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:opacity-60"
            >
              {loading ? "Submitting…" : "Submit Evaluation"}
            </button>
          </div>
        </>
      )}
    </form>
  );
}

// ---------------------------------------------------------------------------
// Form field renderer
// ---------------------------------------------------------------------------

function FormFieldRenderer({
  field,
  value,
  onChange,
  onNestedChange,
  formData,
}: {
  field: FormField;
  value: unknown;
  onChange: (val: unknown) => void;
  onNestedChange: (key: string, val: unknown) => void;
  formData: Record<string, unknown>;
}) {
  switch (field.type) {
    case "percentage":
    case "number": {
      const numValue = value == null ? "" : String(value);
      const min = field.min ?? 0;
      const max = field.max ?? (field.type === "percentage" ? 100 : undefined);
      return (
        <label className="block">
          <span className="text-sm font-semibold text-white">{field.label}</span>
          <input
            type="number"
            min={min}
            max={max}
            step={field.step || (field.type === "percentage" ? 0.01 : 1)}
            value={numValue}
            onChange={(e) => {
              if (e.target.value === "") { onChange(null); return; }
              const val = Number(e.target.value);
              if (!Number.isFinite(val)) { onChange(null); return; }
              const clamped = field.max != null ? Math.min(field.max, Math.max(field.min ?? 0, val)) : val;
              onChange(clamped);
            }}
            className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
          />
        </label>
      );
    }

    case "rating-1-6": {
      const rating = clampNumber(value, 1, 6);
      return (
        <label className="block">
          <span className="text-sm font-semibold text-white">{field.label}</span>
          <select
            value={rating ?? ""}
            onChange={(e) => onChange(Number(e.target.value))}
            className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
          >
            <option value="">Select rating…</option>
            {[6, 5, 4, 3, 2, 1].map((n) => (
              <option key={n} value={n}>
                {n} — {RATING_SCALE_DESCRIPTIONS[n]}
              </option>
            ))}
          </select>
        </label>
      );
    }

    case "text": {
      return (
        <label className="block">
          <span className="text-sm font-semibold text-white">{field.label}</span>
          <input
            type="text"
            value={String(value || "")}
            onChange={(e) => onChange(e.target.value)}
            className="mt-2 w-full rounded-2xl border border-white/10 bg-slate-950/60 px-4 py-3 text-sm text-white outline-none transition focus:border-sky-400"
          />
        </label>
      );
    }

    case "readonly": {
      // For computed fields, derive value from formData
      let displayValue = value;
      if (displayValue == null && field.name === "percentage" && formData) {
        const total = Number(formData.totalClasses);
        const completed = Number(formData.completedClasses);
        if (Number.isFinite(total) && Number.isFinite(completed) && total > 0) {
          displayValue = Math.round((completed / total) * 100);
        }
      }
      if (displayValue == null && field.name === "marks") {
        // Find the indicator code from parent context — we can't easily here,
        // so we just show the score if it was passed down. The parent
        // component shows the computed score in the header anyway.
        displayValue = "—";
      }
      return (
        <div className="block">
          <span className="text-sm font-semibold text-white">{field.label}</span>
          <div className="mt-2 rounded-2xl border border-white/10 bg-slate-950/40 px-4 py-3 text-sm text-slate-300">
            {displayValue != null ? String(displayValue) : "—"}
          </div>
        </div>
      );
    }

    case "grade-columns": {
      const columns = field.columns || [];
      const nested = (value as Record<string, unknown>) || {};

      // When subSubjects are defined, render multiple rows (one per sub-subject)
      if (field.subSubjects && field.subSubjects.length > 0) {
        const displayNames = (nested['_names'] as Record<string, string>) || {};
        return (
          <div className="block">
            <span className="text-sm font-semibold text-white">{field.label}</span>
            <div className="mt-2 overflow-x-auto rounded-2xl border border-white/10">
              <table className="w-full text-sm">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Subject</th>
                    {columns.map((col) => (
                      <th key={col} className="px-3 py-2 text-left font-medium">{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {field.subSubjects.map((subName) => {
                    const subGrades = (nested[subName] as Record<string, unknown>) || {};
                    const customName = displayNames[subName] || '';
                    return (
                      <tr key={subName}>
                        <td className="px-3 py-2">
                          <input
                            type="text"
                            placeholder={subName}
                            value={customName}
                            onChange={(e) => {
                              const newNames = { ...displayNames, [subName]: e.target.value };
                              onNestedChange('_names', { ...newNames });
                            }}
                            className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-xs text-white outline-none transition focus:border-sky-400"
                          />
                        </td>
                        {columns.map((col) => (
                          <td key={col} className="px-3 py-2">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              step={0.01}
                              value={subGrades[col] == null ? "" : String(subGrades[col])}
                              onChange={(e) => {
                                const raw = e.target.value === "" ? null : Number(e.target.value);
                                const val = raw != null && Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : raw;
                                onNestedChange(subName, { ...subGrades, [col]: val });
                              }}
                              className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-sky-400"
                            />
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {field.subFields && field.subFields.length > 0 && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {field.subFields.map((sub) => (
                  <FormFieldRenderer
                    key={sub.name}
                    field={sub}
                    value={nested[sub.name]}
                    onChange={(val) => onNestedChange(sub.name, val)}
                    onNestedChange={() => {}}
                    formData={{ ...formData, ...nested }}
                  />
                ))}
              </div>
            )}
          </div>
        );
      }

      // Original single-row behavior (no subSubjects)
      return (
        <div className="block">
          <span className="text-sm font-semibold text-white">{field.label}</span>
          <div className="mt-2 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-slate-300">
                <tr>
                  {columns.map((col) => (
                    <th key={col} className="px-3 py-2 text-left font-medium">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {columns.map((col) => (
                    <td key={col} className="px-3 py-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.01}
                        value={nested[col] == null ? "" : String(nested[col])}
                        onChange={(e) => {
                          const raw = e.target.value === "" ? null : Number(e.target.value);
                          const val = raw != null && Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : raw;
                          onNestedChange(col, val);
                        }}
                        className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-sky-400"
                      />
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          {field.subFields && field.subFields.length > 0 && (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {field.subFields.map((sub) => (
                <FormFieldRenderer
                  key={sub.name}
                  field={sub}
                  value={nested[sub.name]}
                  onChange={(val) => onNestedChange(sub.name, val)}
                  onNestedChange={() => {}}
                  formData={{ ...formData, ...nested }}
                />
              ))}
            </div>
          )}
        </div>
      );
    }

    case "teacher-marks": {
      const teachers = field.columns || ["T.1", "T.2", "T.3", "T.4"];
      const marksObj = (value as Record<string, number>) || {};
      return (
        <div className="block">
          <span className="text-sm font-semibold text-white">{field.label}</span>
          <div className="mt-2 overflow-x-auto rounded-2xl border border-white/10">
            <table className="w-full text-sm">
              <thead className="bg-white/5 text-slate-300">
                <tr>
                  {teachers.map((t) => (
                    <th key={t} className="px-3 py-2 text-left font-medium">
                      {t}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  {teachers.map((t) => (
                    <td key={t} className="px-3 py-2">
                      <select
                        value={marksObj[t] ?? ""}
                        onChange={(e) => {
                          const val = e.target.value === "" ? null : Number(e.target.value);
                          onNestedChange(t, val);
                        }}
                        className="w-full rounded-xl border border-white/10 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none transition focus:border-sky-400"
                      >
                        <option value="">—</option>
                        {[6, 5, 4, 3, 2, 1].map((n) => (
                          <option key={n} value={n}>
                            {n}
                          </option>
                        ))}
                      </select>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    default:
      return null;
  }
}
