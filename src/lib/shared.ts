// Talks to the Cartwise price server (web/netlify/functions, hosted with the waitlist page).
//   Shared prices: prices you scan from receipts or type from the shelf go to one shared list,
//   by store; you get back what other shoppers saw at your stores, once at least two agree.
//   Kroger prices: read through the server, which holds the Kroger codes, so nobody needs codes
//   of their own.
// Nothing personal is sent: a store's map id and point, item prices, and a random phone id made
// on this phone. Pure functions plus a fetch you can swap, so it all runs in tests.
import { IT } from '../data/catalog';
import { isKrogerStore, KrogerError, type RefreshResult } from './kroger';
import { packUnits } from './planner';
import type { AppState, SharedPrice, Store } from './types';

export const API = 'https://getcartwise.netlify.app/api';
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

// Only real stores found on the map are shared (not the sample area).
export const shareable = (st: Store) => st.id.startsWith('osm-');
const ref = (st: Store) => ({ id: st.id, chain: st.chain, lat: st.lat, lng: st.lng });

export function newPhoneId(rand = Math.random) {
  let s = '';
  while (s.length < 24) s += Math.floor(rand() * 36).toString(36);
  return s;
}

// What you typed or scanned, per store, as price per unit; only what changed since last sent.
// sent: "store|item" -> price per unit already sent.
export function toSend(state: AppState, sent: Record<string, number>) {
  const out: { st: Store; lines: { iid: string; pu: number }[] }[] = [];
  for (const st of state.stores) {
    if (!shareable(st)) continue;
    const lines: { iid: string; pu: number }[] = [];
    for (const [iid, p] of Object.entries(state.userPrices[st.id] ?? {})) {
      if (!IT[iid] || !(p > 0)) continue;
      const pu = Math.round((p / packUnits(st, iid)) * 10000) / 10000;
      if (sent[`${st.id}|${iid}`] !== pu) lines.push({ iid, pu });
    }
    if (lines.length) out.push({ st, lines });
  }
  return out;
}

async function post(path: string, body: unknown, f: Fetch, ms = 15000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    return await f(`${API}/${path}`, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' }, signal: ctl.signal });
  } finally {
    clearTimeout(t);
  }
}

// Sends what's new. Returns the updated "sent" record (unchanged where a send failed).
export async function sendPrices(state: AppState, phone: string, sent: Record<string, number>, f: Fetch = fetch) {
  const next = { ...sent };
  for (const { st, lines } of toSend(state, sent)) {
    try {
      const res = await post('report', { store: ref(st), phone, lines }, f);
      if (!res.ok) continue;
      for (const l of lines) next[`${st.id}|${l.iid}`] = l.pu;
    } catch {
      // offline: try again next time
    }
  }
  return next;
}

// Shared prices at your stores that are turned on (nearest 20).
export async function fetchShared(state: AppState, f: Fetch = fetch): Promise<Record<string, Record<string, SharedPrice>> | null> {
  const stores = state.stores.filter((s) => shareable(s) && state.allowed[s.id] !== false).slice(0, 20).map(ref);
  if (!stores.length) return {};
  try {
    const res = await post('prices', { stores }, f);
    if (!res.ok) return null;
    const j = (await res.json()) as { stores?: Record<string, Record<string, SharedPrice>> };
    return j.stores ?? {};
  } catch {
    return null;
  }
}

// The server can't read Kroger for this store: it has no codes yet, isn't there, or can't be
// reached. The app then falls back to the phone's own codes if it has them.
export class NotSetUp extends Error {
  constructor(public why: 'none' | 'unreachable') { super(why); }
}

// Today's Kroger prices for one Kroger-family store, read by the server.
export async function krogerFromServer(st: Store, f: Fetch = fetch): Promise<RefreshResult> {
  if (!isKrogerStore(st) || !shareable(st)) throw new NotSetUp('none');
  let res: Response;
  try {
    res = await post('kroger', { store: ref(st) }, f, 25000);
  } catch {
    throw new NotSetUp('unreachable');
  }
  if (res.status === 503) throw new NotSetUp('none');
  if (res.status === 404 || res.status === 405) throw new NotSetUp('unreachable');
  const j = (await res.json().catch(() => ({}))) as any;
  if (res.status === 429) throw new KrogerError("Today's Kroger lookups are used up. Try again tomorrow.");
  if (!res.ok) throw new KrogerError(typeof j?.error === 'string' && res.status === 502 ? j.error : "Kroger's prices couldn't be read just now. Try again in a bit.");
  return { storeId: st.id, loc: j.loc ?? null, prices: j.prices ?? {}, matched: j.matched ?? 0, tried: j.tried ?? 0, missing: j.missing ?? [] };
}
