"use client"

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  ComposedChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { eventCompletionForStatus, eventScoreForStatus, getChildren, getPerspective, getDescendantIds } from './MockData';
import type { MockEvent } from './MockData';
import { useLiveMockEvents } from './utils/mockEventStore';

/** Minimal evaluation shape for real data */
type RealEvaluation = {
  id: string;
  title: string | null;
  description: string | null;
  status: string | null;
  indicator_code: string | null;
  score: number | null;
  completion: number | null;
  perspective_number: number | null;
  created_at: string;
  academic_year: number | null;
  term: number | null;
};

/** Convert a real evaluation to a MockEvent-compatible object */
function evaluationToMockEvent(ev: RealEvaluation): MockEvent {
  const rawScore = typeof ev.score === 'number' ? ev.score : 0;
  const pctScore = rawScore > 0 && rawScore <= 6 ? Math.round((rawScore / 6) * 100) : rawScore;
  const completion = typeof ev.completion === 'number'
    ? ev.completion
    : (ev.status === 'FINALIZED' ? 100 : ev.status === 'VP_APPROVED' ? 66 : pctScore > 0 ? pctScore : 0);

  return {
    id: parseInt(ev.id.replace(/\D/g, '').slice(0, 8) || '0', 10) || Date.now(),
    perspective: ev.perspective_number ?? 0,
    date: ev.created_at || new Date().toISOString(),
    title: ev.title ?? undefined,
    description: ev.description ?? undefined,
    files: [],
    status: (ev.status as MockEvent['status']) ?? undefined,
    score: pctScore,
    completion,
  };
}

function getGradeLabel(score: number) {
  if (score >= 90) return 'Outstanding';
  if (score >= 75) return 'Very Good';
  if (score >= 60) return 'Good';
  if (score >= 45) return 'Satisfactory';
  if (score >= 25) return 'Developing';
  return 'Needs Support';
}

function getGradeBand(score: number) {
  if (score >= 90) return '#22c55e';
  if (score >= 75) return '#38bdf8';
  if (score >= 60) return '#60a5fa';
  if (score >= 45) return '#f59e0b';
  if (score >= 25) return '#f97316';
  return '#ef4444';
}

type Applied = {
  periodType: string;
  year: number;
  xYears: number;
  semi: number;
  term: number;
  month: number;
  week: number;
  termFilter: 'all'|'1'|'2'|'3';
  monthFilter: 'all'|`${number}`;
  customEnabled: boolean;
  customFrom: string;
  customTo: string;
  includeIncomplete: boolean;
  granularity: 'auto'|'year'|'term'|'month'|'week'|'day'|'custom';
  chartMode: 'auto'|'line'|'bar'|'both';
}

