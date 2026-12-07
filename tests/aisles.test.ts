// Store layout: aisle order saved per store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState } from '../src/lib/defaults';
import { AISLES, aisleOrder, hasLayout, moveAisle, resetAisles } from '../src/lib/aisles';
import { fromBackup, toBackup } from '../src/lib/backup';

test('usual order until you change it', () => {
  const s = defaultState();
  assert.deepEqual(aisleOrder(s, 'a'), AISLES);
  assert.equal(hasLayout(s, 'a'), false);
});

test('moving an aisle changes only that store', () => {
  const s = defaultState();
  moveAisle(s, 'a', 'Bakery', -1);
  moveAisle(s, 'a', 'Bakery', -1);
  moveAisle(s, 'a', 'Bakery', -1);
  assert.deepEqual(aisleOrder(s, 'a'), ['Bakery', 'Produce', 'Meat and fish', 'Dairy and eggs', 'Pantry', 'Frozen']);
  assert.deepEqual(aisleOrder(s, 'b'), AISLES);
  moveAisle(s, 'a', 'Bakery', -1); // already first
  assert.equal(aisleOrder(s, 'a')[0], 'Bakery');
  moveAisle(s, 'a', 'Frozen', 1); // already last
  assert.equal(aisleOrder(s, 'a').at(-1), 'Frozen');
  resetAisles(s, 'a');
  assert.deepEqual(aisleOrder(s, 'a'), AISLES);
});

test('a saved order missing an aisle still lists every aisle', () => {
  const s = { ...defaultState(), aisles: { a: ['Frozen', 'Nonsense'] } };
  assert.deepEqual(aisleOrder(s, 'a'), ['Frozen', 'Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry']);
});

test('layouts survive a backup', () => {
  const s = defaultState();
  moveAisle(s, 'a', 'Frozen', -1);
  const r = fromBackup(toBackup(s));
  if (!r.ok) throw new Error(r.why);
  assert.deepEqual(aisleOrder(r.state, 'a'), aisleOrder(s, 'a'));
});

test('the texted list follows the store layout', async () => {
  const { SAMPLE_PLACE, SAMPLE_STORES } = await import('../src/data/sample');
  const { plan } = await import('../src/lib/planner');
  const { listText } = await import('../src/lib/shareList');
  const s = { ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true };
  const r = plan(s);
  if (!r.ok) throw new Error(r.msg);
  const sid = r.rt.order[0];
  const before = listText(s, r);
  for (let i = 0; i < 6; i++) moveAisle(s, sid, 'Frozen', -1);
  const after = listText(s, r);
  const heads = (t: string) => t.split('\n').filter((l) => AISLES.includes(l.trim()));
  assert.equal(heads(before)[0], 'Produce');
  assert.equal(heads(after)[0], 'Frozen');
});
