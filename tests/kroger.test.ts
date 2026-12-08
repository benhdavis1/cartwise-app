// Kroger live prices against a fake Kroger API (no real network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IT, ITEMS } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { forgetToken, isKrogerStore, parseSize, pickProduct, refreshStore, sizeRatio, TERMS, KrogerError } from '../src/lib/kroger';
import { plan, priceOf } from '../src/lib/planner';
import type { AppState, Store } from '../src/lib/types';

test('package sizes are read the way stores write them', () => {
  assert.deepEqual(parseSize('12 ct'), { q: 12, dim: 'ct' });
  assert.deepEqual(parseSize('1 gal'), { q: 128, dim: 'vol' });
  assert.deepEqual(parseSize('64 fl oz'), { q: 64, dim: 'vol' });
  assert.deepEqual(parseSize('1.25 lb'), { q: 20, dim: 'wt' });
  assert.deepEqual(parseSize('per lb (about 3)'), { q: 16, dim: 'wt' });
  assert.deepEqual(parseSize('2 x 6 oz'), { q: 12, dim: 'wt' });
  assert.deepEqual(parseSize('1/2 gal'), { q: 64, dim: 'vol' });
  assert.equal(parseSize('giant box'), null);
});

test('sizes compare only when they are the same kind and close', () => {
  assert.equal(sizeRatio(IT.eggs, '18 ct'), 1.5);
  assert.equal(sizeRatio(IT.milk, '1/2 gal'), 0.5); // a half gallon is half our gallon
  assert.equal(sizeRatio(IT.milk, '1 gal'), 1);
  assert.ok(Math.abs(sizeRatio(IT.tomato, '1 lb')! - 16 / 3) < 1e-9); // a pound of tomatoes is about 5
  assert.equal(sizeRatio(IT.eggs, '1 lb'), null); // eggs aren't sold by the pound
  assert.equal(sizeRatio(IT.bread, '20 oz'), 1); // a loaf is a loaf
  assert.equal(sizeRatio(IT.yogurt, '5.3 oz'), null); // a single cup is not a 32 oz tub
});

test('every basket item has a search term', () => {
  for (const it of ITEMS) assert.ok(TERMS[it.id], it.id);
});

test('a sale price is used, and units scale to the package found', () => {
  const lp = pickProduct(IT.eggs, [
    { productId: 'x1', description: 'Organic eggs', items: [{ size: '6 ct', price: { regular: 3.99, promo: 0 } }] },
    { productId: 'x2', description: 'Kroger Grade A Large Eggs', items: [{ size: '18 ct', price: { regular: 3.29, promo: 2.79 } }] },
  ]);
  assert.ok(lp);
  assert.equal(lp!.p, 2.79);
  assert.equal(lp!.reg, 3.29);
  assert.equal(lp!.u, 18);
  assert.match(lp!.lb, /Kroger Grade A Large Eggs, 18 ct/);
});

function fakeKroger(opts: { badKeys?: boolean } = {}) {
  const calls: string[] = [];
  const f = async (url: string, init?: RequestInit): Promise<Response> => {
    calls.push(url);
    const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });
    if (url.endsWith('/connect/oauth2/token')) {
      assert.equal(init?.method, 'POST');
      assert.match(String((init?.headers as Record<string, string>).Authorization), /^Basic /);
      return opts.badKeys ? json({ error: 'invalid_client' }, 401) : json({ access_token: 'tok', expires_in: 1800 });
    }
    if (url.includes('/locations?')) return json({ data: [{ locationId: '53100510', geolocation: { latitude: 41.9, longitude: -87.65 } }] });
    if (url.includes('/products?')) {
      assert.match(url, /filter\.locationId=53100510/);
      if (url.includes(encodeURIComponent(TERMS.eggs))) return json({ data: [{ productId: 'e', description: 'Kroger Large Eggs', items: [{ size: '12 ct', price: { regular: 2.49, promo: 1.99 } }] }] });
      if (url.includes(encodeURIComponent(TERMS.milk))) return json({ data: [{ productId: 'm', description: 'Kroger 2% Milk', items: [{ size: '1 gal', price: { regular: 3.19, promo: 0 } }] }] });
      return json({ data: [] });
    }
    return json({}, 404);
  };
  return { f, calls };
}

const store = (): Store => ({ id: 's-k', name: "Mariano's Test", lat: 41.9, lng: -87.65, chain: 'marianos' });

test('refresh reads a store location once and prices what it can match', async () => {
  forgetToken();
  const { f, calls } = fakeKroger();
  const steps: number[] = [];
  const r = await refreshStore(store(), { id: 'a', secret: 'b' }, (n) => steps.push(n), f as typeof fetch);
  assert.equal(r.loc, '53100510');
  assert.equal(r.matched, 2);
  assert.equal(r.prices.eggs.p, 1.99);
  assert.equal(calls.filter((c) => c.includes('/locations?')).length, 1);
  assert.equal(steps.length, ITEMS.length);
});

test('bad codes give a plain message', async () => {
  forgetToken();
  const { f } = fakeKroger({ badKeys: true });
  await assert.rejects(refreshStore(store(), { id: 'a', secret: 'nope' }, undefined, f as typeof fetch), (e: unknown) => e instanceof KrogerError && /turned down/.test(e.plain));
});

test('live prices beat estimates and show sales in the plan', () => {
  const st = { ...SAMPLE_STORES.find((s) => isKrogerStore(s))! };
  st.live = { eggs: { p: 0.99, reg: 2.49, u: 12, lb: 'Kroger Large Eggs, 12 ct', pid: 'e' } };
  st.liveAt = '2026-12-05T18:00:00Z';
  const s: AppState = { ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES.map((x) => (x.id === st.id ? st : x)), onboarded: true };
  const pr = priceOf(st, 'eggs', s);
  assert.equal(pr.kind, 'checked');
  assert.equal(pr.p, 0.99);
  assert.equal(pr.sale, 2.49);
  assert.match(pr.src, /Kroger price for this store/);
  assert.ok(plan(s).ok);
});

test('produce sold each in one place and by the pound in another still matches', () => {
  assert.ok(Math.abs(sizeRatio(IT.broccoli, '1 lb')! - 1.6) < 1e-9);
  assert.ok(sizeRatio(IT.tomato, '1 lb'));
  assert.ok(sizeRatio(IT.milk, '128 oz'));
  assert.equal(sizeRatio(IT.eggs, '1 lb'), null);
});

test('a miss tries other search words before giving up', async () => {
  forgetToken();
  const seen: string[] = [];
  const f = async (url: string): Promise<Response> => {
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (url.endsWith('/connect/oauth2/token')) return json({ access_token: 'tok', expires_in: 1800 });
    if (url.includes('/locations?')) return json({ data: [{ locationId: '1', geolocation: { latitude: 41.9, longitude: -87.65 } }] });
    seen.push(decodeURIComponent(url.match(/filter\.term=([^&]+)/)![1]));
    if (url.includes(encodeURIComponent('tomatoes on the vine'))) return json({ data: [{ productId: 't', description: 'Tomatoes on the Vine', items: [{ size: '1 lb', price: { regular: 2.99 } }] }] });
    return json({ data: [] });
  };
  const r = await refreshStore(store(), { id: 'a', secret: 'b' }, undefined, f as typeof fetch);
  assert.ok(r.prices.tomato);
  assert.ok(seen.indexOf('roma tomato') < seen.indexOf('tomatoes on the vine'));
  assert.ok(r.missing.includes('eggs'));
  assert.equal(r.missing.length, ITEMS.length - 1);
});
