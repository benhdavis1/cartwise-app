// Staples, starting next week, repeating a week, and staple suggestions.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { plan } from '../src/lib/planner';
import type { AppState } from '../src/lib/types';
import { closeWeek, repeatWeek, suggestedStaples } from '../src/lib/weeks';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });
const clone = (s: AppState): AppState => JSON.parse(JSON.stringify(s));

test('a staple is always on the list and adds to the total', () => {
  const s = sample();
  s.settings.diet = { veg: 1 };
  const before = plan(s);
  s.staples = { tuna: 2 }; // fish, banned for vegetarian meals, but staples follow the shopper not the diet
  const after = plan(s);
  assert.ok(before.ok && after.ok);
  if (!before.ok || !after.ok) return;
  const line = after.lines.find((l) => l.iid === 'tuna');
  assert.ok(line && line.staple);
  assert.ok(line!.pk >= 2);
  assert.ok(after.total > before.total);
});

test('an avoided item is never added as a staple', () => {
  const s = sample();
  s.staples = { tuna: 1 };
  s.avoid = { tuna: 1 };
  const r = plan(s);
  assert.ok(r.ok && !r.lines.some((l) => l.iid === 'tuna'));
});

test('starting next week saves this week, clears check-offs and rotates the meals', () => {
  const s = sample();
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  s.got = { eggs: 1, milk: 1 };
  s.have = { rice: 1 };
  const d = clone(s);
  closeWeek(d, r, new Date('2026-12-05T20:00:00Z'));
  assert.equal(d.weeks.length, 1);
  assert.deepEqual(d.weeks[0].got.sort(), ['eggs', 'milk']);
  assert.equal(d.weeks[0].total, Math.round(r.total * 100) / 100);
  assert.deepEqual(d.got, {});
  assert.deepEqual(d.have, {});
  assert.equal(d.week, 1);
  const r2 = plan(d);
  assert.ok(r2.ok);
  if (!r2.ok) return;
  assert.notDeepEqual(r2.sch, r.sch); // a new week isn't a copy of the last one
  // ...but "Same meals" brings it back
  repeatWeek(d, d.weeks[0]);
  const r3 = plan(d);
  assert.ok(r3.ok);
  if (r3.ok) assert.deepEqual(r3.sch, r.sch);
});

test('items bought 3 of the last 4 weeks are suggested as staples', () => {
  const s = sample();
  const w = (got: string[]) => ({ at: '2026-12-01T00:00:00Z', total: 90, stores: ['ALDI'], got, meals: {} });
  s.weeks = [w(['eggs', 'milk']), w(['eggs', 'milk', 'pb']), w(['eggs']), w(['milk', 'pb'])];
  assert.deepEqual(suggestedStaples(s), ['eggs', 'milk']);
  s.staples = { eggs: 1 };
  assert.deepEqual(suggestedStaples(s), ['milk']);
  s.weeks = s.weeks.slice(0, 2);
  assert.deepEqual(suggestedStaples(s), []); // too little history to say
});
