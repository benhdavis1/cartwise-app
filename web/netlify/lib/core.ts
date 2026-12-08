// The Cartwise price server's logic, kept apart from Netlify so tests can run it with an
// in-memory store. Three jobs:
//   report: a phone sends prices it saw (from a receipt or a typed shelf price) for one store.
//   prices: a phone asks for the shared prices at its stores.
//   kroger: a phone asks for today's Kroger prices at a Kroger-family store; the Kroger codes
//           live only here, on the server, and each store is read at most once a day.
//
// Abuse protection is kept simple: a price only counts once at least 2 different phones agree
// on it (within 40% of the middle price), prices far from normal for that item are dropped on
// arrival, each phone keeps one report per item per store, and there are daily caps per
// connection. Phones are known only by a random id, stored hashed.
import { IT } from '../../../src/data/catalog';
import { chainByKey } from '../../../src/data/chains';
import { isKrogerStore, KrogerError, refreshStore, type RefreshResult } from '../../../src/lib/kroger';
import type { LivePrice, Store } from '../../../src/lib/types';

// ---------- storage ----------
// etag: undefined writes always; null writes only if the key is new; a string only if unchanged.
export interface KV {
  get(key: string): Promise<{ data: any; etag?: string } | null>;
  set(key: string, data: unknown, etag?: string | null): Promise<boolean>;
}

export class MemoryKV implements KV {
  m = new Map<string, { data: string; etag: string }>();
  n = 0;
  async get(key: string) {
    const v = this.m.get(key);
    return v ? { data: JSON.parse(v.data), etag: v.etag } : null;
  }
  async set(key: string, data: unknown, etag?: string | null) {
    const cur = this.m.get(key);
    if (etag === null && cur) return false;
    if (typeof etag === 'string' && cur?.etag !== etag) return false;
    this.m.set(key, { data: JSON.stringify(data), etag: String(++this.n) });
    return true;
  }
}

// Read, change and write back, retrying if another request changed it in between.
export async function change<T>(kv: KV, key: string, empty: () => T, fn: (v: T) => T | null): Promise<T | null> {
  for (let i = 0; i < 5; i++) {
    const got = await kv.get(key);
    const next = fn(got ? (got.data as T) : empty());
    if (next == null) return null;
    if (await kv.set(key, next, got ? got.etag ?? undefined : null)) return next;
  }
  throw new Error('busy');
}

// ---------- shapes ----------
export type Res = { status: number; body: unknown };
const ok = (body: unknown): Res => ({ status: 200, body });
const bad = (status: number, error: string): Res => ({ status, body: { error } });

export type StoreRef = { id: string; chain: string; lat: number; lng: number };
export type Report = { pu: number; at: string; d: string }; // price per unit, when, hashed phone id
export type Bucket = { r: Record<string, Report[]> };
export type Shared = { pu: number; n: number; at: string; scope: 'store' | 'area' };

export const MIN_PHONES = 2;
export const KEEP_STORE = 8;
export const KEEP_AREA = 16;
export const MAX_AGE_DAYS = 90;
export const PHONE_LINES_A_DAY = 300;
export const CONN_LINES_A_DAY = 600;
export const CONN_KROGER_A_DAY = 30; // stores read fresh from Kroger, per connection
export const KROGER_A_DAY = 150; // in all: about 60 searches each keeps under Kroger's 10,000 a day

export async function hash(s: string) {
  const buf = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode('cartwise:' + s));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('').slice(0, 20);
}
const day = (now: Date) => now.toISOString().slice(0, 10);
// About 35 by 25 miles in the Midwest: prices at one chain are usually the same across it.
export const cell = (lat: number, lng: number) => `${Math.floor(lat * 2) / 2}_${Math.floor(lng * 2) / 2}`;
export const storeKey = (id: string) => `s/${id}`;
export const areaKey = (chain: string, lat: number, lng: number) => `a/${chain}/${cell(lat, lng)}`;

