"use client";

import Link from 'next/link';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, FileDown, Printer, RefreshCcw } from 'lucide-react';

type Activity = {
  id: string | number;
  title: string | null;
  description: string | null;
  perspective_number: number | null;
  status: string | null;
  created_at: string;
  completion?: number | null;
  score?: number | null;
  submitter_name?: string | null;
  submitter_email?: string | null;
  submitter_role?: string | null;
  rejection_reason?: string | null;
  rejected_at?: string | null;
  rejected_by_name?: string | null;
  edited_at?: string | null;
  edited_by_name?: string | null;
  hosted_from?: string | null;
  hosted_to?: string | null;
};

function formatDateTime(value?: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('en', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

function formatPerson(name?: string | null, email?: string | null, role?: string | null) {
  if (name) return role ? `${name} (${role})` : name;
  if (email) return role ? `${email} (${role})` : email;
  return role || 'Unknown';
}

function statusLabel(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'PENDING': return 'Pending';
    case 'VP_APPROVED': return 'VP approved';
    case 'FINALIZED': return 'Finalized';
    case 'REJECTED': return 'Rejected';
    default: return status || 'Unknown';
  }
}

function statusTone(status?: string | null) {
  switch ((status || '').toUpperCase()) {
    case 'FINALIZED': return 'border-emerald-400/30 bg-emerald-400/10 text-emerald-100';
    case 'VP_APPROVED': return 'border-sky-400/30 bg-sky-400/10 text-sky-100';
    case 'REJECTED': return 'border-rose-400/30 bg-rose-400/10 text-rose-100';
    default: return 'border-amber-400/30 bg-amber-400/10 text-amber-100';
  }
}

export default function SchoolReportClient({ slug }: { slug: string }) {
  const [activities, setActivities] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const generatedAt = new Date().toISOString();

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`/api/admin/recent-activities?schoolSlug=${encodeURIComponent(slug)}`, { signal: controller.signal });
        const body = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error(body?.error || 'Failed to load report data');
        }

        setActivities(Array.isArray(body?.activities) ? body.activities : []);
      } catch (err) {
        if ((err as Error).name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Failed to load report data');
      } finally {
        setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [slug, refreshTick]);

  const computed = useMemo(() => {
    const statusCounts = activities.reduce<Record<string, number>>((acc, activity) => {
      const key = (activity.status || 'UNKNOWN').toUpperCase();
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const perspectiveCounts = activities.reduce<Record<string, number>>((acc, activity) => {
      const key = activity.perspective_number ? `P${activity.perspective_number}` : 'Unassigned';
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    const completionValues = activities.map((activity) => Number(activity.completion)).filter((value) => Number.isFinite(value));
    const scoreValues = activities.map((activity) => Number(activity.score)).filter((value) => Number.isFinite(value));
    const rejectedCount = statusCounts.REJECTED || 0;
    const approvedCount = (statusCounts.VP_APPROVED || 0) + (statusCounts.FINALIZED || 0);

    return {
      statusCounts,
      perspectiveCounts,
      windowStart: activities.length ? activities[activities.length - 1].created_at : null,
      windowEnd: activities.length ? activities[0].created_at : null,
      averageCompletion: completionValues.length
        ? Math.round(completionValues.reduce((sum, value) => sum + value, 0) / completionValues.length)
        : null,
      averageScore: scoreValues.length
        ? Math.round(scoreValues.reduce((sum, value) => sum + value, 0) / scoreValues.length)
        : null,
      rejectedCount,
      approvedCount,
    };
  }, [activities]);

  const topPerspectives = useMemo(() => {
    return Object.entries(computed.perspectiveCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [computed.perspectiveCounts]);

  const submissionRegister = useMemo(() => {
    return activities.map((activity) => ({
      id: activity.id,
      title: activity.title || 'Untitled',
      perspective: activity.perspective_number ? `P${activity.perspective_number}` : 'Unassigned',
      status: statusLabel(activity.status),
      submitter: formatPerson(activity.submitter_name, activity.submitter_email, activity.submitter_role),
      score: activity.score == null ? '—' : String(activity.score),
      completion: activity.completion == null ? '—' : `${activity.completion}%`,
      files: Array.isArray((activity as { files?: unknown[] }).files) ? ((activity as { files?: unknown[] }).files?.length || 0) : 0,
      hosted: activity.hosted_from || activity.hosted_to ? `${formatDateTime(activity.hosted_from)}${activity.hosted_to && activity.hosted_to !== activity.hosted_from ? ` to ${formatDateTime(activity.hosted_to)}` : ''}` : '—',
      createdAt: activity.created_at,
    }));
  }, [activities]);

  const recentRejections = useMemo(() => activities.filter((activity) => (activity.status || '').toUpperCase() === 'REJECTED').slice(0, 3), [activities]);

  const printReport = () => {
    window.print();
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.18),_transparent_34%),linear-gradient(180deg,_#020617_0%,_#0f172a_100%)] px-4 py-6 text-white sm:px-6 lg:px-8 print:bg-white print:px-0 print:py-0 print:text-black">
      <div className="mx-auto max-w-7xl space-y-6 print:max-w-none">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={`/${slug}/admin`}
            className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-sky-400/40 hover:bg-sky-400/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to admin
          </Link>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRefreshTick((value) => value + 1)}
              className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-slate-100 transition hover:border-sky-400/40 hover:bg-sky-400/10"
            >
              <RefreshCcw className="h-4 w-4" />
              Refresh
            </button>
            <button
              type="button"
              onClick={printReport}
              className="inline-flex items-center gap-2 rounded-full bg-sky-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-sky-400"
            >
              <Printer className="h-4 w-4" />
              Print / Save PDF
            </button>
            <a
              href={`/api/admin/report/export?schoolSlug=${encodeURIComponent(slug)}`}
              className="inline-flex items-center gap-2 rounded-full border border-cyan-400/30 bg-cyan-400/10 px-4 py-2 text-sm font-semibold text-cyan-100 transition hover:border-cyan-300/50 hover:bg-cyan-400/20"
            >
              <FileDown className="h-4 w-4" />
              Download DOCX
            </a>
          </div>
        </div>

        <section className="overflow-hidden rounded-[2rem] border border-white/10 bg-white/6 shadow-[0_24px_80px_rgba(15,23,42,0.45)] print:rounded-none print:border-0 print:bg-white print:shadow-none">
          <div className="border-b border-white/10 px-6 py-6 sm:px-8 print:border-slate-200 print:px-0">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-4xl">
                <p className="text-xs font-semibold uppercase tracking-[0.32em] text-sky-300 print:text-slate-500">School report</p>
                <h1 className="mt-2 text-3xl font-black text-white print:text-slate-900">{slug}</h1>
                <p className="mt-2 max-w-3xl text-sm text-slate-300 print:text-slate-600">
                  Printable activity register covering recent submissions, perspectives, approval state, and rejection follow-up.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 text-sm text-slate-200 print:border-slate-200 print:bg-slate-50 print:text-slate-700">
                <div>Generated: {formatDateTime(generatedAt)}</div>
                <div>Window: {formatDateTime(computed.windowStart)} - {formatDateTime(computed.windowEnd)}</div>
                <div>Entries: {activities.length}</div>
              </div>
            </div>
          </div>

          <div className="grid gap-4 px-6 py-6 sm:px-8 xl:grid-cols-[1.5fr_1fr] print:grid-cols-1 print:gap-6 print:px-0 print:py-0">
            <div className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <ReportStat label="Latest entries" value={String(activities.length)} tone="from-sky-400/30 to-cyan-400/10" note="Admin activity feed" />
                <ReportStat label="Approved" value={String(computed.approvedCount)} tone="from-emerald-400/30 to-emerald-400/10" note="VP approved + finalized" />
                <ReportStat label="Rejected" value={String(computed.rejectedCount)} tone="from-rose-400/30 to-rose-400/10" note="Needs follow-up" />
                <ReportStat label="Avg completion" value={computed.averageCompletion == null ? '—' : `${computed.averageCompletion}%`} tone="from-amber-400/30 to-amber-400/10" note={computed.averageScore == null ? 'No completion data' : `Avg score ${computed.averageScore}`} />
              </div>

              <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2">
                <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 print:border-slate-200 print:bg-white print:break-inside-avoid">
                  <h2 className="text-lg font-semibold text-white print:text-slate-900">Status distribution</h2>
                  <div className="mt-4 space-y-3">
                    {Object.entries(computed.statusCounts).length === 0 ? (
                      <p className="text-sm text-slate-400 print:text-slate-600">No activity loaded.</p>
                    ) : (
                      Object.entries(computed.statusCounts).map(([status, count]) => (
                        <div key={status} className="flex items-center justify-between gap-3">
                          <span className="text-sm text-slate-300 print:text-slate-600">{statusLabel(status)}</span>
                          <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusTone(status)}`}>{count}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 print:border-slate-200 print:bg-white print:break-inside-avoid">
                  <h2 className="text-lg font-semibold text-white print:text-slate-900">Most active perspectives</h2>
                  <div className="mt-4 space-y-3">
                    {topPerspectives.length === 0 ? (
                      <p className="text-sm text-slate-400 print:text-slate-600">No perspective data loaded.</p>
                    ) : (
                      topPerspectives.map(([perspective, count]) => (
                        <div key={perspective} className="flex items-center justify-between gap-3">
                          <span className="text-sm text-slate-300 print:text-slate-600">{perspective}</span>
                          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white print:border-slate-200 print:bg-slate-50 print:text-slate-900">{count}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 print:border-slate-200 print:bg-white print:break-inside-avoid">
                <h2 className="text-lg font-semibold text-white print:text-slate-900">Submission register</h2>
                <div className="mt-4 overflow-hidden rounded-2xl border border-white/10 print:border-slate-200">
                  <table className="min-w-full border-collapse text-sm print:text-[11px]">
                    <thead className="bg-white/5 text-left text-slate-300 print:bg-slate-50 print:text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">Title</th>
                        <th className="px-3 py-2 font-medium">Perspective</th>
                        <th className="px-3 py-2 font-medium">Status</th>
                        <th className="px-3 py-2 font-medium">Submitted by</th>
                        <th className="px-3 py-2 font-medium">Score</th>
                        <th className="px-3 py-2 font-medium">Completion</th>
                        <th className="px-3 py-2 font-medium">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activities.length === 0 ? (
                        <tr>
                          <td className="px-3 py-4 text-slate-400 print:text-slate-600" colSpan={7}>No entries found.</td>
                        </tr>
                      ) : submissionRegister.map((activity) => (
                        <tr key={String(activity.id)} className="border-t border-white/10 odd:bg-white/0 even:bg-white/[0.03] print:border-slate-200 print:even:bg-slate-50 print:break-inside-avoid">
                          <td className="px-3 py-3 align-top text-slate-100 print:text-slate-900">
                            <div className="font-medium">{activity.title}</div>
                            <div className="mt-1 text-xs text-slate-400 print:text-slate-500">Files: {activity.files}</div>
                          </td>
                          <td className="px-3 py-3 align-top text-slate-300 print:text-slate-700">{activity.perspective}</td>
                          <td className="px-3 py-3 align-top text-slate-100 print:text-slate-900">{activity.status}</td>
                          <td className="px-3 py-3 align-top text-slate-300 print:text-slate-700">{activity.submitter}</td>
                          <td className="px-3 py-3 align-top text-slate-300 print:text-slate-700">{activity.score}</td>
                          <td className="px-3 py-3 align-top text-slate-300 print:text-slate-700">{activity.completion}</td>
                          <td className="px-3 py-3 align-top text-slate-300 print:text-slate-700">
                            <div>{formatDateTime(activity.createdAt)}</div>
                            <div className="mt-1 text-xs text-slate-400 print:text-slate-500">Host: {activity.hosted}</div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <aside className="space-y-4">
              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 print:border-slate-200 print:bg-white print:break-inside-avoid">
                <h2 className="text-lg font-semibold text-white print:text-slate-900">Report notes</h2>
                <div className="mt-4 space-y-3 text-sm text-slate-300 print:text-slate-700">
                  <p>This report is based on the newest activity returned by the school admin feed.</p>
                  <p>It is intended for leadership review and can be printed directly to PDF.</p>
                  <p>The register includes perspective, submission, approval state, score, completion, and rejection follow-up fields where available.</p>
                </div>
              </div>

              <div className="rounded-3xl border border-white/10 bg-slate-950/40 p-5 print:border-slate-200 print:bg-white print:break-inside-avoid">
                <h2 className="text-lg font-semibold text-white print:text-slate-900">Recent rejections</h2>
                <div className="mt-4 space-y-3">
                  {recentRejections.length === 0 ? (
                    <p className="text-sm text-slate-400 print:text-slate-600">No rejections in the current activity window.</p>
                  ) : recentRejections.map((activity) => (
                    <div key={String(activity.id)} className="rounded-2xl border border-rose-400/20 bg-rose-400/10 p-4 text-sm text-rose-50">
                      <p className="font-semibold text-white">{activity.title || 'Untitled'}</p>
                      <p className="mt-1 text-rose-100">{activity.rejection_reason || 'No rejection reason recorded.'}</p>
                      <p className="mt-2 text-xs uppercase tracking-[0.18em] text-rose-100/80">{formatDateTime(activity.rejected_at || activity.created_at)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </aside>
          </div>
        </section>

        {loading ? <p className="text-sm text-slate-400 print:hidden">Loading report data...</p> : null}
        {error ? <p className="rounded-2xl border border-rose-400/20 bg-rose-400/10 px-4 py-3 text-sm text-rose-100 print:hidden">{error}</p> : null}
      </div>
    </main>
  );
}

function ReportStat({ label, value, note, tone }: { label: string; value: string; note: string; tone: string }) {
  return (
    <div className={`rounded-3xl border border-white/10 bg-gradient-to-br ${tone} p-4 shadow-lg print:border-slate-200 print:bg-white`}>
      <p className="text-[11px] font-semibold uppercase tracking-[0.28em] text-slate-300 print:text-slate-500">{label}</p>
      <p className="mt-3 text-3xl font-black text-white print:text-slate-900">{value}</p>
      <p className="mt-1 text-sm text-slate-300 print:text-slate-600">{note}</p>
    </div>
  );
}