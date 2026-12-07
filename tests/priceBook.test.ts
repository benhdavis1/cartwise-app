// Price book: typed prices per item, with last, low, high and the cheaper store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../src/lib/defaults';
import { recordPrice } from '../src/lib/prices';
import { priceBook, removePrice } from '../src/lib/priceBook';

const day = (n: number) => new Date(Date.UTC(2026, 11, n, 15));

test('empty when nothing was typed', () => {
  assert.deepEqual(priceBook(defaultState()), []);
});

test('last, low, high and cheaper store', () => {
  const s = defaultState();
  recordPrice(s, 'eggs', 'Jewel-Osco', 2.49, day(1));
  recordPrice(s, 'eggs', "Mariano's", 1.69, day(3));
  recordPrice(s, 'eggs', 'Jewel-Osco', 2.29, day(5));
  recordPrice(s, 'milk', 'Aldi', 2.19, day(4));
  const rows = priceBook(s);
  assert.deepEqual(rows.map((r) => r.iid), ['milk', 'eggs']); // sorted by name: "2% milk" before "Large eggs"
  const eggs = rows.find((r) => r.iid === 'eggs')!;
  assert.equal(eggs.last.p, 2.29);
  assert.equal(eggs.low.p, 1.69);
  assert.equal(eggs.low.store, "Mariano's");
  assert.equal(eggs.high.p, 2.49);
  assert.equal(eggs.n, 3);
  assert.equal(eggs.best?.store, "Mariano's");
  assert.equal(rows.find((r) => r.iid === 'milk')!.best, null); // one store only
});

test('search by name', () => {
  const s = defaultState();
  recordPrice(s, 'eggs', 'Aldi', 1.5, day(1));
  recordPrice(s, 'milk', 'Aldi', 2.5, day(1));
  assert.deepEqual(priceBook(s, 'EGG').map((r) => r.iid), ['eggs']);
});

test('remove a typed price, and the item goes when none are left', () => {
  const s = defaultState();
  recordPrice(s, 'eggs', 'Aldi', 1.5, day(1));
  recordPrice(s, 'eggs', 'Aldi', 15, day(2)); // typo
  const typo = s.priceLog.eggs.find((x) => x.p === 15)!;
  removePrice(s, 'eggs', typo.at, typo.p);
  assert.equal(priceBook(s)[0].high.p, 1.5);
  const last = s.priceLog.eggs[0];
  removePrice(s, 'eggs', last.at, last.p);
  assert.equal(s.priceLog.eggs, undefined);
  assert.deepEqual(priceBook(s), []);
});
