// The Cartwise price server's logic, with an in-memory store and a fake Kroger (no network).
import assert from 'node:assert/strict';
import test from 'node:test';
import { IT, ITEMS } from '../src/data/catalog';
import { forgetToken, TERMS } from '../src/lib/kroger';
import { agree, change, handleKroger, handlePrices, handleReport, MemoryKV, sane, KROGER_A_DAY } from '../web/netlify/lib/core';

const jewel = { id: 'osm-node-1', chain: 'jewel', lat: 41.92, lng: -87.65 };
const jewel2 = { id: 'osm-node-2', chain: 'jewel', lat: 41.95, lng: -87.66 };
const pu = (iid: string, mult = 1) => (IT[iid].p / IT[iid].u) * mult;
const now = new Date('2026-12-08T18:00:00Z');

test('a price is shared only once two phones agree on it', async () => {
  const kv = new MemoryKV();
  await handleReport(kv, { store: jewel, phone: 'phoneaaaaaaaaaaa1', lines: [{ iid: 'eggs', pu: pu('eggs') }] }, 'ip1', now);
  let r: any = (await handlePrices(kv, { stores: [jewel] }, now)).body;
  assert.deepEqual(r.stores, {});
  // The same phone again still counts once.
  await handleReport(kv, { store: jewel, phone: 'phoneaaaaaaaaaaa1', lines: [{ iid: 'eggs', pu: pu('eggs', 1.1) }] }, 'ip1', now);
  r = (await handlePrices(kv, { stores: [jewel] }, now)).body;
  assert.deepEqual(r.stores, {});
  await handleReport(kv, { store: jewel, phone: 'phonebbbbbbbbbbb2', lines: [{ iid: 'eggs', pu: pu('eggs', 1.2) }] }, 'ip2', now);
  r = (await handlePrices(kv, { stores: [jewel] }, now)).body;
  assert.equal(r.stores[jewel.id].eggs.scope, 'store');
  assert.equal(r.stores[jewel.id].eggs.n, 2);
  assert.ok(Math.abs(r.stores[jewel.id].eggs.pu - pu('eggs', 1.15)) < 1e-3);
  // Another Jewel nearby gets the area price for the chain.
  r = (await handlePrices(kv, { stores: [jewel2] }, now)).body;
  assert.equal(r.stores[jewel2.id].eggs.scope, 'area');
});

test('wild prices are dropped, and outliers do not move the shared price', async () => {
  assert.ok(sane('milk', pu('milk')));
  assert.ok(!sane('milk', pu('milk', 10)));
  assert.ok(!sane('milk', pu('milk', 0.1)));
  assert.ok(!sane('nope', 1));
  const list = [1, 1.05, 1.6].map((m, i) => ({ pu: pu('milk', m), at: now.toISOString(), d: 'd' + i }));
  const g = agree(list, now)!;
  assert.equal(g.n, 2);
  assert.ok(g.pu < pu('milk', 1.06));
  // Old reports stop counting.
  const old = list.map((x) => ({ ...x, at: '2026-01-01T00:00:00Z' }));
  assert.equal(agree(old, now), null);
});

test('bad requests and daily caps', async () => {
  const kv = new MemoryKV();
  assert.equal((await handleReport(kv, { store: { ...jewel, lat: 51.5, lng: 0 }, phone: 'phoneaaaaaaaaaaa1', lines: [] }, 'ip', now)).status, 400);
  assert.equal((await handleReport(kv, { store: jewel, phone: 'x', lines: [] }, 'ip', now)).status, 400);
  const lines = ITEMS.map((it) => ({ iid: it.id, pu: it.p / it.u }));
  let last = 0;
  for (let i = 0; i < 20; i++) last = (await handleReport(kv, { store: { ...jewel, id: `osm-node-${10 + i}` }, phone: `phone${String(i).padStart(12, '0')}`, lines }, 'same-ip', now)).status;
  assert.equal(last, 429);
});

test('writes retry when another request changed the record', async () => {
  const kv = new MemoryKV();
  await kv.set('k', { n: 1 });
  let first = true;
  const out = await change<{ n: number }>(kv, 'k', () => ({ n: 0 }), (v) => {
    if (first) { first = false; void kv.set('k', { n: 5 }); }
    return { n: v.n + 1 };
  });
  assert.equal(out!.n, 6);
});

function fakeKroger() {
  const calls: string[] = [];
  const f = async (url: string): Promise<Response> => {
    calls.push(url);
    const json = (b: unknown) => new Response(JSON.stringify(b), { status: 200, headers: { 'Content-Type': 'application/json' } });
    if (url.endsWith('/connect/oauth2/token')) return json({ access_token: 'tok', expires_in: 1800 });
    if (url.includes('/locations?')) return json({ data: [{ locationId: '531', geolocation: { latitude: 41.92, longitude: -87.65 } }] });
    if (url.includes(encodeURIComponent(TERMS.eggs))) return json({ data: [{ productId: 'e', description: 'Eggs', items: [{ size: '12 ct', price: { regular: 2.49 } }] }] });
    return json({ data: [] });
  };
  return { f: f as typeof fetch, calls };
}

test('Kroger prices come from the server, read once a day per store', async () => {
  forgetToken();
  const kv = new MemoryKV();
  const mar = { id: 'osm-way-9', chain: 'marianos', lat: 41.92, lng: -87.65 };
  assert.equal((await handleKroger(kv, { store: mar }, {}, 'ip', now)).status, 503);
  assert.equal((await handleKroger(kv, { store: jewel }, { id: 'a', secret: 'b' }, 'ip', now)).status, 400);
  const k = fakeKroger();
  const a: any = (await handleKroger(kv, { store: mar }, { id: 'a', secret: 'b' }, 'ip', now, k.f, 60000)).body;
  assert.equal(a.loc, '531');
  assert.equal(a.prices.eggs.p, 2.49);
  assert.ok(a.missing.includes('milk'));
  const n = k.calls.length;
  const b: any = (await handleKroger(kv, { store: mar }, { id: 'a', secret: 'b' }, 'ip2', now, k.f)).body;
  assert.equal(b.prices.eggs.p, 2.49);
  assert.equal(k.calls.length, n, 'second ask the same day uses the saved answer');
  assert.ok(KROGER_A_DAY * 60 <= 10000);
});
