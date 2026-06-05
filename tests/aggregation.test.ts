import test from 'node:test'
import assert from 'node:assert/strict'

import { aggregateTimeseriesForPerspective } from '../components/utils/aggregation'

test('aggregateTimeseriesForPerspective calculates score and completion for descendant events', () => {
  const series = aggregateTimeseriesForPerspective(
    2,
    [
      { perspective: 3, date: '2026-01-05T12:00:00Z', id: 1 },
      { perspective: 7, date: '2026-01-15T12:00:00Z', id: 2 },
    ],
    'year',
    false,
  )

  assert.equal(series.length, 1)
  assert.equal(series[0].label, '2026')
  assert.equal(series[0].doneCount, 2)
  assert.equal(series[0].totalPers, 6)
  assert.equal(series[0].completion, 33)
  assert.equal(series[0].average, 55)
})

test('aggregateTimeseriesForPerspective includes incomplete perspectives in the average when requested', () => {
  const series = aggregateTimeseriesForPerspective(
    2,
    [
      { perspective: 3, date: '2026-01-05T12:00:00Z', id: 1 },
      { perspective: 7, date: '2026-01-15T12:00:00Z', id: 2 },
    ],
    'year',
    true,
  )

  assert.equal(series.length, 1)
  assert.equal(series[0].average, 18)
  assert.equal(series[0].avgDone, 55)
})
