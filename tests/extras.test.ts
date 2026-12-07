// Your own items: adding, guessing the aisle, totals, and what carries into next week.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { addExtra, editExtra, extrasCost, guessCategory, removeExtra, rollExtras, toggleExtraGot } from '../src/lib/extras';
import { plan } from '../src/lib/planner';
import type { AppState } from '../src/lib/types';
import { closeWeek, startNewWeek } from '../src/lib/weeks';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('aisle guesses use whole words', () => {
  assert.equal(guessCategory('Paper towels'), 'Household');
  assert.equal(guessCategory('Dish soap'), 'Household');
  assert.equal(guessCategory('Ribeye steak'), 'Meat and fish');
  assert.equal(guessCategory('Brown rice'), 'Other');
  assert.equal(guessCategory('Ice cream'), 'Frozen');
  assert.equal(guessCategory('Orange juice'), 'Drinks');
  assert.equal(guessCategory('Strawberries'), 'Produce');
  assert.equal(guessCategory('Hot dog buns'), 'Bakery');
  assert.equal(guessCategory('Lemonade'), 'Drinks');
  assert.equal(guessCategory('Birthday candles'), 'Other');
});

test('adding refuses empty names and silly prices, and merges repeats', () => {
  const s = sample();
  assert.equal(addExtra(s, '   '), null);
  assert.equal(addExtra(s, 'Coffee', { p: -2 }), null);
  assert.equal(addExtra(s, 'Coffee', { p: 9999 }), null);
  const a = addExtra(s, '  Coffee  beans ', { p: 8.994 })!;
  assert.equal(a.n, 'Coffee beans');
  assert.equal(a.p, 8.99);
  assert.equal(a.c, 'Drinks');
  addExtra(s, 'coffee BEANS', { qty: 2 });
  assert.equal(s.extras.length, 1);
  assert.equal(s.extras[0].qty, 3);
});

test('totals count only priced items, times how many', () => {
  const s = sample();
  addExtra(s, 'Paper towels', { p: 6.5, qty: 2 });
  addExtra(s, 'Candles');
  const c = extrasCost(s);
  assert.equal(c.total, 13);
  assert.equal(c.priced, 1);
  assert.equal(c.unpriced, 1);
});

test('editing changes count, price, aisle and every week; remove takes it off', () => {
  const s = sample();
  const x = addExtra(s, 'Candles')!;
  editExtra(s, x.id, { qty: 0 });
  assert.equal(s.extras[0].qty, 1);
  editExtra(s, x.id, { p: 3, c: 'Household', every: 1 });
  assert.equal(s.extras[0].p, 3);
  assert.equal(s.extras[0].c, 'Household');
  assert.equal(s.extras[0].every, 1);
  editExtra(s, x.id, { p: undefined, c: 'Nowhere' });
  assert.equal(s.extras[0].p, undefined);
  assert.equal(s.extras[0].c, 'Household');
  removeExtra(s, x.id);
  assert.equal(s.extras.length, 0);
});

test('a new week keeps every-week items unticked and drops one-offs', () => {
  const s = sample();
  const a = addExtra(s, 'Paper towels', { every: true })!;
  const b = addExtra(s, 'Birthday candles')!;
  toggleExtraGot(s, a.id);
  toggleExtraGot(s, b.id);
  rollExtras(s);
  assert.deepEqual(s.extras.map((x) => x.n), ['Paper towels']);
  assert.equal(s.extras[0].got, undefined);
});

test('closing the week and the one-tap new week both roll your items', () => {
  const s = sample();
  addExtra(s, 'Paper towels', { every: true });
  addExtra(s, 'Candles');
  const r = plan(s);
  assert.ok(r.ok);
  closeWeek(s, r);
  assert.equal(s.extras.length, 1);
  addExtra(s, 'Balloons');
  startNewWeek(s, null, 'fresh');
  assert.deepEqual(s.extras.map((x) => x.n), ['Paper towels']);
});

test('old saved phones without extras still work', () => {
  const s = sample();
  delete (s as Partial<AppState>).extras;
  assert.equal(extrasCost(s).total, 0);
  rollExtras(s);
  assert.deepEqual(s.extras, []);
});
