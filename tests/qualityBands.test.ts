import test from 'node:test'
import assert from 'node:assert/strict'

import { bandForValue } from '../components/utils/qualityBands'

test('bandForValue maps scores to the correct quality band', () => {
  assert.equal(bandForValue(95).key, 'excellent')
  assert.equal(bandForValue(80).key, 'very_good')
  assert.equal(bandForValue(65).key, 'good')
  assert.equal(bandForValue(50).key, 'satisfactory')
  assert.equal(bandForValue(30).key, 'needs_improvement')
  assert.equal(bandForValue(5).key, 'poor')
})