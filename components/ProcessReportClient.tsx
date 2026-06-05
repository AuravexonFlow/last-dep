"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Printer, ArrowLeft, RefreshCcw } from "lucide-react";
import Link from "next/link";
import {
  getIndicatorsForField,
  getSchemaForIndicator,
  FIELD_METADATA,
  type IndicatorSchema,
} from "@/lib/evaluationSchemas";
import {
  calculateIndicatorScore,
  calculateFieldPercentage,
  calculateCriteriaTotal,
  calculateSEQI,
  seqiToOverallBand,
  type EvaluationRecord,
} from "@/lib/gradingEngine";

type ApiEvaluation = {
  id: string;
  indicator_code: string | null;
  form_data: unknown | null;
  score: number | null;
  completion: number | null;
  status: string | null;
  title: string | null;
  perspective_number: number | null;
  created_at: string;
};

type SchoolInfo = {
  id: string;
  name: string;
  slug: string;
};

const CRITERIA_TITLES: Record<string, string> = {
  '1.1.1': 'Reaching the goals of the curriculum (Primary)',
  '1.1.2': 'Achievement in national examination results',
  '1.2.1': 'National level examination results',
  '1.2.2': 'Progress of term test marks',
  '1.2.3': 'Progress of School Based Assessment',
  '1.2.4': 'Analyzing the achievement level',
  '2.1': 'Planning and approach to the lesson',
  '2.2': 'High quality lesson development',
  '2.3': 'Assessment',
  '2.4': 'Exhibiting properly the individual responsibilities and personality',
  '3.1': 'Preparation of plans to implement the curriculum to achieve national educational goals and basic competencies',
  '3.2': 'Implementation of the teaching-learning process in the primary section',
  '3.3': 'Systematic implementation of the assessment process for acquiring learning competencies',
  '3.4': 'Using physical resources productively to create a positive learning environment',
  '3.5': 'Provision of maximum facilities to students who require special attention / support',
  '3.6': 'Productive use of systematic distribution of textbooks, syllabi and teacher instructional manuals',
  '3.7': 'Maintaining class record books',
  '3.8': 'Implementation of projects related to the development of student competencies',
  '4.1': 'Implementation of a proper co-curricular plan',
  '4.2': 'Productive implementation of co-curricular activities in the primary section',
  '4.3': 'Provision of opportunities for physical development of students',
  '4.4': 'Development of students\u2019 potentialities, creativity and personality',
  '4.5': 'Taking steps to inculcate ethics and values',
  '5.1': 'Availability of systematic counseling process',
  '5.2': 'Attendance of students',
  '5.3': 'Implementation of a systematic guidance and counselling process',
  '5.4': 'Providing necessary assistance to students with socio-economic problems',
  '5.5': 'Identification of students\u2019 health and nutritional levels',
  '5.6': 'Ensuring students\u2019 sanitation',
  '5.7': 'Ensuring child protection',
  '5.8': 'Proper maintenance of the canteen',
  '5.9': 'Systematic implementation of disaster management',
  '6.1': 'Implementation of vision and mission in the school',
  '6.2': 'Preparation of the five year and annual implementation plan',
  '6.3': 'Providing effective leadership',
  '6.4': 'Implementing school productive development programmes',
  '6.5': 'Productive implementation of the time table',
  '6.6': 'The starting and the ending of the school day is conducted methodically',
  '6.7': 'Proper management of financial administration in the school',
  '6.8': 'Quality development of school through accurate internal and external evaluation',
  '6.9': 'Effective maintenance of students\u2019 registers',
  '6.10': 'Effective maintenance of staff attendance registers and leave records',
  '6.11': 'Fulfillment of human resources and its systematic monitoring',
  '6.12': 'Make arrangements for the professional development of staff',
  '6.13': 'Maintain a productive system of education management',
  '6.14': 'Maintain a high standard of discipline in the school (Academic and non-academic)',
  '6.15': 'Performance of academic and non-academic staff',
  '6.16': 'Systematic maintenance of files and documents',
  '7.1': 'Maintenance of school premises and map',
  '7.2': 'Proper use of buildings and infrastructure',
  '7.3': 'Effective use and maintenance of furniture and learning aids',
  '7.4': 'Maintenance of inventories',
  '7.5': 'Effective use of laboratory facilities',
  '7.6': 'Productive use and development of library',
  '7.7': 'Productive use and maintenance of computer facilities',
  '7.8': 'Use and maintenance of resources for practical subjects and special units',
  '8.1': 'Getting the participation of parents for educational development',
  '8.2': 'Getting the support from the community for different activities in the school',
  '8.3': 'Productive activation of the School Development Society',
  '8.4': 'Effective communication of day-to-day information about the school',
  '8.5': 'Providing assistance for community development activities',
};

function getTeacherMarks(
  evalRec: ApiEvaluation | undefined
): Record<string, number | null> {
  if (!evalRec?.form_data || typeof evalRec.form_data !== 'object') {
    return { 'T.1': null, 'T.2': null, 'T.3': null, 'T.4': null };
  }
  const fd = evalRec.form_data as Record<string, unknown>;
  const tm = fd.teacherMarks;
  if (!tm || typeof tm !== 'object') {
    return { 'T.1': null, 'T.2': null, 'T.3': null, 'T.4': null };
  }
  const obj = tm as Record<string, unknown>;
  return {
    'T.1': typeof obj['T.1'] === 'number' ? (obj['T.1'] as number) : null,
    'T.2': typeof obj['T.2'] === 'number' ? (obj['T.2'] as number) : null,
    'T.3': typeof obj['T.3'] === 'number' ? (obj['T.3'] as number) : null,
    'T.4': typeof obj['T.4'] === 'number' ? (obj['T.4'] as number) : null,
  };
}

function getDisplayScore(
  schema: IndicatorSchema,
  evalRecord: ApiEvaluation | undefined
): { score: number | null; raw: string } {
  if (!evalRecord) return { score: null, raw: "—" };

  // Prefer computed score from form_data if available
  if (evalRecord.indicator_code && evalRecord.form_data) {
    const computed = calculateIndicatorScore(
      evalRecord.indicator_code,
      evalRecord.form_data
    );
    if (computed != null) {
      return { score: computed, raw: String(computed) };
    }
  }

  if (evalRecord.score != null) {
    return { score: evalRecord.score, raw: String(evalRecord.score) };
  }

  if (evalRecord.completion != null) {
    return { score: null, raw: `${evalRecord.completion}%` };
  }

  return { score: null, raw: "—" };
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
  }).format(d);
}

