import { deterministicProgress, eventCompletionForStatus, eventScoreForStatus, getDescendantIds } from '../MockData'
import type { MockEvent } from '../MockData'

type Period = 'year' | 'semi' | 'term' | 'custom'
type ExtendedPeriod = Period | 'month' | 'xyear'

function bucketLabelForDate(d: Date, period: ExtendedPeriod){
  const year = d.getFullYear()
  const month = d.getMonth() + 1
  if(period === 'year') return String(year)
  if(period === 'month') return `${year}-${String(month).padStart(2, '0')}`
  if(period === 'semi') return `${year} H${month <= 6 ? 1 : 2}`
  // term -> quarters mapping
  if(period === 'term'){
    const t = Math.ceil(month / 3)
    return `${year} T${t}`
  }
  if(period === 'xyear') return String(year)
  return `${year}`
}

export function aggregateTimeseriesForPerspective(perspectiveId:number, events: MockEvent[], period:ExtendedPeriod='year', includeNotDone=false, start?:string, end?:string){
  // determine relevant perspective ids
  const pids = getDescendantIds(perspectiveId)
  if(pids.length === 0) return []

  // filter events to only those for the descendant ids
  const filtered = events.filter(e => pids.includes(e.perspective))

  // optionally filter by custom date range
  const startTs = start ? new Date(start).getTime() : null
  const endTs = end ? new Date(end).getTime() : null
  let withRange = filtered.filter(e => {
    const t = new Date(e.date).getTime()
    if(startTs && t < startTs) return false
    if(endTs && t > endTs) return false
    return true
  })

  // x-year mode: keep only recent 3 years, bucketed by year.
  if(period === 'xyear'){
    const nowYear = new Date().getFullYear()
    withRange = withRange.filter(e => new Date(e.date).getFullYear() >= nowYear - 2)
  }

  function resolveScore(ev: MockEvent) {
    if (typeof ev.score === 'number') return ev.score
    if (typeof ev.status === 'string' && ev.status.length > 0) return eventScoreForStatus(ev.status)
    return deterministicProgress(ev.perspective)
  }

  function resolveCompletion(ev: MockEvent) {
    if (typeof ev.completion === 'number') return ev.completion
    if (typeof ev.status === 'string' && ev.status.length > 0) return eventCompletionForStatus(ev.status)
    return null
  }

  // group by bucket
  const buckets = new Map<string, Map<number, MockEvent>>()
  for(const ev of withRange){
    const d = new Date(ev.date)
    const lbl = bucketLabelForDate(d, period)
    if(!buckets.has(lbl)) buckets.set(lbl, new Map())
    const bucket = buckets.get(lbl)!
    const existing = bucket.get(ev.perspective)
    if (!existing || resolveScore(ev) >= resolveScore(existing)) {
      bucket.set(ev.perspective, ev)
    }
  }

  // If there are no events, create an empty bucket for the current year
  if(buckets.size === 0){
    const lbl = bucketLabelForDate(new Date(), period)
    buckets.set(lbl, new Map())
  }

  // build timeseries ordered by label (lexicographic approximate works for year/term strings)
  const sorted = Array.from(buckets.keys()).sort()

  const totalPers = pids.length
  const out = sorted.map(lbl => {
    const doneMap = buckets.get(lbl) || new Map()
    const doneCount = doneMap.size
    const representativeEvents = Array.from(doneMap.values())

    const doneScores = representativeEvents.map((ev) => resolveScore(ev))
    const sumDone = doneScores.reduce((s, a) => s + a, 0)
    const avgDone = doneScores.length ? Math.round(sumDone / doneScores.length) : 0

    const completionValues = representativeEvents
      .map((ev) => resolveCompletion(ev))
      .filter((value): value is number => typeof value === 'number')

    const completion = completionValues.length
      ? Math.round(completionValues.reduce((sum, value) => sum + value, 0) / completionValues.length)
      : Math.round((doneCount / totalPers) * 100)

    const average = includeNotDone ? Math.round((sumDone / totalPers) || 0) : avgDone
    return { label: lbl, doneCount, totalPers, completion, average, avgDone }
  })

  return out
}
