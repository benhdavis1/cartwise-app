// Good price check and unit-price compare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IT } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { ratePrice, ratingText, recordPrice, typicalPrice, unitCompare } from '../src/lib/prices';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('a price is rated against the usual price per unit', () => {
  const s = sample();
  const ref = IT.eggs.p;
  assert.equal(ratePrice(s, 'eggs', ref)!.kind, 'normal');
  assert.equal(ratePrice(s, 'eggs', ref * 0.8)!.kind, 'low');
  assert.equal(ratePrice(s, 'eggs', ref * 1.3)!.kind, 'high');
  // An 18-count pack at 1.5x the 12-count price is the same per egg.
  assert.equal(ratePrice(s, 'eggs', ref * 1.5, 18)!.kind, 'normal');
  assert.match(ratingText(ratePrice(s, 'eggs', ref * 0.8)!), /^Good price: 20% below/);
  assert.equal(ratePrice(s, 'eggs', 0), null);
  assert.equal(ratePrice(s, 'nope', 1), null);
});

test('prices you type teach Cartwise the usual price', () => {
  const s = sample();
  for (let i = 0; i < 4; i++) recordPrice(s, 'eggs', 'Aldi', 3.5);
  const t = typicalPrice(s, 'eggs')!;
  assert.equal(t.n, 5);
  assert.equal(t.p, 3.5);
  assert.equal(ratePrice(s, 'eggs', 3.5)!.kind, 'normal');
  for (let i = 0; i < 20; i++) recordPrice(s, 'eggs', 'Aldi', 3.5);
  assert.equal(s.priceLog.eggs.length, 12);
});

test('which pack is cheaper per unit', () => {
  assert.deepEqual(unitCompare({ p: 4, size: 16 }, { p: 6, size: 32 })?.cheaper, 'b');
  assert.equal(unitCompare({ p: 4, size: 16 }, { p: 6, size: 32 })?.pct, 25);
  assert.equal(unitCompare({ p: 2, size: 10 }, { p: 4, size: 20 })?.cheaper, 'same');
  assert.equal(unitCompare({ p: 0, size: 10 }, { p: 4, size: 20 }), null);
});