export default function SectionMetricsPanel({ perspectiveId, schoolSlug }: { perspectiveId: number; schoolSlug?: string }) {
  const perspective = getPerspective(perspectiveId);
  const children = getChildren(perspectiveId);
  const liveEvents = useLiveMockEvents();

  // Fetch real evaluations when schoolSlug is provided
  const [realEvaluations, setRealEvaluations] = useState<RealEvaluation[]>([]);

  useEffect(() => {
    if (!schoolSlug) return;
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(
          `/api/perspective-evaluations?schoolSlug=${encodeURIComponent(schoolSlug)}`,
          { signal: controller.signal }
        );
        const body = await res.json().catch(() => null);
        if (res.ok && Array.isArray(body?.evaluations)) {
          setRealEvaluations(body.evaluations);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          console.error('SectionMetricsPanel: failed to load evaluations', err);
        }
      } finally {
        // fetch complete
      }
    })();
    return () => controller.abort();
  }, [schoolSlug]);

  // Convert real evaluations to MockEvent format, or fall back to mock data
  const convertedEvents = useMemo<MockEvent[]>(() => {
    if (realEvaluations.length > 0) {
      return realEvaluations.map(evaluationToMockEvent);
    }
    return liveEvents;
  }, [realEvaluations, liveEvents]);

  // Time range selector state (controls)
  const [periodType, setPeriodType] = useState<'year'|'xyears'|'semi'|'term'|'month'|'week'|'custom'>('year')
  const [year, setYear] = useState<number>(new Date().getFullYear())
  const [xYears] = useState<number>(3)
  const [semi] = useState<number>(1)
  const [term] = useState<number>(1)
  const [month] = useState<number>(new Date().getMonth() + 1)
  const [week] = useState<number>(1)
  const [termFilter, setTermFilter] = useState<'all'|'1'|'2'|'3'>('all')
  const [monthFilter, setMonthFilter] = useState<'all'|`${number}`>('all')
  const [customEnabled, setCustomEnabled] = useState<boolean>(false)
  const [customFrom, setCustomFrom] = useState<string>('')
  const [customTo, setCustomTo] = useState<string>('')
  const [includeIncomplete, setIncludeIncomplete] = useState<boolean>(false)
  const [granularity, setGranularity] = useState<'auto'|'year'|'term'|'month'|'week'|'day'|'custom'>('auto')
  const [chartMode] = useState<'auto'|'line'|'bar'|'both'>('auto')

  // applied selection (only updated when user clicks Apply)
  const [applied, setApplied] = useState<Applied>({ periodType, year, xYears, semi, term, month, week, termFilter, monthFilter, customEnabled, customFrom, customTo, includeIncomplete, granularity, chartMode })
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    requestAnimationFrame(() => setMounted(true))
  }, [])

  useEffect(() => {
    const derivedPeriodType: 'year'|'custom' = customEnabled ? 'custom' : 'year'
    requestAnimationFrame(() => {
      setPeriodType(derivedPeriodType)
      setApplied({
        periodType: derivedPeriodType,
        year,
        xYears,
        semi,
        term,
        month,
        week,
        termFilter,
        monthFilter,
        customEnabled,
        customFrom,
        customTo,
        includeIncomplete,
        granularity,
        chartMode,
      })
    })
  }, [year, xYears, semi, term, month, week, termFilter, monthFilter, customEnabled, customFrom, customTo, includeIncomplete, granularity, chartMode])

  const matchesExtraFilters = useCallback((d: Date, sel = applied) => {
    const month = d.getMonth() + 1
    const term = month <= 4 ? 1 : month <= 8 ? 2 : 3
    if (sel.termFilter && sel.termFilter !== 'all' && term !== Number(sel.termFilter)) return false
    if (sel.monthFilter && sel.monthFilter !== 'all' && month !== Number(sel.monthFilter)) return false
    return true
  }, [applied])

  function handleSnapshot() {
    const host = document.querySelector('section')
    const svg = host?.querySelector('svg')
    if (!svg) return
    const serializer = new XMLSerializer()
    const source = serializer.serializeToString(svg)
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `section-snapshot-${Date.now()}.svg`
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
    URL.revokeObjectURL(url)
  }

  const periodRange = useCallback((sel = applied) => {
    const y = Number(sel.year)
    const pt: string = sel.periodType
    if (pt === 'year') return { from: new Date(y,0,1), to: new Date(y,11,31,23,59,59) }
    if (pt === 'xyears') {
      const now = new Date()
      const fromY = now.getFullYear() - Math.max(1, Number(sel.xYears || 3)) + 1
      return { from: new Date(fromY, 0, 1), to: new Date(now.getFullYear(), 11, 31, 23, 59, 59) }
    }
    if (pt === 'semi') {
      if (sel.semi === 1) return { from: new Date(y,0,1), to: new Date(y,5,30,23,59,59) }
      return { from: new Date(y,6,1), to: new Date(y,11,31,23,59,59) }
    }
    if (pt === 'term') {
      if (sel.term === 1) return { from: new Date(y,0,1), to: new Date(y,3,30,23,59,59) }
      if (sel.term === 2) return { from: new Date(y,4,1), to: new Date(y,7,31,23,59,59) }
      return { from: new Date(y,8,1), to: new Date(y,11,31,23,59,59) }
    }
    if (pt === 'month') return { from: new Date(y, sel.month - 1, 1), to: new Date(y, sel.month - 1, 31, 23,59,59) }
    if (pt === 'week') {
      const start = new Date(y, 0, 1 + (sel.week - 1) * 7)
      const end = new Date(start)
      end.setDate(start.getDate() + 6)
      end.setHours(23,59,59)
      return { from: start, to: end }
    }
    if (pt === 'custom' && sel.customFrom && sel.customTo) return { from: new Date(sel.customFrom), to: new Date(sel.customTo + 'T23:59:59') }
    return { from: new Date(0), to: new Date() }
  }, [applied])

  const computed = useMemo(() => {
    const { from, to } = periodRange(applied)
    const scopedPerspectiveIds = children.length
      ? Array.from(new Set(children.flatMap((c) => getDescendantIds(c.id))))
      : getDescendantIds(perspectiveId)
    const totalScoped = Math.max(1, scopedPerspectiveIds.length)

    function resolveScore(ev: MockEvent) {
      if (typeof ev.score === 'number') return ev.score
      if (typeof ev.status === 'string' && ev.status.length > 0) return eventScoreForStatus(ev.status)
      return getPerspective(ev.perspective)?.progress ?? 0
    }

    function resolveCompletion(ev: MockEvent) {
      if (typeof ev.completion === 'number') return ev.completion
      if (typeof ev.status === 'string' && ev.status.length > 0) return eventCompletionForStatus(ev.status)
      return null
    }

    function scoreFromEvents(evs: MockEvent[]) {
      const byPerspective = new Map<number, { score: number; completion: number | null }>()
      for (const e of evs) {
        const score = resolveScore(e)
        const completion = resolveCompletion(e)
        const prev = byPerspective.get(e.perspective)
        if (!prev || score >= prev.score) byPerspective.set(e.perspective, { score, completion })
      }
      const doneCount = byPerspective.size
      const representative = Array.from(byPerspective.values())
      const sum = representative.reduce((s, item) => s + item.score, 0)
      const completionValues = representative.map((item) => item.completion).filter((value): value is number => typeof value === 'number')
      const denominator = applied.includeIncomplete ? totalScoped : Math.max(1, doneCount)
      const value = Math.round(sum / denominator)
      const completion = completionValues.length
        ? Math.round(completionValues.reduce((s, n) => s + n, 0) / completionValues.length)
        : Math.round((doneCount / totalScoped) * 100)
      return { value, completion }
    }

    // Category data per-child (as before)
    const categoryData = children.map((child, index) => {
      const childIds = new Set(getDescendantIds(child.id))
      const evs = convertedEvents.filter((e: MockEvent) => {
        if (!childIds.has(e.perspective)) return false
        const d = new Date(e.date)
        return d >= from && d <= to && matchesExtraFilters(d)
      })
      if (evs.length === 0) {
        return {
          code: child.code || `1.${index + 1}`,
          title: child.title,
          value: child.progress,
          grade: getGradeLabel(child.progress),
        }
      }
      const total = evs.reduce((s, e) => s + resolveScore(e), 0)
      const percent = Math.round(total / evs.length)
      return {
        code: child.code || `1.${index + 1}`,
        title: child.title,
        value: percent,
        grade: getGradeLabel(percent),
      }
    })

    // Time-series buckets (horizon) when granularity applied
    const msDay = 24 * 60 * 60 * 1000
    const diffDays = Math.round((to.getTime() - from.getTime()) / msDay)

    // resolve granularity
    let gran = applied?.granularity || 'auto'
    if (gran === 'auto') gran = diffDays > 90 ? 'month' : 'week'
    const appliedChartMode = applied?.chartMode || 'auto'

    function bucketsFor(fromDate: Date, toDate: Date, g: string) {
      const buckets: { start: Date; end: Date; label: string }[] = []
      if (g === 'year') {
        const startY = fromDate.getFullYear()
        const endY = toDate.getFullYear()
        for (let y = startY; y <= endY; y++) {
          buckets.push({ start: new Date(y, 0, 1), end: new Date(y, 11, 31, 23, 59, 59), label: String(y) })
        }
        return buckets
      }
      if (g === 'term') {
        const y = fromDate.getFullYear()
        buckets.push({ start: new Date(y, 0, 1), end: new Date(y, 3, 30, 23, 59, 59), label: `Term 1 ${y}` })
        buckets.push({ start: new Date(y, 4, 1), end: new Date(y, 7, 31, 23, 59, 59), label: `Term 2 ${y}` })
        buckets.push({ start: new Date(y, 8, 1), end: new Date(y, 11, 31, 23, 59, 59), label: `Term 3 ${y}` })
        return buckets
      }
      if (g === 'month') {
        let cur = new Date(fromDate.getFullYear(), fromDate.getMonth(), 1)
        while (cur <= toDate) {
          const end = new Date(cur.getFullYear(), cur.getMonth() + 1, 0, 23, 59, 59)
          buckets.push({ start: new Date(cur), end, label: `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, '0')}` })
          cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1)
        }
        return buckets
      }
      if (g === 'week') {
        let cur = new Date(fromDate)
        // align to week start (same as periodRange week logic)
        while (cur <= toDate) {
          const start = new Date(cur)
          const end = new Date(start)
          end.setDate(start.getDate() + 6)
          end.setHours(23, 59, 59)
          const weekNum = Math.floor((start.getTime() - new Date(start.getFullYear(), 0, 1).getTime()) / (7 * msDay)) + 1
          buckets.push({ start: new Date(start), end, label: `${start.getFullYear()}-W${String(weekNum).padStart(2, '0')}` })
          cur = new Date(start)
          cur.setDate(cur.getDate() + 7)
        }
        return buckets
      }
      if (g === 'day' || g === 'custom') {
        const cur = new Date(fromDate)
        while (cur <= toDate) {
          const start = new Date(cur)
          const end = new Date(cur)
          end.setHours(23, 59, 59)
          buckets.push({ start: new Date(start), end, label: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}-${String(start.getDate()).padStart(2, '0')}` })
          cur.setDate(cur.getDate() + 1)
        }
        return buckets
      }
      return []
    }

    const buckets = bucketsFor(from, to, gran)

    // all events for children
    const allEvents = convertedEvents.filter((e) => {
      const ids = new Set(children.flatMap((c) => getDescendantIds(c.id)))
      return ids.has(e.perspective) && matchesExtraFilters(new Date(e.date))
    })

    // fallback static average across children
    const fallback = Math.round(categoryData.reduce((s, it) => s + it.value, 0) / Math.max(1, categoryData.length))
    const fallbackCompletion = Math.min(100, Math.round((allEvents.length > 0 ? 100 : 0)))

    const timeSeriesData = buckets.map((b) => {
      const evs = allEvents.filter((e: MockEvent) => {
        const d = new Date(e.date)
        return d >= b.start && d <= b.end
      })
      if (evs.length === 0) return { label: b.label, value: fallback, completion: fallbackCompletion }
      const scored = scoreFromEvents(evs)
      return { label: b.label, value: scored.value, completion: scored.completion }
    })

    const isTimeSeries = buckets.length > 0 && ['year', 'term', 'month', 'week', 'day', 'custom'].includes(gran)
    const resolvedMode = appliedChartMode === 'auto'
      ? (isTimeSeries ? 'both' : (perspective?.code === '1.1.1' ? 'line' : 'bar'))
      : appliedChartMode

    return { categoryData, timeSeriesData, isTimeSeries, resolvedMode }
  }, [children, applied, perspectiveId, matchesExtraFilters, periodRange, perspective?.code, convertedEvents])

  if (!perspective) return null;

  const categoryData = computed.categoryData
  const timeSeriesData = computed.timeSeriesData
  const isTimeSeries = computed.isTimeSeries
  const resolvedMode = computed.resolvedMode

  const average = isTimeSeries
    ? Math.round(timeSeriesData.reduce((sum, pt) => sum + pt.value, 0) / Math.max(1, timeSeriesData.length))
    : Math.round(categoryData.reduce((sum, item) => sum + item.value, 0) / Math.max(1, categoryData.length));
  const completionAverage = isTimeSeries
    ? Math.round(timeSeriesData.reduce((sum, pt: { completion: number }) => sum + (pt.completion || 0), 0) / Math.max(1, timeSeriesData.length))
    : 100

  const highest = categoryData.reduce((best, item) => (item.value > best.value ? item : best), categoryData[0]);
  const lowest = categoryData.reduce((worst, item) => (item.value < worst.value ? item : worst), categoryData[0]);
  const objectiveTrend = perspective.code === '1.1.1';

  return (
    <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-950/60 via-slate-900/60 to-slate-950/80 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.45)]">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-[0.3em] text-sky-300/80">Section analytics</p>
          <h2 className="mt-1 text-2xl font-semibold text-white">{perspective.title}</h2>
          <p className="mt-2 text-sm text-slate-300">
            {objectiveTrend
              ? 'The trend line highlights the rise and fall across the curricular objective stages.'
              : 'The bar chart summarizes how the whole primary section is grading across its main sub-areas.'}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4 lg:min-w-[420px]">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Average</div>
            <div className="mt-1 text-2xl font-semibold text-white">{average}%</div>
            <div className="text-xs text-slate-300">{getGradeLabel(average)}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Completion</div>
            <div className="mt-1 text-2xl font-semibold text-white">{completionAverage}%</div>
            <div className="text-xs text-slate-300">Coverage</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Highest</div>
            <div className="mt-1 text-2xl font-semibold text-white">{highest.value}%</div>
            <div className="text-xs text-slate-300">{highest.code}</div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] uppercase tracking-[0.24em] text-slate-400">Lowest</div>
            <div className="mt-1 text-2xl font-semibold text-white">{lowest.value}%</div>
            <div className="text-xs text-slate-300">{lowest.code}</div>
          </div>
        </div>
      </div>

      {/* Time range selector */}
      <div className="mb-4 mt-4 flex flex-wrap items-center gap-2">
        {!customEnabled && (
          <>
            <label className="text-sm text-slate-300">Year</label>
            <input type="number" value={year} onChange={e => setYear(Number(e.target.value))} className="w-24 rounded px-2 py-1 bg-white/6 text-white" />

            <label className="text-sm text-slate-300">Term</label>
            <select value={termFilter} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setTermFilter(e.target.value as 'all'|'1'|'2'|'3')} className="rounded px-2 py-1 bg-white/6 text-white">
              <option value="all">All</option>
              <option value="1">T1</option>
              <option value="2">T2</option>
              <option value="3">T3</option>
            </select>

            <label className="text-sm text-slate-300">Month</label>
            <select value={monthFilter} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setMonthFilter(e.target.value as 'all'|`${number}`)} className="rounded px-2 py-1 bg-white/6 text-white">
              <option value="all">All</option>
              <option value="1">January</option>
              <option value="2">February</option>
              <option value="3">March</option>
              <option value="4">April</option>
              <option value="5">May</option>
              <option value="6">June</option>
              <option value="7">July</option>
              <option value="8">August</option>
              <option value="9">September</option>
              <option value="10">October</option>
              <option value="11">November</option>
              <option value="12">December</option>
            </select>
          </>
        )}

        <label className="inline-flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={customEnabled} onChange={e => setCustomEnabled(e.target.checked)} />
          Custom
        </label>

        {customEnabled && (
          <>
            <input type="date" value={customFrom} onChange={e => setCustomFrom(e.target.value)} className="rounded px-2 py-1 bg-white/6 text-white" />
            <input type="date" value={customTo} onChange={e => setCustomTo(e.target.value)} className="rounded px-2 py-1 bg-white/6 text-white" />
          </>
        )}

        <label className="text-sm text-slate-300">Granularity:</label>
        <select value={granularity} onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setGranularity(e.target.value as Applied['granularity'])} className="rounded px-2 py-1 bg-white/6 text-white">
          <option value="auto">Auto</option>
          <option value="year">Year</option>
          <option value="term">Term</option>
          <option value="month">Month</option>
          <option value="week">Week</option>
          <option value="day">Day</option>
        </select>

        <label className="ml-2 inline-flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" checked={includeIncomplete} onChange={e => setIncludeIncomplete(e.target.checked)} />
          Include incomplete
        </label>

        <button onClick={handleSnapshot} className="ml-2 rounded px-3 py-1 bg-white/8 text-black/80">Snap Shot</button>
      </div>

      <div className="mt-5 h-[320px] rounded-2xl border border-white/10 bg-slate-950/40 p-3">
        {!mounted ? (
          <div className="flex h-full w-full items-center justify-center text-slate-400">Loading chart…</div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {isTimeSeries ? (
              <ComposedChart data={timeSeriesData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.2)" />
                <XAxis dataKey="label" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis tick={{ fill: '#cbd5e1', fontSize: 12 }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14 }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Legend />
                <ReferenceLine y={average} stroke="#f59e0b" strokeDasharray="6 6" label={{ value: 'Average', fill: '#f59e0b', position: 'insideTopRight' }} />
                <Bar dataKey="value" name="Snapshot %" radius={[6, 6, 0, 0]} hide={resolvedMode === 'line'}>
                  {timeSeriesData.map((entry) => (
                    <Cell key={entry.label} fill={getGradeBand(entry.value)} />
                  ))}
                </Bar>
                <Line type="monotone" dataKey="completion" name="Growth %" stroke="#22c55e" strokeWidth={2} strokeDasharray="6 4" dot={false} hide={resolvedMode === 'bar'} />
              </ComposedChart>
            ) : resolvedMode === 'line' ? (
              <LineChart data={categoryData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.2)" />
                <XAxis dataKey="code" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis tick={{ fill: '#cbd5e1', fontSize: 12 }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14 }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Legend />
                <Line type="monotone" dataKey="value" name="Growth %" stroke="#38bdf8" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                <ReferenceLine y={average} stroke="#f59e0b" strokeDasharray="6 6" label={{ value: 'Average', fill: '#f59e0b', position: 'insideTopRight' }} />
              </LineChart>
            ) : (
              <BarChart data={categoryData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="4 4" stroke="rgba(148, 163, 184, 0.2)" />
                <XAxis dataKey="code" tick={{ fill: '#cbd5e1', fontSize: 12 }} />
                <YAxis tick={{ fill: '#cbd5e1', fontSize: 12 }} domain={[0, 100]} />
                <Tooltip
                  contentStyle={{ background: '#0f172a', border: '1px solid rgba(255,255,255,0.12)', borderRadius: 14 }}
                  labelStyle={{ color: '#e2e8f0' }}
                />
                <Legend />
                <ReferenceLine y={average} stroke="#f59e0b" strokeDasharray="6 6" label={{ value: 'Average', fill: '#f59e0b', position: 'insideTopRight' }} />
                <Bar dataKey="value" name="Snapshot %" radius={[10, 10, 0, 0]}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.code} fill={getGradeBand(entry.value)} />
                  ))}
                </Bar>
              </BarChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {categoryData.map((item) => (
          <span key={item.code} className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs text-slate-200">
            {item.code} {item.value}% {item.grade}
          </span>
        ))}
      </div>
    </section>
  );
}