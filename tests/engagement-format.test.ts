import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  formatCompactCount,
  formatLikeCount,
  formatViewCount
} from '../lib/engagement-format'

void test('view counts use the Bulgarian count form, singular after „един“', () => {
  assert.equal(formatViewCount(1), '1 преглед')
  assert.equal(formatViewCount(2), '2 прегледа')
  assert.equal(formatViewCount(11), '11 прегледа')
  assert.equal(formatViewCount(21), '21 преглед')
  assert.equal(formatViewCount(111), '111 прегледа')
  assert.equal(formatViewCount(66), '66 прегледа')
})

void test('like counts read as харесване / харесвания', () => {
  assert.equal(formatLikeCount(1), '1 харесване')
  assert.equal(formatLikeCount(0), '0 харесвания')
  assert.equal(formatLikeCount(13), '13 харесвания')
  assert.equal(formatLikeCount(101), '101 харесване')
})

// Intl puts a no-break space inside the numbers, hence \s.
void test('large numbers are grouped and shortened the Bulgarian way', () => {
  assert.match(formatViewCount(12_400), /^12\s400 прегледа$/)
  assert.equal(formatCompactCount(980), '980')
  assert.match(formatCompactCount(1240), /^1,2\sхил\.$/)
  assert.match(formatCompactCount(15_000), /^15\sхил\.$/)
})
