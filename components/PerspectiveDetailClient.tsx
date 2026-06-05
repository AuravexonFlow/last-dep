"use client";

import React, { useEffect, useMemo, useState } from 'react';
import Modal from './Modal';
import PerspectiveToggle from './PerspectiveToggle';
import PerspectiveAnalytics from './PerspectiveAnalytics';
import { getDescendantIds, getPerspective, getTopLevelParent } from './MockData';
import {
  getIndicatorsForField,
  getSchemaForIndicator,
  FIELD_METADATA,
  type IndicatorSchema,
} from '@/lib/evaluationSchemas';
import {
  calculateIndicatorScore,
  bandToLabel,
  type EvaluationRecord,
} from '@/lib/gradingEngine';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ApiEvaluation = {
  id: string;
  title: string | null;
  description: string | null;
  files: Array<{ name?: string; url?: string; type?: string } | string>;
  status: string | null;
  indicator_code: string | null;
  form_data: Record<string, unknown> | null;
  score: number | null;
  completion: number | null;
  perspective_number: number | null;
  created_at: string;
  academic_year: number | null;
  term: number | null;
  hosted_from: string | null;
  hosted_to: string | null;
};

type AttachmentViewer = {
  name: string;
  url: string;
  type: string;
} | null;

function getAttachmentKind(fileName: string, mimeType = '') {
  const lower = fileName.toLowerCase();
  if (mimeType.startsWith('image/') || /\.(png|jpe?g|gif|webp|svg)$/i.test(lower)) return 'image';
  if (mimeType === 'application/pdf' || /\.pdf$/i.test(lower)) return 'pdf';
  return 'document';
}

function getFileNameFromUrl(url: string) {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() || url);
  } catch {
    return url;
  }
}

function normalizeFile(file: { name?: string; url?: string; type?: string } | string) {
  if (typeof file === 'string') {
    return { name: getFileNameFromUrl(file), url: file, type: getAttachmentKind(file) };
  }
  return {
    name: file.name || getFileNameFromUrl(file.url || ''),
    url: file.url || '',
    type: file.type || getAttachmentKind(file.name || file.url || ''),
  };
}