const ID = /^[a-z0-9-]{3,64}$/i;
export function storeRef(x: any): StoreRef | null {
  if (!x || typeof x !== 'object') return null;
  const lat = +x.lat, lng = +x.lng;
  if (typeof x.id !== 'string' || !ID.test(x.id)) return null;
  if (typeof x.chain !== 'string' || !/^[a-z0-9]{1,24}$/.test(x.chain)) return null;
  if (!(lat >= 18 && lat <= 72 && lng >= -180 && lng <= -60)) return null; // the US
  return { id: x.id, chain: x.chain, lat, lng };
}

// A price far from normal for its item is a typo or a different product: dropped on arrival.
// pu is the price for one of the item's units (an egg, a cup of milk), as the app counts them.
export function sane(iid: string, pu: number) {
  const it = IT[iid];
  if (!it || !Number.isFinite(pu) || pu <= 0) return false;
  const ref = it.p / it.u;
  return pu >= ref * 0.2 && pu <= ref * 6;
}

// ---------- report ----------
export function addReports(b: Bucket, lines: { iid: string; pu: number }[], d: string, at: string, keep: number): Bucket {
  for (const l of lines) {
    const list = (b.r[l.iid] ?? []).filter((x) => x.d !== d);
    list.unshift({ pu: Math.round(l.pu * 10000) / 10000, at, d });
    b.r[l.iid] = list.slice(0, keep);
  }
  return b;
}

async function underCap(kv: KV, key: string, add: number, cap: number): Promise<boolean> {
  let okay = true;
  await change<{ n: number }>(kv, key, () => ({ n: 0 }), (v) => {
    if (v.n + add > cap) { okay = false; return null; }
    return { n: v.n + add };
  });
  return okay;
}

export async function handleReport(kv: KV, body: any, conn: string, now = new Date()): Promise<Res> {
  const st = storeRef(body?.store);
  const phone = typeof body?.phone === 'string' && /^[a-z0-9]{12,64}$/i.test(body.phone) ? body.phone : null;
  if (!st || !phone || !Array.isArray(body?.lines)) return bad(400, 'bad request');
  const seen = new Set<string>();
  const lines: { iid: string; pu: number }[] = [];
  for (const l of body.lines.slice(0, 80)) {
    const iid = String(l?.iid ?? ''), pu = +l?.pu;
    if (seen.has(iid) || !sane(iid, pu)) continue;
    seen.add(iid);
    lines.push({ iid, pu });
  }
  if (!lines.length) return ok({ saved: 0 });
  const d = await hash(phone), t = day(now), c = await hash(conn);
  if (!(await underCap(kv, `cap/${t}/c/${c}`, lines.length, CONN_LINES_A_DAY))) return bad(429, 'too many today');
  if (!(await underCap(kv, `cap/${t}/p/${d}`, lines.length, PHONE_LINES_A_DAY))) return bad(429, 'too many today');
  const at = now.toISOString();
  await change<Bucket & StoreRef>(kv, storeKey(st.id), () => ({ ...st, r: {} }), (b) => ({ ...addReports(b, lines, d, at, KEEP_STORE), ...st }));
  await change<Bucket>(kv, areaKey(st.chain, st.lat, st.lng), () => ({ r: {} }), (b) => addReports(b, lines, d, at, KEEP_AREA));
  return ok({ saved: lines.length });
}