export default function ProcessReportClient({ slug }: { slug: string }) {
  const [evaluations, setEvaluations] = useState<ApiEvaluation[]>([]);
  const [school, setSchool] = useState<SchoolInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch(
          `/api/school-report?schoolSlug=${encodeURIComponent(slug)}`,
          { signal: controller.signal }
        );
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error || "Failed to load report");
        setSchool(body.school || null);
        setEvaluations(Array.isArray(body.evaluations) ? body.evaluations : []);
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        setError(err instanceof Error ? err.message : "Failed to load report");
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [slug, refreshTick]);

  // Build a map from indicator_code -> evaluation, with fallback to title parsing
  const evalByIndicator = useMemo(() => {
    const map = new Map<string, ApiEvaluation>();
    for (const e of evaluations) {
      // Primary: use indicator_code if present
      let code = e.indicator_code;

      // Fallback: extract indicator code from title (e.g. "1.1.1.1 - Percentage of...")
      if (!code && e.title) {
        const match = String(e.title).match(/^(\d+\.\d+(?:\.\d+)*)\s*-/);
        if (match) code = match[1];
      }

      if (code && !map.has(code)) {
        map.set(code, { ...e, indicator_code: code });
      }
    }
    return map;
  }, [evaluations]);

  const recordsForEngine: EvaluationRecord[] = useMemo(
    () =>
      Array.from(evalByIndicator.values()).map((e) => ({
        indicator_code: e.indicator_code,
        form_data: e.form_data,
        score: e.score,
        completion: e.completion,
      })),
    [evalByIndicator]
  );

  const fieldReports = useMemo(() => {
    return FIELD_METADATA.map((fieldMeta) => {
      const indicators = getIndicatorsForField(fieldMeta.number);
      const fieldPercentage = calculateFieldPercentage(
        fieldMeta.number,
        recordsForEngine
      );

      // Group indicators by criteria
      const criteriaMap = new Map<string, IndicatorSchema[]>();
      for (const ind of indicators) {
        if (!criteriaMap.has(ind.criteriaCode)) {
          criteriaMap.set(ind.criteriaCode, []);
        }
        criteriaMap.get(ind.criteriaCode)!.push(ind);
      }

      const criteriaReports = Array.from(criteriaMap.entries()).map(
        ([criteriaCode, criteriaIndicators]) => {
          const { total, max, percentage } = calculateCriteriaTotal(
            criteriaCode,
            recordsForEngine
          );
          return {
            criteriaCode,
            indicators: criteriaIndicators,
            total,
            max,
            percentage,
          };
        }
      );

      const totalScore = criteriaReports.reduce((s, c) => s + c.total, 0);
      const maxScore = criteriaReports.reduce((s, c) => s + c.max, 0);

      return {
        meta: fieldMeta,
        criteriaReports,
        fieldPercentage,
        totalScore,
        maxScore,
      };
    });
  }, [recordsForEngine]);

  const seqi = useMemo(() => {
    const percentages = fieldReports.map((f) => f.fieldPercentage);
    return calculateSEQI(percentages);
  }, [fieldReports]);

  const printReport = () => window.print();

  if (loading) {
    return (
      <div className="min-h-screen px-4 py-8 text-slate-800">
        <div className="mx-auto max-w-5xl">
          <p className="text-sm text-slate-500">Loading evaluation report...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen px-4 py-8 text-slate-800">
        <div className="mx-auto max-w-5xl">
          <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white px-4 py-6 text-slate-900 sm:px-6 lg:px-8 print:px-0 print:py-0">
      <div className="mx-auto max-w-5xl space-y-8 print:max-w-none">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={`/${slug}/dashboard`}
            className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshTick((v) => v + 1)}
              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
            <button
              type="button"
              onClick={printReport}
              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
          </div>
        </div>

        {/* Header */}
        <header className="border-b-2 border-slate-900 pb-6 print:border-slate-900">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.25em] text-slate-500">
                School Education Quality Report
              </p>
              <h1 className="mt-1 text-3xl font-black text-slate-900">
                {school?.name || slug}
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Process of Evaluation for Assuring the Quality in Education
              </p>
            </div>
            <div className="text-right text-sm text-slate-600">
              <div>Generated: {formatDate(new Date().toISOString())}</div>
              <div>Indicators evaluated: {evaluations.length}</div>
            </div>
          </div>
        </header>

        {/* ── Field 1 – Student Achievement (Primary + Secondary) ── */}
        {fieldReports
          .filter((f) => f.meta.number === 1)
          .map((field) => {
            const criteria11 = field.criteriaReports.find((c) => c.criteriaCode === '1.1.1');
            const criteria112 = field.criteriaReports.find((c) => c.criteriaCode === '1.1.2');
            const criteria121 = field.criteriaReports.find((c) => c.criteriaCode === '1.2.1');
            const criteria122 = field.criteriaReports.find((c) => c.criteriaCode === '1.2.2');
            const CORE_CODES = ['1.2.2.1','1.2.2.2','1.2.2.3','1.2.2.4','1.2.2.5','1.2.2.6'];
            const GROUPED_CODES = ['1.2.2.7','1.2.2.8','1.2.2.9','1.2.2.10'];
            const criteria123 = field.criteriaReports.find((c) => c.criteriaCode === '1.2.3');
            const criteria124 = field.criteriaReports.find((c) => c.criteriaCode === '1.2.4');

            const totalIndicators = field.criteriaReports.reduce((s, c) => s + c.indicators.length, 0);
            const evaluatedIndicators = field.criteriaReports.reduce(
              (s, c) => s + c.indicators.filter((ind) => evalByIndicator.has(ind.code)).length,
              0
            );

            // Helper: extract raw value from form_data
            const getFdValue = (indCode: string, key: string): number | null => {
              const rec = evalByIndicator.get(indCode);
              if (!rec?.form_data || typeof rec.form_data !== 'object') return null;
              const v = (rec.form_data as Record<string, unknown>)[key];
              return typeof v === 'number' && Number.isFinite(v) ? v : null;
            };
            const getFdPct = (indCode: string) => getFdValue(indCode, 'percentage');
            const getIndScore = (indCode: string): number | null => {
              const rec = evalByIndicator.get(indCode);
              if (!rec) return null;
              const schema = getSchemaForIndicator(indCode);
              if (!schema) return null;
              const { score } = getDisplayScore(schema, rec);
              return score;
            };

            // Helper: compute average from flat grade columns (core subjects 1.2.2.1–6)
            const getCoreAvg = (gradesObj: Record<string, unknown> | undefined): number | null => {
              if (!gradesObj) return null;
              const vals = Object.entries(gradesObj)
                .filter(([k]) => /^\d+$/.test(k))
                .map(([, v]) => typeof v === 'number' && Number.isFinite(v) ? v : null)
                .filter((v): v is number => v != null);
              return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null;
            };

            // Helper: compute per-grade averages and mid from nested subjects (1.2.2.7–10)
            const getGroupedGradeData = (subjectsObj: Record<string, unknown> | undefined): { perGrade: number[]; mid: number | null } => {
              if (!subjectsObj) return { perGrade: [], mid: null };
              const ALL_GRADES = ['6', '7', '8', '9', '10', '11'];
              const perGrade: number[] = [];
              for (const g of ALL_GRADES) {
                const subValues = Object.values(subjectsObj)
                  .filter((sv) => sv && typeof sv === 'object' && !Array.isArray(sv))
                  .map((sv) => (sv as Record<string, unknown>)[g])
                  .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
                if (subValues.length) perGrade.push(Math.round(subValues.reduce((s, v) => s + v, 0) / subValues.length));
              }
              const mid = perGrade.length ? Math.round(perGrade.reduce((s, v) => s + v, 0) / perGrade.length) : null;
              return { perGrade, mid };
            };

            // Helper: compute average from stream grades (1.2.2.11–15)
            const getStreamAvg = (streamObj: Record<string, number> | undefined): number | null => {
              if (!streamObj) return null;
              const g12 = streamObj['Grade 12'], g13 = streamObj['Grade 13'];
              const vals = [g12, g13].filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
              return vals.length ? Math.round(vals.reduce((s, v) => s + v, 0) / vals.length) : null;
            };

            return (
              <React.Fragment key={field.meta.number}>
                {/* ─── 1-A: Primary Section ─── */}
                <section className="break-inside-avoid-page print:break-inside-avoid-page">
                  <h2 className="mb-1 text-base font-bold text-slate-900">
                    Evaluation Format 01 — A
                  </h2>
                  <h3 className="mb-1 text-sm font-semibold text-slate-800">
                    Student Achievement — 1.1 Primary Section
                  </h3>
                  <p className="mb-2 text-xs text-slate-600">
                    Name of the school: {school?.name || slug}
                  </p>
                  <div className="mb-2 rounded border border-slate-200 bg-amber-50 px-3 py-2 text-xs text-slate-700 print:bg-white">
                    <span className="font-semibold">Award marks considering the total percentage of students who acquired the required number of competencies at the end of each key stage.</span>
                    <br />
                    Percentage 90% and above — Excellent (06) &nbsp;|&nbsp; 75%-89% — Very Good (05) &nbsp;|&nbsp; 60%-74% — Good (04) &nbsp;|&nbsp; 45%-59% — Satisfactory (03) &nbsp;|&nbsp; 25%-44% — Development Required (02) &nbsp;|&nbsp; Below 25% — Immediate Development Required (01)
                  </div>

                  {/* Table 1.1.1 – Reaching the goals of the curriculum (Primary) */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    1.1.1 Reaching the goals of the curriculum (Primary) — Table 1.1.1
                  </h4>
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[10px] print:text-[9px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-left font-semibold">Indicators</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Total number of students</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Percentage of students who achieved each competency level</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(criteria11?.indicators || []).map((ind) => {
                          const totalStudents = getFdValue(ind.code, 'totalStudents');
                          const pct = getFdPct(ind.code);
                          const score = getIndScore(ind.code);
                          return (
                            <tr key={ind.code}>
                              <td className="border border-black px-2 py-1.5">
                                <span className="font-mono text-[9px] text-slate-500">{ind.code}</span>{' '}
                                {ind.title}
                              </td>
                              <td className="border border-black px-2 py-1.5 text-center">{totalStudents != null ? totalStudents : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center">{pct != null ? `${pct}%` : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">{score != null ? score : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Table 1.1.2 – Achievement in national examination results */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    1.1.2 Achievement in national examination results — Table 1.1.2
                  </h4>
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[10px] print:text-[9px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-left font-semibold">Indicators</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Total number of students who sat the examination</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Percentage</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(criteria112?.indicators || []).map((ind) => {
                          const totalStudents = getFdValue(ind.code, 'totalStudents');
                          const pct = getFdPct(ind.code);
                          const score = getIndScore(ind.code);
                          return (
                            <tr key={ind.code}>
                              <td className="border border-black px-2 py-1.5">
                                <span className="font-mono text-[9px] text-slate-500">{ind.code}</span>{' '}
                                {ind.title}
                              </td>
                              <td className="border border-black px-2 py-1.5 text-center">{totalStudents != null ? totalStudents : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center">{pct != null ? `${pct}%` : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">{score != null ? score : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Summary row for primary */}
                  <div className="mb-2 overflow-x-auto">
                    <table className="min-w-full border-collapse border border-black text-[10px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Number of indicators evaluated</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Maximum marks that can be obtained</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Total marks obtained</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Percentage</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-black px-2 py-1.5 text-center">
                            {((criteria11?.indicators || []).concat(criteria112?.indicators || [])).filter((ind) => evalByIndicator.has(ind.code)).length}/{(criteria11?.indicators || []).concat(criteria112?.indicators || []).length}
                          </td>
                          <td className="border border-black px-2 py-1.5 text-center">{(criteria11?.max || 0) + (criteria112?.max || 0)}</td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold">{(criteria11?.total || 0) + (criteria112?.total || 0)}</td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold">{(criteria11?.max || 0) + (criteria112?.max || 0) > 0 ? `${Math.round(((criteria11?.total || 0) + (criteria112?.total || 0)) / ((criteria11?.max || 0) + (criteria112?.max || 0)) * 100)}%` : '—'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-6 text-[10px] text-slate-700 mb-6">
                    <div>Name of the evaluator <span className="border-b border-dotted border-slate-300 px-6">&nbsp;</span></div>
                    <div>Signature <span className="border-b border-dotted border-slate-300 px-8">&nbsp;</span></div>
                    <div>Date <span className="border-b border-dotted border-slate-300 px-6">&nbsp;</span></div>
                  </div>
                </section>

                {/* ─── 1-B: Secondary Section ─── */}
                <section className="break-inside-avoid-page print:break-inside-avoid-page">
                  <h2 className="mb-1 text-base font-bold text-slate-900">
                    Evaluation Format 01 — B
                  </h2>
                  <h3 className="mb-1 text-sm font-semibold text-slate-800">
                    Student Achievement — 1.2 Secondary Section
                  </h3>
                  <p className="mb-2 text-xs text-slate-600">
                    Name of the school: {school?.name || slug}
                  </p>
                  <div className="mb-2 rounded border border-slate-200 bg-amber-50 px-3 py-2 text-xs text-slate-700 print:bg-white">
                    <span className="font-semibold">Award marks according to the student percentage that reached the relevant level: </span>
                    90%+ — Excellent (06) &nbsp;|&nbsp; 75%-89% — Very Good (05) &nbsp;|&nbsp; 60%-74% — Good (04) &nbsp;|&nbsp; 45%-59% — Satisfactory (03) &nbsp;|&nbsp; 25%-44% — Development Required (02) &nbsp;|&nbsp; Below 25% — Immediate Development Required (01)
                  </div>

                  {/* Table 1.2.1 – National level examination results */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    1.2.1 National level examination results — Table 1.2.1
                  </h4>
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[10px] print:text-[9px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-left font-semibold">Indicators</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Percentage</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(criteria121?.indicators || []).map((ind) => {
                          const pct = getFdPct(ind.code);
                          const score = getIndScore(ind.code);
                          return (
                            <tr key={ind.code}>
                              <td className="border border-black px-2 py-1.5">
                                <span className="font-mono text-[9px] text-slate-500">{ind.code}</span>{' '}
                                {ind.title}
                              </td>
                              <td className="border border-black px-2 py-1.5 text-center">{pct != null ? `${pct}%` : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">{score != null ? score : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Table 1.2.2.1 – Progress of term test marks (Grades 6–11) */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    1.2.2 Progress of term test marks — Table 1.2.2.1 (Grades 6–11)
                  </h4>

                  {/* Part A: Core subjects (1.2.2.1–1.2.2.6) – Average % only, no Mid % */}
                  <div className="overflow-x-auto mb-2">
                    <table className="min-w-full border-collapse border border-black text-[9px] print:text-[8px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-1 py-1 text-left font-semibold">Subject</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">6</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">7</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">8</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">9</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">10</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">11</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">Average %</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(criteria122?.indicators || []).filter((ind) => CORE_CODES.includes(ind.code)).map((ind) => {
                          const rec = evalByIndicator.get(ind.code);
                          const score = getIndScore(ind.code);
                          const fd = rec?.form_data as Record<string, unknown> | undefined;
                          const gradesObj = fd?.grades as Record<string, unknown> | undefined;
                          const gradeVals = gradesObj ? Object.entries(gradesObj).filter(([k]) => /^\d+$/.test(k)) : [];
                          const avgVal = getCoreAvg(gradesObj);
                          return (
                            <tr key={ind.code}>
                              <td className="border border-black px-1 py-1">{ind.code} {ind.title}</td>
                              {['6','7','8','9','10','11'].map((g) => (
                                <td key={g} className="border border-black px-1 py-1 text-center">
                                  {gradeVals.find(([k]) => k === g)?.[1] != null ? `${gradeVals.find(([k]) => k === g)![1]}%` : '—'}
                                </td>
                              ))}
                              <td className="border border-black px-1 py-1 text-center">{avgVal != null ? `${avgVal}%` : '—'}</td>
                              <td className="border border-black px-1 py-1 text-center font-semibold">{score != null ? score : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Part B: Grouped subjects (1.2.2.7–1.2.2.10) – includes Mid % column */}
                  {(() => {
                    const groupedIndicators = (criteria122?.indicators || []).filter((ind) => GROUPED_CODES.includes(ind.code));
                    if (groupedIndicators.length === 0) return null;
                    return (
                      <div className="overflow-x-auto mb-4">
                        <table className="min-w-full border-collapse border border-black text-[9px] print:text-[8px]">
                          <thead>
                            <tr className="bg-amber-100 print:bg-amber-50">
                              <th className="border border-black px-1 py-1 text-left font-semibold">Subject</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">6</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">7</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">8</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">9</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">10</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">11</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">Average %</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">Mid %</th>
                              <th className="border border-black px-1 py-1 text-center font-semibold">Marks</th>
                            </tr>
                          </thead>
                          <tbody>
                            {groupedIndicators.map((ind) => {
                              const rec = evalByIndicator.get(ind.code);
                              const score = getIndScore(ind.code);
                              const fd = rec?.form_data as Record<string, unknown> | undefined;
                              const gradesObj = (fd?.grades || fd?.subjects) as Record<string, unknown> | undefined;

                              const schema = getSchemaForIndicator(ind.code);
                              const gradeField = schema?.fields.find((f) => f.type === 'grade-columns');
                              const subSubjects = gradeField?.subSubjects;
                              const allCols = gradeField?.columns || ['6','7','8','9','10','11'];
                              const ALL_GRADES = ['6','7','8','9','10','11'];

                              if (subSubjects && subSubjects.length > 0) {
                                // Render indicator with sub-subject rows
                                const displayNames = (gradesObj?.['_names'] as Record<string, string>) || {};
                                const rows = subSubjects.map((subName) => {
                                  const subGrades = (gradesObj?.[subName] as Record<string, unknown>) || {};
                                  const displayName = displayNames[subName] || subName;
                                  const subColVals = allCols
                                    .map((c) => Number(subGrades[c]))
                                    .filter((v) => Number.isFinite(v));
                                  const subAvg = subColVals.length > 0
                                    ? Math.round(subColVals.reduce((s, v) => s + v, 0) / subColVals.length)
                                    : null;
                                  return (
                                    <tr key={`${ind.code}-${subName}`}>
                                      <td className="border border-black px-1 py-0.5 pl-2 text-[8px] italic">{displayName}</td>
                                      {ALL_GRADES.map((g) => {
                                        const showCol = allCols.includes(g);
                                        const val = subGrades[g];
                                        return (
                                          <td key={g} className="border border-black px-1 py-0.5 text-center">
                                            {showCol && val != null ? `${val}%` : '—'}
                                          </td>
                                        );
                                      })}
                                      <td className="border border-black px-1 py-0.5 text-center">{subAvg != null ? `${subAvg}%` : '—'}</td>
                                      <td className="border border-black px-1 py-0.5 text-center"></td>
                                      <td className="border border-black px-1 py-0.5 text-center"></td>
                                    </tr>
                                  );
                                });

                                const { mid: midVal } = getGroupedGradeData(gradesObj);

                                return (
                                  <React.Fragment key={ind.code}>
                                    <tr className="bg-amber-50/70">
                                      <td className="border border-black px-1 py-1 font-semibold text-[9px]">{ind.code} {ind.title}</td>
                                      {ALL_GRADES.map((g) => (
                                        <td key={g} className="border border-black px-1 py-1 text-center"></td>
                                      ))}
                                      <td className="border border-black px-1 py-1 text-center text-[8px] font-semibold">Average %</td>
                                      <td className="border border-black px-1 py-1 text-center text-[8px] font-semibold">Mid %</td>
                                      <td className="border border-black px-1 py-1 text-center"></td>
                                    </tr>
                                    {rows}
                                    <tr className="border-t-2 border-black">
                                      <td className="border border-black px-1 py-1"></td>
                                      {ALL_GRADES.map((g) => (
                                        <td key={g} className="border border-black px-1 py-1 text-center"></td>
                                      ))}
                                      <td className="border border-black px-1 py-1 text-center"></td>
                                      <td className="border border-black px-1 py-1 text-center font-semibold">{midVal != null ? `${midVal}%` : '—'}</td>
                                      <td className="border border-black px-1 py-1 text-center font-semibold">{score != null ? score : '—'}</td>
                                    </tr>
                                  </React.Fragment>
                                );
                              }

                              // Simple single-row rendering (1.2.2.9, 1.2.2.10)
                              const gradeVals = gradesObj ? Object.entries(gradesObj).filter(([k]) => /^\d+$/.test(k)) : [];
                              const { perGrade, mid: midVal } = getGroupedGradeData(gradesObj);
                              // Use perGrade[0] as average if available, else compute from gradeVals
                              const gradeValsNum = gradeVals.map(([, v]) => Number(v)).filter((v) => Number.isFinite(v));
                              const avgVal = perGrade[0] != null ? perGrade[0] : (gradeValsNum.length ? Math.round(gradeValsNum.reduce((s, v) => s + v, 0) / gradeValsNum.length) : null);
                              return (
                                <tr key={ind.code}>
                                  <td className="border border-black px-1 py-1">{ind.code} {ind.title}</td>
                                  {['6','7','8','9','10','11'].map((g) => (
                                    <td key={g} className="border border-black px-1 py-1 text-center">
                                      {gradeVals.find(([k]) => k === g)?.[1] != null ? `${gradeVals.find(([k]) => k === g)![1]}%` : '—'}
                                    </td>
                                  ))}
                                  <td className="border border-black px-1 py-1 text-center">{avgVal != null ? `${avgVal}%` : '—'}</td>
                                  <td className="border border-black px-1 py-1 text-center">{midVal != null ? `${midVal}%` : '—'}</td>
                                  <td className="border border-black px-1 py-1 text-center font-semibold">{score != null ? score : '—'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}

                  {/* Table 1.2.2.2 – Grades 12–13 Streams */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    Progress of term test marks — Table 1.2.2.2 (Grades 12–13)
                  </h4>
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[9px] print:text-[8px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-1 py-1 text-left font-semibold">Subject Stream</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">Percentage Grade 12</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">Percentage Grade 13</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">Average Percentage</th>
                          <th className="border border-black px-1 py-1 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(criteria122?.indicators || []).filter((ind) => ['1.2.2.11','1.2.2.12','1.2.2.13','1.2.2.14','1.2.2.15'].includes(ind.code)).map((ind) => {
                          const rec = evalByIndicator.get(ind.code);
                          const score = getIndScore(ind.code);
                          const fd = rec?.form_data as Record<string, unknown> | undefined;
                          const streamObj = fd?.stream as Record<string, number> | undefined;
                          const streamAvg = getStreamAvg(streamObj);
                          return (
                            <tr key={ind.code}>
                              <td className="border border-black px-1 py-1">{ind.code} {ind.title}</td>
                              <td className="border border-black px-1 py-1 text-center">{streamObj?.['Grade 12'] != null ? `${streamObj['Grade 12']}%` : '—'}</td>
                              <td className="border border-black px-1 py-1 text-center">{streamObj?.['Grade 13'] != null ? `${streamObj['Grade 13']}%` : '—'}</td>
                              <td className="border border-black px-1 py-1 text-center">{streamAvg != null ? `${streamAvg}%` : '—'}</td>
                              <td className="border border-black px-1 py-1 text-center font-semibold">{score != null ? score : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Table 1.2.3 – Progress of School Based Assessment */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    1.2.3 Progress of the School Based Assessment — Table 1.2.3
                  </h4>
                  <div className="mb-2 rounded border border-slate-200 bg-amber-50 px-3 py-2 text-xs text-slate-700 print:bg-white">
                    <span className="font-semibold">Award marks: </span>
                    Classes completed 90%+ — Excellent (06) &nbsp;|&nbsp; 75%-89% — Very Good (05) &nbsp;|&nbsp; 60%-74% — Good (04) &nbsp;|&nbsp; 45%-59% — Satisfactory (03) &nbsp;|&nbsp; 25%-44% — Development Required (02) &nbsp;|&nbsp; Below 25% — Immediate Development Required (01)
                  </div>
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[10px] print:text-[9px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Grade</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Total number of classes</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Number of classes that have completed the school based assessments for the term</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Percentage</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(criteria123?.indicators || []).map((ind) => {
                          const rec = evalByIndicator.get(ind.code);
                          const fd = rec?.form_data as Record<string, unknown> | undefined;
                          const totalC = typeof fd?.totalClasses === 'number' ? fd.totalClasses : null;
                          const compC = typeof fd?.completedClasses === 'number' ? fd.completedClasses : null;
                          const sbaPct = (totalC != null && compC != null && totalC > 0) ? Math.round((compC / totalC) * 100) : null;
                          const score = getIndScore(ind.code);
                          return (
                            <tr key={ind.code}>
                              <td className="border border-black px-2 py-1.5"><span className="font-mono text-[8px] text-slate-500">{ind.code}</span> {ind.title}</td>
                              <td className="border border-black px-2 py-1.5 text-center">{totalC != null ? totalC : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center">{compC != null ? compC : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center">{sbaPct != null ? `${Math.round(sbaPct)}%` : '—'}</td>
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">{score != null ? score : '—'}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Table 1.2.4 – Analyzing the achievement level */}
                  <h4 className="mb-1 text-xs font-semibold text-slate-800">
                    1.2.4 Analyzing the achievement level
                  </h4>
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[10px] print:text-[9px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-left font-semibold">Criteria</th>
                          <th className="border border-black px-2 py-1.5 text-left font-semibold">Indicators</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Marks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const inds = criteria124?.indicators || [];
                          const subCriteria = [
                            { label: 'Analyzing the achievement level according to the SBA programme and maintaining records', codes: ['1.2.4.1','1.2.4.2','1.2.4.3'] },
                            { label: 'Analyzing the achievement level according to term test marks and maintaining records', codes: ['1.2.4.4','1.2.4.5','1.2.4.6','1.2.4.7'] },
                          ];
                          const rows: React.ReactNode[] = [];
                          subCriteria.forEach((sc) => {
                            const scInds = inds.filter((i) => sc.codes.includes(i.code));
                            scInds.forEach((ind, idx) => {
                              const score = getIndScore(ind.code);
                              rows.push(
                                <tr key={ind.code}>
                                  {idx === 0 && (
                                    <td rowSpan={scInds.length} className="border border-black px-2 py-1.5 text-[9px] align-top leading-snug">
                                      {sc.label}
                                    </td>
                                  )}
                                  <td className="border border-black px-2 py-1.5">
                                    <span className="font-mono text-[8px] text-slate-500">{ind.code}</span>{' '}
                                    {ind.title}
                                  </td>
                                  <td className="border border-black px-2 py-1.5 text-center font-semibold">{score != null ? score : '—'}</td>
                                </tr>
                              );
                            });
                          });
                          return rows;
                        })()}
                      </tbody>
                    </table>
                  </div>

                  {/* Field 1 Summary footer */}
                  <div className="overflow-x-auto mb-4">
                    <table className="min-w-full border-collapse border border-black text-[11px]">
                      <thead>
                        <tr className="bg-amber-100 print:bg-amber-50">
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Number of indicators evaluated</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Maximum marks that can be obtained according to the evaluated indicators</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Total marks obtained</th>
                          <th className="border border-black px-2 py-1.5 text-center font-semibold">Percentage</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr>
                          <td className="border border-black px-2 py-1.5 text-center">{evaluatedIndicators}/{totalIndicators}</td>
                          <td className="border border-black px-2 py-1.5 text-center">{field.maxScore}</td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold">{field.totalScore}</td>
                          <td className="border border-black px-2 py-1.5 text-center font-semibold">{field.fieldPercentage != null ? `${field.fieldPercentage}%` : '—'}</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-6 text-xs text-slate-700">
                    <div>Name of the evaluator <span className="border-b border-dotted border-slate-300 px-6">&nbsp;</span></div>
                    <div>Signature <span className="border-b border-dotted border-slate-300 px-8">&nbsp;</span></div>
                    <div>Date <span className="border-b border-dotted border-slate-300 px-6">&nbsp;</span></div>
                  </div>
                </section>
              </React.Fragment>
            );
          })}

        {/* Field sections – Fields 2-8 */}
        {fieldReports
          .filter((f) => f.meta.number >= 2)
          .map((field) => {
          const isTeacherEval = field.meta.number === 2;
          const totalIndicators = field.criteriaReports.reduce(
            (s, c) => s + c.indicators.length,
            0
          );
          const evaluatedIndicators = field.criteriaReports.reduce((s, c) => {
            return (
              s +
              c.indicators.filter((ind) => evalByIndicator.has(ind.code)).length
            );
          }, 0);

          return (
            <section
              key={field.meta.number}
              className="break-inside-avoid-page print:break-inside-avoid-page"
            >
              {/* Field header */}
              <div className="mb-2">
                <h2 className="text-base font-bold text-slate-900">
                  Evaluation Format {String(field.meta.number).padStart(2, '0')} —{' '}
                  {field.meta.name}
                </h2>
                <p className="mt-1 text-xs text-slate-600">
                  Name of the school: {school?.name || slug}
                </p>
              </div>

              {/* Marking scale legend */}
              <div className="mb-2 rounded border border-slate-200 bg-amber-50 px-3 py-2 text-xs text-slate-700 print:bg-white">
                <span className="font-semibold">Awarding marks: </span>
                06 marks — Excellent &nbsp;|&nbsp; 05 marks — Very good
                &nbsp;|&nbsp; 04 marks — Good &nbsp;|&nbsp; 03 marks —
                Satisfactory &nbsp;|&nbsp; 02 marks — Development required
                &nbsp;|&nbsp; 01 mark — Immediate development required
              </div>

              {/* Main evaluation table */}
              <div className="overflow-x-auto">
                <table className="min-w-full border-collapse border border-black text-[11px] print:text-[10px]">
                  <thead>
                    <tr className="bg-amber-100 print:bg-amber-50">
                      <th className="w-[22%] border border-black px-2 py-1.5 text-left font-semibold">
                        Criteria
                      </th>
                      <th className="border border-black px-2 py-1.5 text-left font-semibold">
                        Indicators
                      </th>
                      {isTeacherEval ? (
                        <>
                          <th className="w-[8%] border border-black px-2 py-1.5 text-center font-semibold">
                            T.1
                          </th>
                          <th className="w-[8%] border border-black px-2 py-1.5 text-center font-semibold">
                            T.2
                          </th>
                          <th className="w-[8%] border border-black px-2 py-1.5 text-center font-semibold">
                            T.3
                          </th>
                          <th className="w-[8%] border border-black px-2 py-1.5 text-center font-semibold">
                            T.4
                          </th>
                        </>
                      ) : (
                        <th className="w-[10%] border border-black px-2 py-1.5 text-center font-semibold">
                          Marks
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {field.criteriaReports.map((criteria) => {
                      const criteriaTitle =
                        CRITERIA_TITLES[criteria.criteriaCode] ||
                        `Criteria ${criteria.criteriaCode}`;
                      const indicatorCount = criteria.indicators.length;
                      const rowSpanCount = indicatorCount + 1; // +1 for subtotal row

                      return (
                        <React.Fragment key={criteria.criteriaCode}>
                          {criteria.indicators.map((ind, idx) => {
                            const evalRec = evalByIndicator.get(ind.code);
                            const { score, raw } = getDisplayScore(
                              ind,
                              evalRec
                            );
                            const teacherMarks = isTeacherEval
                              ? getTeacherMarks(evalRec)
                              : null;

                            return (
                              <tr key={ind.code}>
                                {idx === 0 && (
                                  <td
                                    rowSpan={rowSpanCount}
                                    className="border border-black px-2 py-1.5 text-[10px] align-top leading-snug text-slate-800"
                                  >
                                    <span className="font-semibold">
                                      {criteria.criteriaCode}
                                    </span>
                                    <br />
                                    {criteriaTitle}
                                  </td>
                                )}
                                <td className="border border-black px-2 py-1.5">
                                  <span className="font-mono text-[10px] text-slate-500">
                                    {ind.code}
                                  </span>{' '}
                                  {ind.title}
                                </td>
                                {isTeacherEval ? (
                                  <>
                                    <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                      {teacherMarks?.['T.1'] != null
                                        ? teacherMarks['T.1']
                                        : '—'}
                                    </td>
                                    <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                      {teacherMarks?.['T.2'] != null
                                        ? teacherMarks['T.2']
                                        : '—'}
                                    </td>
                                    <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                      {teacherMarks?.['T.3'] != null
                                        ? teacherMarks['T.3']
                                        : '—'}
                                    </td>
                                    <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                      {teacherMarks?.['T.4'] != null
                                        ? teacherMarks['T.4']
                                        : '—'}
                                    </td>
                                  </>
                                ) : (
                                  <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                    {score != null
                                      ? score
                                      : raw !== '—'
                                        ? raw
                                        : ''}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                          {/* Criterion subtotal row */}
                          <tr className="bg-amber-50/50">
                            <td
                              colSpan={isTeacherEval ? 5 : 2}
                              className="border border-black px-2 py-1.5 text-right font-semibold italic"
                            >
                              Total Marks for the criterion
                            </td>
                            {isTeacherEval ? (
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                {criteria.total}/{criteria.max}
                              </td>
                            ) : (
                              <td className="border border-black px-2 py-1.5 text-center font-semibold">
                                {criteria.total}/{criteria.max}
                              </td>
                            )}
                          </tr>
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Total marks row */}
              <div className="mt-1 text-right text-xs text-slate-700">
                <span className="font-semibold">Total marks: </span>
                {field.totalScore}/{field.maxScore}
              </div>

              {isTeacherEval ? (
                /* Teacher summary table (Process.pdf page 18) */
                <>
                  {(() => {
                    // Compute per-teacher aggregates
                    const teacherStats: Record<string, { count: number; total: number }> = {
                      'T.1': { count: 0, total: 0 },
                      'T.2': { count: 0, total: 0 },
                      'T.3': { count: 0, total: 0 },
                      'T.4': { count: 0, total: 0 },
                    };
                    for (const criteria of field.criteriaReports) {
                      for (const ind of criteria.indicators) {
                        const evalRec = evalByIndicator.get(ind.code);
                        const tm = getTeacherMarks(evalRec);
                        for (const t of ['T.1', 'T.2', 'T.3', 'T.4'] as const) {
                          const mark = tm[t];
                          if (mark != null && Number.isFinite(mark)) {
                            teacherStats[t].count++;
                            teacherStats[t].total += mark;
                          }
                        }
                      }
                    }
                    const teachers = ['T.1', 'T.2', 'T.3', 'T.4'] as const;
                    return (
                      <div className="mt-3 overflow-x-auto">
                        <table className="min-w-full border-collapse border border-black text-[11px]">
                          <thead>
                            <tr className="bg-amber-100 print:bg-amber-50">
                              <th className="border border-black px-2 py-1.5 text-center font-semibold"></th>
                              {teachers.map((t) => (
                                <th key={t} className="border border-black px-2 py-1.5 text-center font-semibold">
                                  Teacher {t.replace('T.', '')}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            <tr>
                              <td className="border border-black px-2 py-1.5 font-semibold">Number of indicators evaluated</td>
                              {teachers.map((t) => (
                                <td key={t} className="border border-black px-2 py-1.5 text-center">
                                  {teacherStats[t].count}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1.5 font-semibold">Total marks that can be obtained for the evaluated indicators</td>
                              {teachers.map((t) => (
                                <td key={t} className="border border-black px-2 py-1.5 text-center">
                                  {teacherStats[t].count * 6}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1.5 font-semibold">Marks obtained</td>
                              {teachers.map((t) => (
                                <td key={t} className="border border-black px-2 py-1.5 text-center font-semibold">
                                  {teacherStats[t].total}
                                </td>
                              ))}
                            </tr>
                            <tr>
                              <td className="border border-black px-2 py-1.5 font-semibold">Percentage of marks</td>
                              {teachers.map((t) => {
                                const pct = teacherStats[t].count > 0
                                  ? Math.round((teacherStats[t].total / (teacherStats[t].count * 6)) * 100)
                                  : null;
                                return (
                                  <td key={t} className="border border-black px-2 py-1.5 text-center font-semibold">
                                    {pct != null ? `${pct}%` : '—'}
                                  </td>
                                );
                              })}
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    );
                  })()}
                </>
              ) : (
                /* Summary table (Process.pdf format) for fields 3-8 */
                <div className="mt-3 overflow-x-auto">
                  <table className="min-w-full border-collapse border border-black text-[11px]">
                    <thead>
                      <tr className="bg-amber-100 print:bg-amber-50">
                        <th className="border border-black px-2 py-1.5 text-center font-semibold">
                          Number of indicators evaluated
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center font-semibold">
                          Maximum marks that can be obtained according to the
                          evaluated indicators
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center font-semibold">
                          Total marks obtained
                        </th>
                        <th className="border border-black px-2 py-1.5 text-center font-semibold">
                          Percentage
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td className="border border-black px-2 py-1.5 text-center">
                          {evaluatedIndicators}/{totalIndicators}
                        </td>
                        <td className="border border-black px-2 py-1.5 text-center">
                          {field.maxScore}
                        </td>
                        <td className="border border-black px-2 py-1.5 text-center font-semibold">
                          {field.totalScore}
                        </td>
                        <td className="border border-black px-2 py-1.5 text-center font-semibold">
                          {field.fieldPercentage != null
                            ? `${field.fieldPercentage}%`
                            : '—'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              {/* Evaluator footer */}
              <div className="mt-3 flex flex-wrap gap-6 text-xs text-slate-700">
                <div>
                  Name of the evaluator{' '}
                  <span className="border-b border-dotted border-slate-400 px-6">
                    &nbsp;
                  </span>
                </div>
                <div>
                  Signature{' '}
                  <span className="border-b border-dotted border-slate-400 px-8">
                    &nbsp;
                  </span>
                </div>
                <div>
                  Date{' '}
                  <span className="border-b border-dotted border-slate-400 px-6">
                    &nbsp;
                  </span>
                </div>
              </div>
            </section>
          );
        })}

        {/* SEQI Summary — Process.pdf Total Evaluation (page 42) */}
        <section className="break-inside-avoid-page border-t-2 border-slate-900 pt-6 print:break-inside-avoid-page">
          <h2 className="mb-3 text-base font-bold text-slate-900">
            Calculation of School Education Quality Index (SEQI)
          </h2>
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse border border-black text-[11px]">
              <thead>
                <tr className="bg-amber-100 print:bg-amber-50">
                  <th className="w-[6%] border border-black px-2 py-1.5 text-center font-semibold">
                    Total number of indicators
                  </th>
                  <th className="border border-black px-2 py-1.5 text-left font-semibold">
                    Evaluation Field
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-semibold">
                    Max marks for all indicators
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-semibold">
                    Indicators evaluated
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-semibold">
                    Max marks obtainable
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-semibold">
                    Marks obtained
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-semibold">
                    Percentage
                  </th>
                  <th className="border border-black px-2 py-1.5 text-center font-semibold">
                    Total evaluation
                  </th>
                </tr>
              </thead>
              <tbody>
                {fieldReports.map((f) => {
                  const fieldTotalInd = f.criteriaReports.reduce(
                    (s, c) => s + c.indicators.length,
                    0
                  );
                  const fieldEvalInd = f.criteriaReports.reduce(
                    (s, c) =>
                      s +
                      c.indicators.filter((ind) =>
                        evalByIndicator.has(ind.code)
                      ).length,
                    0
                  );
                  const band = f.fieldPercentage != null ? seqiToOverallBand(f.fieldPercentage) : '—';
                  return (
                    <tr key={f.meta.number}>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {fieldTotalInd}
                      </td>
                      <td className="border border-black px-2 py-1.5">
                        {f.meta.name}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {f.maxScore}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {fieldEvalInd}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center">
                        {fieldEvalInd * 6}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-semibold">
                        {f.totalScore}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center font-semibold">
                        {f.fieldPercentage != null
                          ? `${f.fieldPercentage}%`
                          : '—'}
                      </td>
                      <td className="border border-black px-2 py-1.5 text-center text-[10px]">
                        {band}
                      </td>
                    </tr>
                  );
                })}
                {/* SEQI totals row */}
                <tr className="bg-amber-100 font-bold print:bg-amber-50">
                  <td className="border border-black px-2 py-1.5 text-center">
                    Total
                  </td>
                  <td className="border border-black px-2 py-1.5" />
                  <td className="border border-black px-2 py-1.5 text-center">
                    {fieldReports.reduce((s, f) => s + f.maxScore, 0)}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center" />
                  <td className="border border-black px-2 py-1.5 text-center" />
                  <td className="border border-black px-2 py-1.5 text-center">
                    {fieldReports.reduce((s, f) => s + f.totalScore, 0)}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {seqi != null ? `${seqi}%` : '—'}
                  </td>
                  <td className="border border-black px-2 py-1.5 text-center">
                    {seqi != null ? seqiToOverallBand(seqi) : '—'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-600 italic">
            School Education Quality Index = Total percentage of marks obtained
            in all evaluation fields ÷ Number of evaluation fields
          </p>
        </section>

        {/* Signature section */}
        <section className="break-inside-avoid-page pt-8 print:break-inside-avoid-page">
          <div className="grid gap-8 sm:grid-cols-3">
            <div className="border-t border-slate-400 pt-3">
              <p className="text-sm font-semibold text-slate-700">
                Evaluator
              </p>
              <p className="mt-4 text-xs text-slate-500">Signature / Date</p>
            </div>
            <div className="border-t border-slate-400 pt-3">
              <p className="text-sm font-semibold text-slate-700">
                Vice Principal
              </p>
              <p className="mt-4 text-xs text-slate-500">Signature / Date</p>
            </div>
            <div className="border-t border-slate-400 pt-3">
              <p className="text-sm font-semibold text-slate-700">
                Principal
              </p>
              <p className="mt-4 text-xs text-slate-500">Signature / Date</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
