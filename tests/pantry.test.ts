// The pantry: used first by the plan, leftovers carried over, use-it-up ideas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IT } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { packsLabel, planMeal, stepPantry, useItUp } from '../src/lib/pantry';
import { plan } from '../src/lib/planner';
import type { AppState } from '../src/lib/types';
import { closeWeek } from '../src/lib/weeks';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('pack labels go in half packs', () => {
  assert.equal(packsLabel('eggs', 12), '1 × 12 ct');
  assert.equal(packsLabel('eggs', 18), '1½ × 12 ct');
  assert.equal(packsLabel('eggs', 6), '½ × 12 ct');
  const s = sample();
  stepPantry(s, 'eggs', 1);
  stepPantry(s, 'eggs', 1);
  assert.equal(s.pantry.eggs, 12);
  stepPantry(s, 'eggs', -1);
  stepPantry(s, 'eggs', -1);
  assert.equal(s.pantry.eggs, undefined);
});

test('what is in the pantry is used first and costs less', () => {
  const s = sample();
  s.staples = { milk: 1, rice: 1 };
  const before = plan(s);
  assert.ok(before.ok);
  if (!before.ok) return;
  s.pantry = { rice: IT.rice.u * 3, milk: IT.milk.u * 0.5 };
  const after = plan(s);
  assert.ok(after.ok);
  if (!after.ok) return;
  assert.ok(after.total < before.total);
  const rice = after.lines.find((l) => l.iid === 'rice')!;
  assert.ok(rice.pantry && rice.have && rice.cost === 0, 'rice fully covered');
  const milk = after.lines.find((l) => l.iid === 'milk')!;
  assert.ok(!milk.have && (milk.fromPantry ?? 0) > 0, 'milk partly covered');
});

test('starting a new week uses up the pantry and keeps leftovers', () => {
  const s = sample();
  s.staples = { eggs: 1, rice: 1 };
  s.pantry = { rice: IT.rice.u * 3 };
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  for (const l of r.lines) if (!l.have) s.got[l.iid] = 1;
  const eggs = r.lines.find((l) => l.iid === 'eggs')!;
  const rice = r.lines.find((l) => l.iid === 'rice')!;
  closeWeek(s, r);
  // Rice: what the week used came out of the pantry.
  assert.ok(Math.abs((s.pantry.rice ?? 0) - (IT.rice.u * 3 - (rice.fromPantry ?? 0))) < 0.06);
  // Eggs: bought more than needed, so the rest is now at home.
  const extra = eggs.pk * eggs.pr.u - eggs.need;
  if (extra > 0.05) assert.ok(Math.abs((s.pantry.eggs ?? 0) - extra) < 0.06);
  // Produce leftovers aren't guessed.
  for (const iid in s.pantry) assert.ok(IT[iid].c !== 'Produce' || iid === 'never');
});

test('use-it-up ideas use the pantry and can be planned in one tap', () => {
  const s = sample();
  assert.deepEqual(useItUp(s), []);
  s.pantry = { rice: IT.rice.u * 2, eggs: 12 };
  const ideas = useItUp(s);
  assert.ok(ideas.length > 0);
  assert.ok(ideas[0].uses.some((iid) => iid in s.pantry));
  const day = planMeal(s, ideas[0].r.id);
  assert.equal(s.locks[`${day}${ideas[0].r.s}`], ideas[0].r.id);
  const r = plan(s);
  assert.ok(r.ok && r.sch[day][ideas[0].r.s] === ideas[0].r.id);
});

test('use-it-up puts meals you can make now first, and names what is missing', () => {
  const s = sample();
  s.settings.meals = { b: 1, l: 0, d: 0, s: 0 };
  const k = s.settings.adults + 0.6 * s.settings.kids;
  // Everything for scrambled eggs and toast (butter is optional), plus a little oats.
  s.pantry = { eggs: 2 * k + 1, bread: 2 * k + 1, oats: 0.5 };
  const ideas = useItUp(s);
  const eggs = ideas.find((x) => x.r.id === 'b_eggs');
  assert.ok(eggs, 'eggs and toast is an idea');
  assert.deepEqual(eggs!.missing, []);
  assert.equal(ideas[0].missing.length, 0, 'a meal you can make now comes first');
  const oats = ideas.find((x) => x.r.id === 'b_oats');
  if (oats) assert.ok(oats.missing.includes('oats') && oats.missing.includes('banana') && !oats.missing.includes('milk'));
});
