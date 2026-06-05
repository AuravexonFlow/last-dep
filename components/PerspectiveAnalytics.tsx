"use client"

import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useI18n } from './LanguageProvider'
import { eventScoreForStatus, getChildren, getPerspective, getDescendantIds } from './MockData'
import type { MockEvent } from './MockData'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
  Cell,
  LineChart,
  Line,
  AreaChart,
  Area,
  Legend,
  ComposedChart,
} from 'recharts'
import { bandForValue } from './utils/qualityBands'
import { aggregateTimeseriesForPerspective } from './utils/aggregation'
import { useLiveMockEvents } from './utils/mockEventStore'

type SeriesPoint = { label: string; doneCount: number; totalPers: number; completion: number; average: number; avgDone: number };
type ChartDatum =
  | { name: string; value: number; completion?: number; title?: string }
  | { name: string; pass: number; completion?: number }
  | { name: string; score: number; completion?: number };

type Period = 'year' | 'xyear' | 'semi' | 'term' | 'month' | 'custom'

/** Minimal evaluation shape accepted from parent (compatible with ApiEvaluation) */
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
  // Convert 1-6 score to 0-100 percentage for chart display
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

export default function PerspectiveAnalytics({ perspectiveId, level = 0, evaluations }: { perspectiveId: number; level?: number; evaluations?: RealEvaluation[] }) {
  const [open, setOpen] = useState(level === 0)
  const [period, setPeriod] = useState<Period>('year')
  const [includeNotDone, setIncludeNotDone] = useState(false)
  const [customStart, setCustomStart] = useState<string>('')
  const [customEnd, setCustomEnd] = useState<string>('')
  const [selectedPerspectiveId, setSelectedPerspectiveId] = useState<number>(perspectiveId)
  const [chartWidth, setChartWidth] = useState(0)
  const chartHostRef = useRef<HTMLDivElement | null>(null)
  const { t } = useI18n()

  const perspective = getPerspective(perspectiveId)
  const activePerspective = getPerspective(selectedPerspectiveId)
  const children = getChildren(perspectiveId)

  useEffect(() => {
    requestAnimationFrame(() => setSelectedPerspectiveId(perspectiveId))
  }, [perspectiveId])

  const sectionOptions = useMemo(() => {
    const ids = getDescendantIds(perspectiveId)
    return ids
      .map((id) => getPerspective(id))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .sort((a, b) => (a.code || '').localeCompare(b.code || ''))
  }, [perspectiveId])

  const liveEvents = useLiveMockEvents()

  // Convert real evaluations to MockEvent format, or fall back to mock data
  const convertedEvents = useMemo<MockEvent[]>(() => {
    if (evaluations && evaluations.length > 0) {
      return evaluations.map(evaluationToMockEvent);
    }
    return liveEvents;
  }, [evaluations, liveEvents]);

  const events = useMemo(() => {
    const ids = new Set(getDescendantIds(selectedPerspectiveId))
    return convertedEvents.filter((event) => ids.has(event.perspective))
  }, [convertedEvents, selectedPerspectiveId])

  const totals = useMemo(() => {
    const byStatus: Record<string, number> = {}
    for (const e of events) {
      const key = String(e.status ?? 'UNKNOWN')
      byStatus[key] = (byStatus[key] || 0) + 1
    }
    return { count: events.length, byStatus }
  }, [events])

  // Compute a per-child score (percentage) by averaging scores of all descendant events
  const childScores = useMemo(() => {
    const activeChildren = getChildren(selectedPerspectiveId)
    if (!activeChildren || activeChildren.length === 0) return []
    return activeChildren.map((c) => {
      const ids = getDescendantIds(c.id)
      const vals = convertedEvents
        .filter((event) => ids.includes(event.perspective))
        .map((event) => (typeof event.score === 'number' ? event.score : (typeof event.status === 'string' ? eventScoreForStatus(event.status) : getPerspective(c.id)?.progress ?? 0)))
      const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : (getPerspective(c.id)?.progress ?? 0)
      return { name: c.code || c.title, value: Math.round(avg), title: c.title }
    })
  }, [convertedEvents, selectedPerspectiveId])

  const overallAverage = useMemo(() => {
    if (!childScores || childScores.length === 0) return 0
    const sum = childScores.reduce((s, c) => s + (c.value || 0), 0)
    return Math.round(sum / childScores.length)
  }, [childScores])

  const series = useMemo<SeriesPoint[]>(() => {
    const isCustom = period === 'custom'
    return aggregateTimeseriesForPerspective(
      selectedPerspectiveId,
      events,
      period,
      includeNotDone,
      isCustom ? customStart || undefined : undefined,
      isCustom ? customEnd || undefined : undefined,
    )
  }, [selectedPerspectiveId, events, period, includeNotDone, customStart, customEnd])

  const latest = series.length > 0 ? series[series.length - 1] : null
  useEffect(() => {
    const host = chartHostRef.current
    if (!host) return

    const updateWidth = () => {
      setChartWidth(Math.max(0, Math.floor(host.getBoundingClientRect().width)))
    }

    updateWidth()

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateWidth)
    observer?.observe(host)

    window.addEventListener('resize', updateWidth)

    return () => {
      observer?.disconnect()
      window.removeEventListener('resize', updateWidth)
    }
  }, [selectedPerspectiveId, period, includeNotDone, customStart, customEnd, open, level])

  const chartData = useMemo<ChartDatum[]>(() => {
    // If the perspective is one of the mapped analytic perspectives, prefer timeseries aggregation
    const code = activePerspective?.code || ''
    const specialCodes = ['1.1.1', '1.1.2', '1.2.2']
    if (specialCodes.includes(code)) {
      if (code === '1.1.1') {
        return series.map((s) => ({ name: s.label, value: s.average, completion: s.completion, title: '' }))
      }
      if (code === '1.1.2') {
        return series.map((s) => ({ name: s.label, pass: s.average, completion: s.completion }))
      }
      if (code === '1.2.2') {
        return series.map((s) => ({ name: s.label, score: s.average, completion: s.completion }))
      }
    }

    // prefer showing per-child averaged progress when there are child perspectives
      if (childScores && childScores.length > 0) return childScores as ChartDatum[]
    return Object.entries(totals.byStatus).map(([k, v]) => ({ name: k, value: v }))
  }, [childScores, totals, activePerspective?.code, series])

  if (!perspective) return null

  return (
    <div className={`rounded-2xl p-4 bg-white/5 border border-white/8 ${level > 0 ? 'mt-3' : ''}`}>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-white">{activePerspective?.title || perspective.title}</h3>
          <div className="text-xs text-slate-300">{t('progressLabel')} {activePerspective?.progress ?? perspective.progress}%</div>
          <div className="text-xs text-slate-300">{t('eventTitle')} (aggregate): {totals.count}</div>
        </div>
        <div className="flex w-full flex-col gap-2 lg:w-auto lg:min-w-[560px]">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
            <label className="flex items-center gap-2">Analytics section
              <select
                value={selectedPerspectiveId}
                onChange={(e) => setSelectedPerspectiveId(Number(e.target.value))}
                className="bg-transparent border border-white/30 rounded px-2 py-1 text-xs"
              >
                {sectionOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.code} - {opt.title}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {([
              ['year', 'Year'],
              ['xyear', 'X years'],
              ['semi', 'Semi year'],
              ['term', 'Term'],
              ['month', 'Month'],
              ['custom', 'Custom period'],
            ] as Array<[Period, string]>).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setPeriod(key)}
                className={`rounded-md px-2 py-1 text-xs border ${period === key ? 'bg-emerald-500/30 border-emerald-300 text-white' : 'bg-white/5 border-white/20 text-slate-200'}`}
              >
                {label}
              </button>
            ))}

            <label className="ml-2 flex items-center gap-1 text-xs text-slate-200">
              <input type="checkbox" checked={includeNotDone} onChange={(e) => setIncludeNotDone(e.target.checked)} />
              Include incomplete perspectives
            </label>

            {children.length > 0 && (
              <button onClick={() => setOpen(o => !o)} className="px-3 py-1 rounded bg-white/6 text-white text-xs">
                {open ? t('collapse') || 'Collapse' : `${t('showSub') || 'Show'} ${children.length} ${t('sub') || 'sub'}`}
              </button>
            )}
          </div>

          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200">
              <span>Custom duration</span>
              <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="bg-transparent border border-white/30 rounded px-2 py-1" />
              <span>to</span>
              <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="bg-transparent border border-white/30 rounded px-2 py-1" />
            </div>
          )}

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <div className="rounded-lg border border-white/20 bg-white/5 px-3 py-2">
              <div className="text-[11px] text-slate-300">Current score</div>
              <div className="text-sm font-semibold text-white">{latest ? `${latest.average}%` : '-'} </div>
            </div>
            <div className="rounded-lg border border-white/20 bg-white/5 px-3 py-2">
              <div className="text-[11px] text-slate-300">Completion</div>
              <div className="text-sm font-semibold text-white">{latest ? `${latest.completion}%` : '-'} </div>
            </div>
            <div className="rounded-lg border border-white/20 bg-white/5 px-3 py-2">
              <div className="text-[11px] text-slate-300">Done perspectives</div>
              <div className="text-sm font-semibold text-white">{latest ? `${latest.doneCount}/${latest.totalPers}` : '-'} </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-3">
        <div ref={chartHostRef} className="min-h-72 min-w-0 rounded bg-white/6 p-2 overflow-x-auto">
          {chartWidth > 0 ? (
            <div className="min-w-[320px]" style={{ width: chartWidth, height: 288 }}>
              {/* Specialised render: line/area for some perspective codes from the Sinhala book mapping */}
              {activePerspective?.code === '1.1.1' ? (
                <LineChart width={chartWidth} height={288} data={chartData} margin={{ top: 6, right: 6, left: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" name="Score" dataKey="value" stroke="#2563eb" strokeWidth={2} dot={{ r: 3 }} />
                  <Line type="monotone" name="Completion" dataKey="completion" stroke="#10b981" strokeWidth={2} strokeDasharray="4 3" />
                </LineChart>
              ) : activePerspective?.code === '1.1.2' ? (
                <ComposedChart width={chartWidth} height={288} data={chartData} margin={{ top: 6, right: 6, left: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Legend />
                  <Bar dataKey="pass" name="Pass / Score" fill="#10b981">
                    {chartData.map((d, idx) => (
                      <Cell key={idx} fill={bandForValue((d as { pass?: number }).pass || 0).color} />
                    ))}
                  </Bar>
                  <Line type="monotone" name="Completion" dataKey="completion" stroke="#0ea5e9" strokeWidth={2} />
                </ComposedChart>
              ) : activePerspective?.code === '1.2.2' ? (
                <AreaChart width={chartWidth} height={288} data={chartData} margin={{ top: 6, right: 6, left: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Area type="monotone" name="Term score" dataKey="score" stroke="#3b82f6" fill="#93c5fd" />
                  <Line type="monotone" name="Completion" dataKey="completion" stroke="#16a34a" strokeWidth={2} />
                </AreaChart>
              ) : (
                <BarChart width={chartWidth} height={288} data={chartData} margin={{ top: 6, right: 6, left: 6, bottom: 6 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  {overallAverage > 0 && (
                    <ReferenceLine y={overallAverage} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: `Average ${overallAverage}%`, position: 'right', fill: '#f59e0b' }} />
                  )}
                  <Bar dataKey="value">
                    {chartData.map((d, idx) => {
                      const v = typeof (d as { value?: number }).value === 'number' ? (d as { value?: number }).value! : 0
                      const b = bandForValue(v)
                      return <Cell key={idx} fill={b.color} />
                    })}
                  </Bar>
                </BarChart>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {open && children.length > 0 && (
        <div className="mt-3">
          {children.map((c) => (
            <PerspectiveAnalytics key={c.id} perspectiveId={c.id} level={level + 1} evaluations={evaluations} />
          ))}
        </div>
      )}

      {open && children.length === 0 && (
        <div className="mt-3 text-sm text-slate-300">{t('leafPerspective') || 'Leaf perspective — detailed analytics shown above.'}</div>
      )}
    </div>
  )
}