// Status badge color helper
function statusColor(status: string | null) {
  if (!status) return 'bg-slate-600';
  const s = status.toUpperCase();
  if (s === 'FINALIZED') return 'bg-emerald-600';
  if (s === 'VP_APPROVED') return 'bg-sky-600';
  if (s === 'PENDING') return 'bg-amber-600';
  if (s === 'REJECTED') return 'bg-rose-600';
  return 'bg-slate-600';
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export default function PerspectiveDetailClient({
  perspectiveId,
  schoolSlug,
}: {
  perspectiveId: number;
  schoolSlug?: string;
}) {
  const [mode, setMode] = useState<'events' | 'analysis' | 'tables'>('events');
  const [page, setPage] = useState(1);
  const [selectedEvent, setSelectedEvent] = useState<ApiEvaluation | null>(null);
  const [selectedEventMediaIndex, setSelectedEventMediaIndex] = useState(0);
  const [attachmentViewer, setAttachmentViewer] = useState<AttachmentViewer>(null);

  // Real evaluation data
  const [evaluations, setEvaluations] = useState<ApiEvaluation[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch evaluations from the API
  useEffect(() => {
    if (!schoolSlug) return;
    const controller = new AbortController();
    (async () => {
      try {
        setLoading(true);
        const res = await fetch(
          `/api/perspective-evaluations?schoolSlug=${encodeURIComponent(schoolSlug)}`,
          { signal: controller.signal }
        );
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error || 'Failed to load evaluations');
        setEvaluations(Array.isArray(body.evaluations) ? body.evaluations : []);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        console.error('Failed to load evaluations', err);
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [schoolSlug]);

  // Determine which indicator codes belong to this perspective
  const perspectiveIndicatorPrefix = useMemo(() => {
    const p = getPerspective(perspectiveId);
    if (!p?.code) return null;
    // The perspective code like "1.2.1" means all indicators starting with "1.2.1"
    return p.code;
  }, [perspectiveId]);

  // Filter evaluations for this perspective (by indicator_code prefix or perspective_number)
  const perspectiveEvents = useMemo(() => {
    const descendantIds = new Set(getDescendantIds(perspectiveId));
    return evaluations.filter((ev) => {
      // Match by perspective_number
      if (ev.perspective_number && descendantIds.has(ev.perspective_number)) return true;
      // Match by indicator_code prefix
      if (ev.indicator_code && perspectiveIndicatorPrefix && ev.indicator_code.startsWith(perspectiveIndicatorPrefix)) return true;
      return false;
    });
  }, [evaluations, perspectiveId, perspectiveIndicatorPrefix]);

  const total = perspectiveEvents.length;
  const totalPages = Math.max(1, Math.ceil(total / 6));
  const currentPage = Math.min(page, totalPages);
  const items = useMemo(
    () => perspectiveEvents.slice((currentPage - 1) * 6, currentPage * 6),
    [currentPage, perspectiveEvents]
  );

  // Build evalByIndicator map for tables
  const evalByIndicator = useMemo(() => {
    const map = new Map<string, ApiEvaluation>();
    for (const e of evaluations) {
      let code = e.indicator_code;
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

  const openAttachmentViewer = (name: string, url: string, type: string) => {
    setAttachmentViewer({ name, url, type });
  };

  const selectedEventFiles = selectedEvent?.files || [];
  const selectedEventMedia = selectedEventFiles
    .map(normalizeFile)
    .filter((file) => file.url && file.type === 'image');

  const selectedEventMediaItem = selectedEventMedia[selectedEventMediaIndex] || selectedEventMedia[0] || null;

  // Determine which field this perspective belongs to for Process.pdf tables
  const fieldNumber = useMemo(() => {
    const p = getPerspective(perspectiveId);
    if (!p?.code) return null;
    const firstSegment = parseInt(p.code.split('.')[0], 10);
    if (firstSegment >= 1 && firstSegment <= 8) return firstSegment;
    return null;
  }, [perspectiveId]);

  // Get indicators for this perspective's field
  const fieldIndicators = useMemo(() => {
    if (!fieldNumber) return [];
    return getIndicatorsForField(fieldNumber);
  }, [fieldNumber]);

  // Group indicators by criteria
  const criteriaGroups = useMemo(() => {
    const map = new Map<string, IndicatorSchema[]>();
    for (const ind of fieldIndicators) {
      if (!map.has(ind.criteriaCode)) {
        map.set(ind.criteriaCode, []);
      }
      map.get(ind.criteriaCode)!.push(ind);
    }
    return Array.from(map.entries());
  }, [fieldIndicators]);

  function getDisplayScore(code: string): { score: number | null; raw: string } {
    const evalRec = evalByIndicator.get(code);
    if (!evalRec) return { score: null, raw: '—' };
    if (evalRec.indicator_code && evalRec.form_data) {
      const computed = calculateIndicatorScore(evalRec.indicator_code, evalRec.form_data);
      if (computed != null) return { score: computed, raw: String(computed) };
    }
    if (evalRec.score != null) return { score: evalRec.score, raw: String(evalRec.score) };
    return { score: null, raw: '—' };
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div />
        <div className="flex gap-2">
          {(['events', 'tables', 'analysis'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                mode === m
                  ? 'bg-sky-500 text-white'
                  : 'bg-white/5 border border-white/10 text-slate-300 hover:bg-white/10'
              }`}
            >
              {m === 'events' ? 'Events & Proof' : m === 'tables' ? 'Evaluation Tables' : 'Analysis'}
            </button>
          ))}
        </div>
      </div>

      {/* ─── Events & Proof Mode ─── */}
      {mode === 'events' && (
        <div className="space-y-4">
          <h2 className="text-lg font-semibold text-white">Events & Audit Proof</h2>

          {loading ? (
            <p className="text-sm text-slate-400">Loading evaluations…</p>
          ) : perspectiveEvents.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
              <p className="text-sm text-slate-400">No evaluations submitted for this perspective yet.</p>
              <p className="mt-1 text-xs text-slate-500">Submit an evaluation from the admin dashboard to see it here.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((ev) => {
                const files = (ev.files || []).map(normalizeFile);
                const images = files.filter((f) => f.type === 'image');
                const documents = files.filter((f) => f.type !== 'image');
                const { score } = ev.indicator_code ? getDisplayScore(ev.indicator_code) : { score: ev.score };

                return (
                  <li key={ev.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedEventMediaIndex(0);
                        setSelectedEvent(ev);
                      }}
                      className="w-full rounded-2xl border border-white/10 bg-white/5 p-4 text-left transition hover:border-sky-400/40 hover:bg-sky-400/5"
                    >
                      <div className="flex justify-between items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <h3 className="font-semibold text-white truncate">{ev.title || 'Untitled'}</h3>
                            <span className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-bold uppercase text-white ${statusColor(ev.status)}`}>
                              {ev.status || 'UNKNOWN'}
                            </span>
                          </div>
                          {ev.description && (
                            <p className="mt-1 text-sm text-white/60 line-clamp-2">{ev.description}</p>
                          )}
                          {ev.indicator_code && (
                            <p className="mt-1 text-xs font-mono text-sky-300/70">{ev.indicator_code}</p>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="text-sm text-white/50">{new Date(ev.created_at).toLocaleDateString()}</div>
                          {score != null && (
                            <div className="mt-1 text-xs font-semibold text-emerald-300">{score}/6 · {bandToLabel(score)}</div>
                          )}
                        </div>
                      </div>

                      {/* Image thumbnails */}
                      {images.length > 0 && (
                        <div className="mt-3 flex gap-2 overflow-x-auto">
                          {images.slice(0, 4).map((img, idx) => (
                            <div key={idx} className="shrink-0 h-14 w-14 rounded-lg border border-white/10 overflow-hidden bg-slate-900">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={img.url} alt={img.name} className="h-full w-full object-cover" />
                            </div>
                          ))}
                          {images.length > 4 && (
                            <div className="shrink-0 h-14 w-14 rounded-lg border border-white/10 bg-white/5 flex items-center justify-center text-xs text-slate-400">
                              +{images.length - 4}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Document badges */}
                      {documents.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {documents.map((doc, idx) => (
                            <span key={idx} className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-300">
                              {doc.type === 'pdf' ? (
                                <svg className="h-3 w-3 text-rose-400" fill="currentColor" viewBox="0 0 20 20"><path d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V7.414a1 1 0 00-.293-.707l-3.414-3.414A1 1 0 0013.586 3H4z"/></svg>
                              ) : (
                                <svg className="h-3 w-3 text-sky-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd"/></svg>
                              )}
                              {doc.name.length > 20 ? doc.name.slice(0, 17) + '…' : doc.name}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="mt-2 text-[10px] text-slate-500">
                        {images.length > 0 && `${images.length} image${images.length > 1 ? 's' : ''}`}
                        {images.length > 0 && documents.length > 0 && ' · '}
                        {documents.length > 0 && `${documents.length} document${documents.length > 1 ? 's' : ''}`}
                        {(images.length > 0 || documents.length > 0) && ' attached'}
                        {images.length === 0 && documents.length === 0 && 'No attachments'}
                        {' · Click to view details'}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between">
              <div className="text-sm text-white/70">Page {currentPage} of {totalPages}</div>
              <div className="flex gap-2">
                <button disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} className="px-3 py-1 rounded bg-white/6 disabled:opacity-40">Prev</button>
                <button disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} className="px-3 py-1 rounded bg-white/6 disabled:opacity-40">Next</button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ─── Evaluation Tables Mode (Process.pdf style) ─── */}
      {mode === 'tables' && (
        <div className="space-y-6">
          <h2 className="text-lg font-semibold text-white">Evaluation Tables</h2>
          <p className="text-xs text-slate-400">
            Tables follow the format from the Ministry of Education Process.pdf (2014).
            Each indicator is awarded marks 1–6.
          </p>

          {fieldNumber && fieldIndicators.length > 0 ? (
            <>
              {/* Field header */}
              <div className="flex items-center gap-3 border-b border-white/10 pb-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-sky-500 text-sm font-bold text-white">
                  {fieldNumber}
                </span>
                <h3 className="text-base font-bold text-white">
                  {FIELD_METADATA.find((f) => f.number === fieldNumber)?.name || `Field ${fieldNumber}`}
                </h3>
              </div>

              {/* Rating scale legend */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-3 text-xs text-slate-300">
                <p className="font-semibold text-white mb-1">Awarding marks scale:</p>
                <div className="flex flex-wrap gap-3">
                  <span>6 — Excellent</span>
                  <span>5 — Very Good</span>
                  <span>4 — Good</span>
                  <span>3 — Satisfactory</span>
                  <span>2 — Development Required</span>
                  <span>1 — Immediate Development Required</span>
                </div>
              </div>

              {/* Criteria groups with tables */}
              {criteriaGroups.map(([criteriaCode, indicators]) => {
                // Calculate criteria total
                let criteriaTotal = 0;
                let criteriaMax = 0;
                const rows = indicators.map((ind) => {
                  const { score, raw } = getDisplayScore(ind.code);
                  if (score != null) criteriaTotal += score;
                  criteriaMax += ind.maxMarks;
                  return { ...ind, displayScore: score, displayRaw: raw };
                });

                return (
                  <div key={criteriaCode} className="space-y-2">
                    <h4 className="text-sm font-semibold text-sky-300">Criteria {criteriaCode}</h4>
                    <div className="overflow-x-auto rounded-xl border border-white/10">
                      <table className="min-w-full border-collapse text-sm">
                        <thead className="bg-white/5 text-left text-xs uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="px-3 py-2 font-semibold w-20">Code</th>
                            <th className="px-3 py-2 font-semibold">Indicator</th>
                            {fieldNumber === 2 ? (
                              <>
                                <th className="px-3 py-2 font-semibold text-center w-14">T.1</th>
                                <th className="px-3 py-2 font-semibold text-center w-14">T.2</th>
                                <th className="px-3 py-2 font-semibold text-center w-14">T.3</th>
                                <th className="px-3 py-2 font-semibold text-center w-14">T.4</th>
                              </>
                            ) : null}
                            {fieldNumber === 1 && indicators.some((ind) => ind.fields.some((f) => f.type === 'percentage')) ? (
                              <th className="px-3 py-2 font-semibold text-center w-28">Percentage</th>
                            ) : null}
                            <th className="px-3 py-2 font-semibold text-center w-20">Marks</th>
                            <th className="px-3 py-2 font-semibold text-center w-32">Band</th>
                          </tr>
                        </thead>
                        <tbody>
                          {rows.map((ind, idx) => {
                            const evalRec = evalByIndicator.get(ind.code);
                            // For Field 2, try to show teacher marks
                            const teacherMarks = fieldNumber === 2 && evalRec?.form_data
                              ? (evalRec.form_data as Record<string, unknown>)?.teacherMarks as Record<string, number> | undefined
                              : undefined;
                            // For percentage-type indicators, show the percentage
                            const percentageField = ind.fields.find((f) => f.type === 'percentage');
                            const percentageValue = percentageField && evalRec?.form_data
                              ? (evalRec.form_data as Record<string, unknown>)?.[percentageField.name]
                              : undefined;

                            return (
                              <tr key={ind.code} className={idx % 2 === 0 ? 'bg-transparent' : 'bg-white/[0.02]'}>
                                <td className="px-3 py-2 font-mono text-xs text-slate-500">{ind.code}</td>
                                <td className="px-3 py-2 text-slate-200">{ind.title}</td>
                                {fieldNumber === 2 ? (
                                  <>
                                    <td className="px-3 py-2 text-center text-xs text-slate-300">{teacherMarks?.['T.1'] ?? '—'}</td>
                                    <td className="px-3 py-2 text-center text-xs text-slate-300">{teacherMarks?.['T.2'] ?? '—'}</td>
                                    <td className="px-3 py-2 text-center text-xs text-slate-300">{teacherMarks?.['T.3'] ?? '—'}</td>
                                    <td className="px-3 py-2 text-center text-xs text-slate-300">{teacherMarks?.['T.4'] ?? '—'}</td>
                                  </>
                                ) : null}
                                {fieldNumber === 1 && percentageField ? (
                                  <td className="px-3 py-2 text-center text-xs text-slate-300">
                                    {percentageValue != null ? `${percentageValue}%` : '—'}
                                  </td>
                                ) : null}
                                <td className="px-3 py-2 text-center font-semibold text-white">{ind.displayRaw}</td>
                                <td className="px-3 py-2 text-center text-xs text-slate-400">
                                  {ind.displayScore != null ? bandToLabel(ind.displayScore) : '—'}
                                </td>
                              </tr>
                            );
                          })}
                          {/* Criteria total row */}
                          <tr className="border-t border-white/10 bg-white/5">
                            <td className="px-3 py-2 text-right text-xs font-semibold text-slate-400" colSpan={fieldNumber === 2 ? 6 : fieldNumber === 1 && indicators.some((ind) => ind.fields.some((f) => f.type === 'percentage')) ? 3 : 2}>
                              Criteria {criteriaCode} Total
                            </td>
                            <td className="px-3 py-2 text-center font-semibold text-white">{criteriaTotal}/{criteriaMax}</td>
                            <td className="px-3 py-2 text-center text-xs text-slate-400">
                              {criteriaMax > 0 ? `${Math.round((criteriaTotal / criteriaMax) * 100)}%` : '—'}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}

              {/* Field summary */}
              <div className="flex items-center justify-between rounded-xl bg-sky-500/10 border border-sky-500/20 px-4 py-3">
                <span className="text-sm font-semibold text-sky-200">
                  Field {fieldNumber} Total
                </span>
                <div className="flex items-center gap-4">
                  <span className="text-lg font-bold text-white">
                    {fieldIndicators.reduce((sum, ind) => sum + (getDisplayScore(ind.code).score ?? 0), 0)} / {fieldIndicators.reduce((sum, ind) => sum + ind.maxMarks, 0)}
                  </span>
                </div>
              </div>

              {/* Number of indicators evaluated / Percentage */}
              <div className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300">
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Indicators evaluated</p>
                    <p className="mt-1 font-semibold text-white">
                      {fieldIndicators.filter((ind) => getDisplayScore(ind.code).score != null).length}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Max marks obtainable</p>
                    <p className="mt-1 font-semibold text-white">{fieldIndicators.reduce((s, i) => s + i.maxMarks, 0)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-500">Percentage</p>
                    <p className="mt-1 font-semibold text-white">
                      {(() => {
                        const maxMarks = fieldIndicators.reduce((s, i) => s + i.maxMarks, 0);
                        const totalScore = fieldIndicators.reduce((s, i) => s + (getDisplayScore(i.code).score ?? 0), 0);
                        return maxMarks > 0 ? `${Math.round((totalScore / maxMarks) * 100)}%` : '—';
                      })()}
                    </p>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-6 text-center">
              <p className="text-sm text-slate-400">No evaluation tables available for this perspective.</p>
              <p className="mt-1 text-xs text-slate-500">Navigate to a top-level field (1–8) to see its evaluation tables.</p>
            </div>
          )}
        </div>
      )}

      {/* ─── Analysis Mode ─── */}
      {mode === 'analysis' && (
        <div>
          <h2 className="text-lg font-semibold text-white">Analytical Mode</h2>
          <div className="mt-3">
            <PerspectiveAnalytics perspectiveId={perspectiveId} evaluations={evaluations} />
          </div>
        </div>
      )}

      {/* ─── Event Detail Modal ─── */}
      <Modal
        isOpen={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
        title=""
        hideHeader
        className="max-w-none w-[min(96vw,1500px)] h-[min(92vh,900px)] p-0 overflow-hidden"
      >
        {selectedEvent ? (
          (() => {
            const ev: ApiEvaluation = selectedEvent;
            return (
            <div className="flex h-full flex-col overflow-y-auto bg-[#050816] text-slate-100">
            <div className="flex items-center justify-between px-4 pt-4 sm:px-6">
              <div className="text-[10px] font-semibold uppercase tracking-[0.28em] text-white/35">Event View — Audit Proof</div>
              <button
                type="button"
                onClick={() => setSelectedEvent(null)}
                className="rounded-full p-2 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <span className="sr-only">Close</span>
                <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>

            <div className="px-4 pb-4 pt-2 sm:px-6 sm:pb-6">
              <div className="rounded-[28px] border border-white/10 bg-[#0f1730] p-4 shadow-[0_20px_80px_rgba(0,0,0,0.45)] sm:p-5">
                <div className="mb-4 grid gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Indicator</p>
                    <p className="mt-1 text-sm font-semibold text-white">{ev.indicator_code ?? '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Status</p>
                    <p className="mt-1 text-sm font-semibold text-amber-200">{ev.status ?? '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Score</p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {ev.indicator_code ? getDisplayScore(ev.indicator_code).raw : String(ev.score ?? '—')}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Completion</p>
                    <p className="mt-1 text-sm font-semibold text-white">{typeof ev.completion === 'number' ? `${ev.completion}%` : '—'}</p>
                  </div>
                </div>

                {/* Image gallery */}
                <div className="relative overflow-hidden rounded-[22px] border border-white/10 bg-[#0b1323]">
                  <div className="absolute left-3 top-3 z-10 text-[10px] font-semibold uppercase tracking-[0.24em] text-white/60">
                    {selectedEventMediaItem ? selectedEventMediaItem.name : 'Media'}
                  </div>

                  <div className="flex h-[320px] items-center justify-center sm:h-[360px]">
                    {selectedEventMediaItem ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selectedEventMediaItem.url}
                        alt={selectedEventMediaItem.name}
                        className="h-full w-full object-contain cursor-pointer"
                        onClick={() => openAttachmentViewer(selectedEventMediaItem.name, selectedEventMediaItem.url, selectedEventMediaItem.type)}
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-[radial-gradient(circle_at_center,_rgba(255,255,255,0.08),_rgba(15,23,42,0.25)_52%,_rgba(15,23,42,0.95)_100%)]">
                        <p className="text-sm uppercase tracking-[0.3em] text-slate-500">No image attached</p>
                      </div>
                    )}
                  </div>

                  {selectedEventMedia.length > 1 ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setSelectedEventMediaIndex((current) => (current - 1 + selectedEventMedia.length) % selectedEventMedia.length)}
                        className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-slate-950/70 p-3 text-white transition hover:bg-slate-900"
                        aria-label="Previous image"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m15 18-6-6 6-6" /></svg>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedEventMediaIndex((current) => (current + 1) % selectedEventMedia.length)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/10 bg-slate-950/70 p-3 text-white transition hover:bg-slate-900"
                        aria-label="Next image"
                      >
                        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><path d="m9 18 6-6-6-6" /></svg>
                      </button>
                    </>
                  ) : null}
                </div>

                {/* Title, description, status */}
                <div className="mt-4 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="truncate text-2xl font-semibold text-white sm:text-[2rem]">{ev.title ?? 'Untitled Event'}</h3>
                    <p className="mt-1 text-sm text-slate-400">{ev.description ?? 'No description provided.'}</p>
                    <p className="mt-2 text-xs uppercase tracking-[0.22em] text-slate-500">
                      {`Event ID ${ev.id} · Created ${new Date(ev.created_at).toLocaleDateString()}`}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold text-white ${statusColor(ev.status)}`}>
                    {ev.status ?? 'UNKNOWN'}
                  </span>
                </div>

                {/* Metadata row */}
                <div className="mt-4 grid gap-3 sm:grid-cols-4">
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Created</p>
                    <p className="mt-1 text-sm font-semibold text-white">{new Date(ev.created_at).toLocaleString()}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Academic year</p>
                    <p className="mt-1 text-sm font-semibold text-white">{ev.academic_year != null ? String(ev.academic_year) : '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Term</p>
                    <p className="mt-1 text-sm font-semibold text-white">{ev.term != null ? String(ev.term) : '—'}</p>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500">Hosted</p>
                    <p className="mt-1 text-sm font-semibold text-white">
                      {ev.hosted_from && ev.hosted_to
                        ? `${ev.hosted_from} → ${ev.hosted_to}`
                        : '—'}
                    </p>
                  </div>
                </div>

                {/* Form data preview */}
                {ev.form_data && typeof ev.form_data === 'object' && (
                  <div className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500 mb-2">Evaluation Form Data</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {Object.entries(ev.form_data).map(([key, value]) => {
                        if (typeof value === 'object' && value !== null) {
                          return (
                            <div key={key} className="rounded-xl border border-white/10 bg-slate-950/40 p-2">
                              <p className="text-[10px] uppercase tracking-wider text-slate-500">{key}</p>
                              <p className="mt-1 text-xs text-slate-300">{JSON.stringify(value)}</p>
                            </div>
                          );
                        }
                        return (
                          <div key={key} className="rounded-xl border border-white/10 bg-slate-950/40 p-2">
                            <p className="text-[10px] uppercase tracking-wider text-slate-500">{key}</p>
                            <p className="mt-1 text-xs text-white font-semibold">{String(value)}</p>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* All attachments */}
                {selectedEventFiles.length > 0 ? (
                  <div className="mt-4">
                    <p className="text-[10px] uppercase tracking-[0.24em] text-slate-500 mb-2">Attachments ({selectedEventFiles.length})</p>
                    <div className="flex flex-wrap gap-2">
                      {selectedEventFiles.map((file: any, index: number) => {
                        const normalized = normalizeFile(file);
                        if (!normalized.url) return null;
                        return (
                          <button
                            key={`${normalized.url}-${index}`}
                            type="button"
                            onClick={() => openAttachmentViewer(normalized.name, normalized.url, normalized.type)}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-sky-400/50 hover:bg-sky-400/10"
                          >
                            {normalized.type === 'image' ? (
                              <svg className="h-3.5 w-3.5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><path d="m21 15-5-5L5 21" /></svg>
                            ) : normalized.type === 'pdf' ? (
                              <svg className="h-3.5 w-3.5 text-rose-400" fill="currentColor" viewBox="0 0 20 20"><path d="M4 2a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2V7.414a1 1 0 00-.293-.707l-3.414-3.414A1 1 0 0013.586 3H4z"/></svg>
                            ) : (
                              <svg className="h-3.5 w-3.5 text-sky-400" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" clipRule="evenodd"/></svg>
                            )}
                            {normalized.name.length > 25 ? normalized.name.slice(0, 22) + '…' : normalized.name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
            </div>
            );
          })()
        ) : null}
      </Modal>

      {/* ─── Attachment Viewer Modal ─── */}
      <Modal
        isOpen={!!attachmentViewer}
        onClose={() => setAttachmentViewer(null)}
        title=""
        hideHeader
        className="max-w-none w-[min(92vw,1320px)] h-[min(88vh,900px)] p-4 sm:p-6 flex flex-col"
      >
        {attachmentViewer ? (
          <div className="flex h-full flex-col space-y-4">
            {attachmentViewer.type === 'image' ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={attachmentViewer.url} alt={attachmentViewer.name} className="h-full w-full flex-1 rounded-xl object-contain" />
            ) : attachmentViewer.type === 'pdf' ? (
              <iframe src={attachmentViewer.url} title={attachmentViewer.name} className="h-full w-full flex-1 rounded-xl bg-white" />
            ) : (
              <div className="flex h-full flex-1 items-center justify-center rounded-xl border border-white/10 bg-slate-950/60 p-4 text-sm text-slate-200">
                <div className="text-center">
                  <p className="font-semibold text-white">Preview not available for this file type.</p>
                  <p className="mt-2 break-all text-slate-400">{attachmentViewer.url}</p>
                  <a href={attachmentViewer.url} target="_blank" rel="noreferrer" className="mt-3 inline-flex rounded-xl bg-sky-500 px-4 py-2 font-semibold text-white hover:bg-sky-400">
                    Open file
                  </a>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
