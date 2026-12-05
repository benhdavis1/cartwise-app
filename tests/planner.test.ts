// Planner and nationwide store parsing, with no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chainFor } from '../src/data/chains';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { parseOverpass, storesQuery } from '../src/lib/location';
import { plan, planCheckedOnly } from '../src/lib/planner';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('sample area: a plan within budget, fast enough for a phone', () => {
  const t0 = Date.now();
  const r = plan(sample());
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.ok(r.total > 20 && r.total <= 150, `total ${r.total}`);
  assert.ok(r.ids.length >= 1 && r.ids.length <= 2);
  assert.equal(r.sch.length, 7);
  assert.ok(Date.now() - t0 < 2000);
});

test('checked-only comparison uses only Jewel and Mariano\'s in the sample', () => {
  const r = planCheckedOnly(sample());
  assert.ok(r && r.ok);
  if (!r || !r.ok) return;
  for (const id of r.ids) assert.ok(['s-jewel', 's-mariano'].includes(id), id);
  assert.equal(r.estimateShare, 0);
});

test('diet, household and store limits are honoured', () => {
  const s = sample();
  s.settings.diet = { veg: 1 };
  s.settings.maxStores = 1;
  s.settings.kids = 2;
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.ids.length, 1);
  assert.ok(!r.lines.some((l) => ['chicken', 'beef', 'turkey', 'tuna'].includes(l.iid)));
});

test('your own shelf price replaces an estimate', () => {
  const s = sample();
  const r1 = plan(s);
  assert.ok(r1.ok);
  if (!r1.ok) return;
  const line = r1.lines.find((l) => l.pr.kind === 'estimate')!;
  s.userPrices[line.sid] = { [line.iid]: 0.01 };
  const r2 = plan(s);
  assert.ok(r2.ok);
  if (!r2.ok) return;
  const l2 = r2.lines.find((l) => l.iid === line.iid)!;
  assert.equal(l2.pr.kind, 'yours');
});

test('clear messages instead of a crash', () => {
  const s = sample();
  for (const st of s.stores) s.allowed[st.id] = false;
  const r = plan(s);
  assert.equal(r.ok, false);
});

test('stores found anywhere in the US map to the right chains', () => {
  const austin = { lat: 30.27, lng: -97.74 };
  const json = { elements: [
    { type: 'node', id: 1, lat: 30.27, lon: -97.74, tags: { shop: 'supermarket', name: 'H-E-B', brand: 'H-E-B' } },
    { type: 'node', id: 3, lat: 30.3, lon: -97.7, tags: { shop: 'supermarket', name: 'Randalls' } },
    { type: 'node', id: 6, lat: 30.26, lon: -97.73, tags: { shop: 'supermarket', name: 'Fiesta Mart' } },
    { type: 'node', id: 7, lat: 30.29, lon: -97.71, tags: { shop: 'supermarket' } },
    { type: 'way', id: 8, center: { lat: 30.28, lon: -97.75 }, tags: { shop: 'supermarket', name: 'Whole Foods Market' } },
  ] };
  const stores = parseOverpass(json, austin);
  assert.equal(stores.length, 4); // the unnamed one is skipped
  const by = Object.fromEntries(stores.map((s) => [s.name, s.chain]));
  assert.equal(by['H-E-B'], 'heb');
  assert.equal(by['Randalls'], 'randalls');
  assert.equal(by['Fiesta Mart'], 'other');
  assert.equal(stores[0].name, 'H-E-B'); // nearest first
  const r = plan({ ...defaultState(), onboarded: true, place: { label: 'Austin, TX', ...austin }, stores });
  assert.ok(r.ok);
  assert.match(storesQuery(30.27, -97.74, 6000), /shop"="supermarket/);
});

test('chain matching across regions', () => {
  const cases: [string, string][] = [
    ['Kroger', 'kroger'], ['Ralphs', 'ralphs'], ['King Soopers', 'kingsoopers'], ['Safeway', 'safeway'],
    ['ACME Markets', 'acme'], ['Publix Super Market', 'publix'], ['Wegmans', 'wegmans'], ['ALDI', 'aldi'],
    ['Walmart Supercenter', 'walmart'], ["Sam's Club", 'sams'], ['Jewel-Osco', 'jewel'], ["Mariano's", 'marianos'],
  ];
  for (const [name, key] of cases) assert.equal(chainFor(name).key, key, name);
});

test('split options: cheapest 1, 2 and 3 store sets, each saving at least a dollar more', () => {
  const s = sample();
  s.allowed = { 's-aldi': false };
  const r = plan(s);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.ok(r.splits.length >= 1);
  assert.equal(r.splits[0].k, 1);
  assert.equal(r.splits[0].save, 0);
  for (let i = 1; i < r.splits.length; i++) {
    assert.equal(r.splits[i].ids.length, r.splits[i].k);
    assert.ok(r.splits[i].cost <= r.splits[i - 1].cost - 1);
    const sum = Object.values(r.splits[i].byStore).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(sum - r.splits[i].cost) < 0.01);
  }
  // the cheapest single store really is the cheapest of the one-store totals
  assert.ok(Math.abs(r.splits[0].cost - r.oneStore[0].cost) < 0.01);
});
