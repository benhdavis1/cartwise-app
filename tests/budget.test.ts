// The budget tracker: logged trips against the week, the month and the budget.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { addTrip, monthBudget, monthSpent, pastWeeks, removeTrip, thisWeekTrips, underBudget, weekSpent } from '../src/lib/budget';
import { defaultState } from '../src/lib/defaults';
import { plan } from '../src/lib/planner';
import type { AppState } from '../src/lib/types';
import { closeWeek } from '../src/lib/weeks';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('trips are logged, rounded, and bad amounts are refused', () => {
  const s = sample();
  assert.equal(addTrip(s, -3, 'Aldi'), null);
  assert.equal(addTrip(s, NaN, 'Aldi'), null);
  const t = addTrip(s, 84.174, 'Aldi')!;
  assert.equal(t.amount, 84.17);
  assert.equal(s.trips.length, 1);
  removeTrip(s, t.id);
  assert.equal(s.trips.length, 0);
});

test('this week counts trips since the week started; the month counts the calendar month', () => {
  const s = sample();
  s.weekStart = new Date(2026, 11, 6, 18).toISOString();
  addTrip(s, 40, 'Aldi', new Date(2026, 11, 5, 12)); // before the week started
  addTrip(s, 60.5, 'Jewel-Osco', new Date(2026, 11, 7, 12));
  addTrip(s, 20, 'Aldi', new Date(2026, 11, 8, 12));
  addTrip(s, 99, 'Aldi', new Date(2026, 10, 28, 12)); // November
  assert.equal(thisWeekTrips(s, new Date(2026, 11, 9)).length, 2);
  assert.equal(weekSpent(s, new Date(2026, 11, 9)), 80.5);
  assert.equal(monthSpent(s, new Date(2026, 11, 9)), 120.5);
  assert.equal(monthBudget(150), 650);
});

test('closing a week saves what was spent, and the total under budget adds up', () => {
  const s = sample();
  s.settings.budget = 150;
  const start = new Date(2026, 11, 6, 18);
  s.weekStart = start.toISOString();
  addTrip(s, 100, 'Aldi', new Date(2026, 11, 7));
  addTrip(s, 30, 'Jewel-Osco', new Date(2026, 11, 8));
  const r = plan(s);
  assert.ok(r.ok);
  closeWeek(s, r, new Date(2026, 11, 13, 18));
  assert.equal(s.weeks[0].spent, 130);
  assert.equal(s.weeks[0].budget, 150);
  addTrip(s, 170, 'Aldi', new Date(2026, 11, 14));
  closeWeek(s, plan(s), new Date(2026, 11, 20, 18));
  assert.equal(pastWeeks(s).length, 2);
  assert.deepEqual(underBudget(s), { weeks: 2, amount: 0 }); // +20 then -20
  // A week with nothing logged isn't counted.
  closeWeek(s, plan(s), new Date(2026, 11, 27, 18));
  assert.equal(s.weeks[0].spent, undefined);
  assert.equal(pastWeeks(s).length, 2);
});
