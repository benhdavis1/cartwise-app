// The smarter planner: real prices beat estimates, your own stores come first, and shared
// prices from other shoppers count as real.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IT, ITEMS } from '../src/data/catalog';
import { SAMPLE_PLACE } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { EXTRA_STORE, myStores, plan, priceOf } from '../src/lib/planner';
import type { AppState, Store } from '../src/lib/types';

const at = (dx: number) => ({ lat: SAMPLE_PLACE.lat + dx, lng: SAMPLE_PLACE.lng });
const checkedAt = (x: number): Store['checked'] => Object.fromEntries(ITEMS.map((it) => [it.id, { p: Math.round(it.p * x * 100) / 100, u: it.u, lb: it.n }]));
const real: Store = { id: 'osm-node-1', name: 'Jewel-Osco', chain: 'jewel', ...at(0.005), checked: checkedAt(1) };
const near: Store = { id: 'osm-node-2', name: 'Pete\'s Fresh Market', chain: 'petes', ...at(0.006) }; // estimate, 0.94 of reference
const state = (stores: Store[], more: Partial<AppState> = {}): AppState => {
  const s: AppState = { ...defaultState(), place: SAMPLE_PLACE, stores, onboarded: true, ...more };
  s.settings = { ...s.settings, maxStores: 2, objective: 'cheapest', budget: 400 };
  return s;
};

test('an estimate a little cheaper than a real price does not win', () => {
  const r = plan(state([real, near]));
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.ids, [real.id]);
  assert.equal(r.estimateShare, 0);
  // A real price at the cheaper store does win.
  const r2 = plan(state([real, { ...near, checked: checkedAt(0.94) }]));
  assert.ok(r2.ok && r2.ids.includes(near.id));
});

test('your own stores come first: another store joins only when it saves real money', () => {
  const other = (x: number): Store => ({ ...near, checked: checkedAt(x) });
  // 3% cheaper: worth a stop for someone with no usual stores, not for someone with one.
  let r = plan(state([real, other(0.97)]));
  assert.ok(r.ok && r.ids.includes(near.id));
  r = plan(state([real, other(0.97)], { mine: { [real.id]: 1 } }));
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.deepEqual(r.ids, [real.id]);
  assert.equal(r.extra, undefined);
  // 25% cheaper: it joins, and the plan says what it saves over your store alone.
  r = plan(state([real, other(0.75)], { mine: { [real.id]: 1 } }));
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.ok(r.ids.includes(near.id));
  assert.ok(r.extra && r.extra.save > EXTRA_STORE, JSON.stringify(r.extra));
});

test('your stores are guessed from receipts and trips when you have not picked any', () => {
  const s = state([real, near], { userPrices: { [real.id]: { eggs: 1.5 } } });
  assert.deepEqual([...myStores(s).ids], [real.id]);
  assert.ok(myStores(s).guessed);
  const t = state([real, near], { trips: [{ id: 't', at: new Date().toISOString(), store: "Pete's Fresh Market", amount: 40 }] });
  assert.deepEqual([...myStores(t).ids], [near.id]);
  const m = state([real, near], { mine: { [near.id]: 1 }, userPrices: { [real.id]: { eggs: 1.5 } } });
  assert.deepEqual([...myStores(m).ids], [near.id]);
  assert.ok(!myStores(m).guessed);
});

test('shared prices count as real: this store first, then the chain nearby', () => {
  const tj: Store = { id: 'osm-node-3', name: "Trader Joe's", chain: 'tj', ...at(0.004) };
  const egg = (IT.eggs.p / IT.eggs.u) * 0.8;
  let s = state([tj], { shared: { [tj.id]: { eggs: { pu: egg, n: 3, at: '2026-12-07T12:00:00Z', scope: 'area' } } } });
  let pr = priceOf(tj, 'eggs', s);
  assert.equal(pr.kind, 'checked');
  assert.equal(pr.p, Math.round(egg * IT.eggs.u * 100) / 100);
  assert.match(pr.src, /Trader Joe's stores nearby by 3 Cartwise shoppers/);
  s = state([tj], { shared: { [tj.id]: { eggs: { pu: egg, n: 2, at: '2026-12-07T12:00:00Z', scope: 'store' } } } });
  assert.match(priceOf(tj, 'eggs', s).src, /at this store by 2/);
  // What you typed yourself still comes first.
  s.userPrices = { [tj.id]: { eggs: 2.5 } };
  assert.equal(priceOf(tj, 'eggs', s).kind, 'yours');
});
