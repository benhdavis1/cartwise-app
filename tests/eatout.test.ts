// Eating out: a meal marked out isn't cooked or bought, and other features leave it alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { planMeal } from '../src/lib/pantry';
import { EAT_OUT, plan } from '../src/lib/planner';
import { setDinners } from '../src/lib/saleMeals';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('a dinner out is empty on the plan, counts one meal fewer, and the list costs no more', () => {
  const s = sample();
  const a = plan(s);
  s.locks['2d'] = EAT_OUT;
  const b = plan(s);
  if (!a.ok || !b.ok) throw new Error('no plan');
  assert.equal(b.sch[2].d, null);
  assert.equal(b.meals, a.meals - 1);
  assert.ok(b.total <= a.total + 0.01, `${b.total} vs ${a.total}`);
});

test('every meal out makes an empty list, not an error', () => {
  const s = sample();
  for (let d = 0; d < s.settings.days; d++) for (const k of ['b', 'l', 'd', 's']) s.locks[`${d}${k}`] = EAT_OUT;
  const r = plan(s);
  if (!r.ok) throw new Error(r.msg);
  assert.equal(r.meals, 0);
  assert.equal(r.perServing, 0);
});

test('a leftovers night after a dinner out gets its own dinner', () => {
  const s = sample();
  s.settings.leftNights = 1; // day 4 (index 3) is leftovers of day 3
  s.locks['2d'] = EAT_OUT;
  const r = plan(s);
  if (!r.ok) throw new Error(r.msg);
  assert.ok(r.sch[3].d, 'day 4 still has a dinner');
});

test('meals from sales and "plan it" keep nights out', () => {
  const s = sample();
  s.locks['1d'] = EAT_OUT;
  const dinners = RECIPES.filter((x) => x.s === 'd').slice(0, 2).map((x) => x.id);
  setDinners(s, dinners);
  assert.equal(s.locks['1d'], EAT_OUT);
  assert.equal(s.locks['0d'], dinners[0]);
  assert.equal(s.locks['2d'], dinners[1]);
  const day = planMeal(s, dinners[0]);
  assert.notEqual(day, 1);
});
