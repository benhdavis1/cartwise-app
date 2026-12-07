// Today's place in the plan, counted in calendar days on the phone's clock.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayDate, planDay } from '../src/lib/today';

const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h);

test('day 1 is the start day, even late at night', () => {
  const start = at(2026, 12, 6, 21).toISOString();
  assert.equal(planDay(start, 7, at(2026, 12, 6, 23)), 0);
  assert.equal(planDay(start, 7, at(2026, 12, 7, 7)), 1);
  assert.equal(planDay(start, 7, at(2026, 12, 12, 20)), 6);
});

test('no day when the plan has run out, has not started, or has no start', () => {
  const start = at(2026, 12, 6).toISOString();
  assert.equal(planDay(start, 7, at(2026, 12, 13)), null);
  assert.equal(planDay(start, 3, at(2026, 12, 9)), null);
  assert.equal(planDay(start, 7, at(2026, 12, 5)), null);
  assert.equal(planDay(undefined, 7), null);
  assert.equal(planDay('not a date', 7), null);
});

test('real dates for each plan day, across a month end', () => {
  const start = at(2026, 12, 30).toISOString();
  assert.equal(dayDate(start, 0), 'Wed, Dec 30');
  assert.equal(dayDate(start, 2), 'Fri, Jan 1');
  assert.equal(dayDate(undefined, 1), '');
});
