// Cook once, eat twice: leftovers nights and lunch from last night's dinner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RC } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { isLeftover, leftoverDays, plan } from '../src/lib/planner';
import { setDinners } from '../src/lib/saleMeals';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('leftovers nights repeat the dinner before them', () => {
  const s = sample();
  s.settings.leftNights = 2;
  assert.deepEqual(leftoverDays(s), [2, 5]);
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.sch[2].d, r.sch[1].d);
  assert.equal(r.sch[5].d, r.sch[4].d);
  assert.ok(isLeftover(2, 'd', s) && !isLeftover(1, 'd', s));
  // A dinner picked by hand wins over leftovers.
  s.locks['2d'] = Object.keys(RC).find((id) => RC[id].s === 'd' && id !== r.sch[1].d)!;
  const r2 = plan(s);
  assert.ok(r2.ok && r2.sch[2].d === s.locks['2d']);
  assert.equal(isLeftover(2, 'd', s), false);
});

test('lunch can be last night\'s dinner, and the shopping covers the double batch', () => {
  const s = sample();
  s.settings.lunchLeft = true;
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  for (let d = 1; d < s.settings.days; d++) assert.equal(r.sch[d].l, r.sch[d - 1].d);
  assert.notEqual(r.sch[0].l, null); // day 1 lunch is a normal lunch
});

test('picking sale dinners leaves leftovers nights alone', () => {
  const s = sample();
  s.settings.leftNights = 1;
  const dinners = Object.keys(RC).filter((id) => RC[id].s === 'd').slice(0, 2);
  setDinners(s, dinners);
  assert.equal(s.locks['3d'], undefined);
  const r = plan(s);
  assert.ok(r.ok && r.sch[3].d === r.sch[2].d);
});

test('no leftovers when dinner is off', () => {
  const s = sample();
  s.settings.leftNights = 3;
  s.settings.lunchLeft = true;
  s.settings.meals.d = 0;
  assert.equal(isLeftover(3, 'd', s), false);
  assert.equal(isLeftover(3, 'l', s), false);
  assert.ok(plan(s).ok);
});
