// Meals from sales: ranking dinners by sale savings, and putting picked dinners on the list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RC } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { isKrogerStore } from '../src/lib/kroger';
import { plan } from '../src/lib/planner';
import { anySales, dinnerIdeas, setDinners } from '../src/lib/saleMeals';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('with no sale prices, dinners are ranked cheapest first and no sale is claimed', () => {
  const ideas = dinnerIdeas(sample());
  assert.ok(ideas.length >= 8);
  assert.ok(!anySales(ideas));
  for (const i of ideas) assert.equal(RC[i.id].s, 'd');
  for (let k = 1; k < ideas.length; k++) assert.ok(ideas[k].perServing >= ideas[k - 1].perServing - 1e-9);
});

test('dinners built on sale items come first and say what is on sale', () => {
  const s = sample();
  const k = s.stores.find(isKrogerStore)!;
  // chicken breast on sale at the Kroger-family store: 1.25 lb for $2.50, usually $5.00
  k.live = { chicken: { p: 2.5, reg: 5.0, u: 1.25, lb: 'Chicken breast', pid: 'c' } };
  const ideas = dinnerIdeas(s, [k.id]);
  assert.ok(anySales(ideas));
  const top = ideas[0];
  assert.ok(top.save > 0);
  assert.ok(RC[top.id].i.some(([iid]) => iid === 'chicken'));
  assert.deepEqual(top.onSale.map((o) => o.iid), ['chicken']);
  // dinners without chicken claim no savings
  for (const i of ideas) if (!RC[i.id].i.some(([iid]) => iid === 'chicken')) assert.equal(i.save, 0);
});

test('diet rules still apply: no meat dinners for a vegetarian household', () => {
  const s = sample();
  s.settings.diet = { veg: 1 };
  for (const i of dinnerIdeas(s)) assert.ok(!RC[i.id].i.some(([iid, , opt]) => !opt && ['beef', 'chicken', 'thighs', 'salmon', 'turkey', 'tuna'].includes(iid)), i.id);
});

test('picked dinners go on every night in turn and their ingredients land on the list', () => {
  const s = sample();
  setDinners(s, ['d_faj', 'd_mar']);
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  for (let day = 0; day < s.settings.days; day++) assert.equal(r.sch[day].d, day % 2 ? 'd_mar' : 'd_faj');
  const items = new Set(r.lines.map((l) => l.iid));
  for (const iid of ['chicken', 'tortillas', 'pepper', 'spaghetti', 'marinara', 'broccoli']) assert.ok(items.has(iid), iid);
  // other meals and their picks are left alone
  s.locks['0b'] = 'b_eggs';
  setDinners(s, ['d_taco']);
  assert.equal(s.locks['0b'], 'b_eggs');
  assert.equal(s.locks['3d'], 'd_taco');
});

test('more people means more of each ingredient', () => {
  const a = sample(), b = sample();
  b.settings.adults = 4;
  setDinners(a, ['d_faj']); setDinners(b, ['d_faj']);
  const ra = plan(a), rb = plan(b);
  assert.ok(ra.ok && rb.ok);
  if (!ra.ok || !rb.ok) return;
  const need = (r: typeof ra, iid: string) => r.ok ? r.lines.filter((l) => l.iid === iid).reduce((x, l) => x + l.need, 0) : 0;
  assert.ok(need(rb, 'chicken') > need(ra, 'chicken') * 1.5);
});