// ---------- prices ----------
const median = (xs: number[]) => {
  const a = [...xs].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

// The shared price for one item, or null until enough phones agree.
export function agree(list: Report[] | undefined, now = new Date()): { pu: number; n: number; at: string } | null {
  const fresh = (list ?? []).filter((x) => now.getTime() - Date.parse(x.at) <= MAX_AGE_DAYS * 864e5);
  if (new Set(fresh.map((x) => x.d)).size < MIN_PHONES) return null;
  const mid = median(fresh.map((x) => x.pu));
  const near = fresh.filter((x) => Math.abs(x.pu / mid - 1) <= 0.4);
  if (new Set(near.map((x) => x.d)).size < MIN_PHONES) return null;
  return { pu: Math.round(median(near.map((x) => x.pu)) * 10000) / 10000, n: near.length, at: near.map((x) => x.at).sort().pop()! };
}

export async function handlePrices(kv: KV, body: any, now = new Date()): Promise<Res> {
  if (!Array.isArray(body?.stores)) return bad(400, 'bad request');
  const refs = body.stores.slice(0, 20).map(storeRef).filter(Boolean) as StoreRef[];
  const out: Record<string, Record<string, Shared>> = {};
  await Promise.all(
    refs.map(async (st) => {
      const [s, a] = await Promise.all([kv.get(storeKey(st.id)), kv.get(areaKey(st.chain, st.lat, st.lng))]);
      const row: Record<string, Shared> = {};
      for (const [scope, b] of [['area', a], ['store', s]] as const)
        for (const iid in (b?.data as Bucket | undefined)?.r ?? {}) {
          const g = agree((b!.data as Bucket).r[iid], now);
          if (g) row[iid] = { ...g, scope };
        }
      if (Object.keys(row).length) out[st.id] = row;
    }),
  );
  return ok({ stores: out });
}

// ---------- kroger ----------
export type KrogerEnv = { id?: string; secret?: string };
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;
export type KrogerAnswer = { loc: string | null; prices: Record<string, LivePrice>; matched: number; tried: number; missing: string[]; at: string };

export async function handleKroger(kv: KV, body: any, env: KrogerEnv, conn: string, now = new Date(), f: Fetch = fetch, budgetMs = 8000): Promise<Res> {
  if (!env.id || !env.secret) return bad(503, 'not set up');
  const st = storeRef(body?.store);
  if (!st) return bad(400, 'bad request');
  if (!isKrogerStore({ chain: st.chain } as Store) || chainByKey(st.chain).key !== st.chain) return bad(400, 'not a Kroger store');
  const t = day(now);
  // Which Kroger store is at this map point, remembered for good once found.
  let known = (await kv.get(`kl/${st.id}`))?.data as { loc: string | null; at?: string } | undefined;
  // "No Kroger store here" is rechecked after a month, in case Kroger was down that day.
  if (known && !known.loc && now.getTime() - Date.parse(known.at ?? '') > 30 * 864e5) known = undefined;
  if (known && !known.loc) return ok({ loc: null, prices: {}, matched: 0, tried: 0, missing: [], at: now.toISOString() });
  if (known?.loc) {
    const cached = (await kv.get(`k/${known.loc}/${t}`))?.data as KrogerAnswer | undefined;
    if (cached) return ok(cached);
  }
  if (!(await underCap(kv, `cap/${t}/k/${await hash(conn)}`, 1, CONN_KROGER_A_DAY))) return bad(429, 'too many today');
  if (!(await underCap(kv, `cap/${t}/k/all`, 1, KROGER_A_DAY))) return bad(429, 'too many today');
  let r: RefreshResult;
  try {
    const store = { id: st.id, name: '', lat: st.lat, lng: st.lng, chain: st.chain, krogerLoc: known?.loc ?? undefined } as Store;
    r = await refreshStore(store, { id: env.id, secret: env.secret }, undefined, f, { workers: 8, deadline: Date.now() + budgetMs });
  } catch (e) {
    return bad(502, e instanceof KrogerError ? e.plain : 'Kroger could not be read just now.');
  }
  if (!known) await kv.set(`kl/${st.id}`, { loc: r.loc, at: now.toISOString() });
  const ans: KrogerAnswer = { loc: r.loc, prices: r.prices, matched: r.matched, tried: r.tried, missing: r.missing, at: now.toISOString() };
  if (r.loc && !r.partial) await kv.set(`k/${r.loc}/${t}`, ans);
  return ok(ans);
}
