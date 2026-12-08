// The app's side of shared prices, against a fake server.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IT } from '../src/data/catalog';
import { defaultState } from '../src/lib/defaults';
import { fetchShared, krogerFromServer, newPhoneId, NotSetUp, sendPrices, toSend } from '../src/lib/shared';
import type { AppState, Store } from '../src/lib/types';
import { handleKroger, handlePrices, handleReport, MemoryKV } from '../web/netlify/lib/core';

const jewel: Store = { id: 'osm-node-7', name: 'Jewel-Osco', chain: 'jewel', lat: 41.93, lng: -87.66 };
const sample: Store = { id: 's-jewel', name: 'Jewel-Osco', chain: 'jewel', lat: 41.93, lng: -87.66 };
const mar: Store = { id: 'osm-way-8', name: "Mariano's", chain: 'marianos', lat: 41.94, lng: -87.65 };
const st = (more: Partial<AppState> = {}): AppState => ({ ...defaultState(), stores: [jewel, sample, mar], onboarded: true, ...more });

// A fake fetch that runs the real server logic in memory.
function server(kv = new MemoryKV(), env = {}) {
  const f = async (url: string, init?: RequestInit) => {
    const body = JSON.parse(String(init?.body ?? '{}'));
    const ip = 'ip-' + (body.phone ?? 'x');
    const r = url.endsWith('/report') ? await handleReport(kv, body, ip) : url.endsWith('/prices') ? await handlePrices(kv, body) : await handleKroger(kv, body, env, ip);
    return new Response(JSON.stringify(r.body), { status: r.status });
  };
  return f as typeof fetch;
}

test('typed and scanned prices are sent once, per unit, for real stores only', async () => {
  const s = st({ userPrices: { [jewel.id]: { eggs: 2.4 }, [sample.id]: { eggs: 9 } } });
  const out = toSend(s, {});
  assert.equal(out.length, 1);
  assert.equal(out[0].lines[0].pu, 0.2);
  const f = server();
  const sent = await sendPrices(s, newPhoneId(), {}, f);
  assert.equal(sent[`${jewel.id}|eggs`], 0.2);
  assert.equal(toSend(s, sent).length, 0);
});

test('two phones agreeing makes a shared price the app can use', async () => {
  const kv = new MemoryKV(), f = server(kv);
  await sendPrices(st({ userPrices: { [jewel.id]: { eggs: 2.4 } } }), newPhoneId(), {}, f);
  assert.deepEqual(await fetchShared(st(), f), {});
  await sendPrices(st({ userPrices: { [jewel.id]: { eggs: 2.6 } } }), newPhoneId(), {}, f);
  const sh = await fetchShared(st(), f);
  assert.ok(Math.abs(sh![jewel.id].eggs.pu - 2.5 / IT.eggs.u) < 1e-3);
});

test('Kroger through the server says when it is not set up yet', async () => {
  await assert.rejects(krogerFromServer(mar, server()), (e: unknown) => e instanceof NotSetUp);
  await assert.rejects(krogerFromServer(jewel, server()), (e: unknown) => e instanceof NotSetUp);
  // No server there at all (a 404 page): the phone's own codes take over.
  const gone = (async () => new Response('not found', { status: 404 })) as typeof fetch;
  await assert.rejects(krogerFromServer(mar, gone), (e: unknown) => e instanceof NotSetUp && e.why === 'unreachable');
  const off = (async () => { throw new TypeError('offline'); }) as typeof fetch;
  await assert.rejects(krogerFromServer(mar, off), (e: unknown) => e instanceof NotSetUp && e.why === 'unreachable');
});

test('a phone id is 24 letters and digits', () => {
  assert.match(newPhoneId(), /^[a-z0-9]{24}$/);
});
