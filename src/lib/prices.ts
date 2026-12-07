// Good price check: is a shelf price low, normal or high for that item? Compared per unit with
// every price Cartwise knows for it: the reference price, live store prices, and prices the
// shopper typed before (kept on the phone). Plus a quick "which pack is cheaper per unit".
import { IT } from '../data/catalog';
import type { AppState } from './types';

export type SeenPrice = { p: number; at: string; store: string };
const KEEP = 12;

export function recordPrice(d: AppState, iid: string, store: string, p: number, now = new Date()): void {
  if (!IT[iid] || !(p > 0)) return;
  d.priceLog = d.priceLog ?? {};
  d.priceLog[iid] = [{ p: Math.round(p * 100) / 100, at: now.toISOString(), store }, ...(d.priceLog[iid] ?? [])].slice(0, KEEP);
}

const median = (xs: number[]) => {
  const a = [...xs].sort((x, y) => x - y), m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
};

// The usual price of one catalog-size pack, and how many prices it rests on.
export function typicalPrice(s: Pick<AppState, 'priceLog' | 'stores'>, iid: string): { p: number; n: number } | null {
  const it = IT[iid];
  if (!it) return null;
  const per: number[] = [it.p / it.u];
  for (const st of s.stores ?? []) {
    const lv = st.live?.[iid];
    if (lv && lv.u > 0) per.push((lv.reg || lv.p) / lv.u); // regular price, so sales don't drag "usual" down
  }
  for (const x of s.priceLog?.[iid] ?? []) per.push(x.p / it.u);
  return { p: median(per) * it.u, n: per.length };
}

export type Rating = { kind: 'low' | 'normal' | 'high'; pct: number; usual: number };

// price is for one catalog-size pack unless units says otherwise.
export function ratePrice(s: Pick<AppState, 'priceLog' | 'stores'>, iid: string, price: number, units?: number): Rating | null {
  const it = IT[iid], t = typicalPrice(s, iid);
  if (!it || !t || !(price > 0)) return null;
  const perPack = units && units > 0 ? (price / units) * it.u : price;
  const pct = Math.round((perPack / t.p - 1) * 100);
  return { kind: pct <= -10 ? 'low' : pct >= 10 ? 'high' : 'normal', pct, usual: Math.round(t.p * 100) / 100 };
}

export const ratingText = (r: Rating) =>
  r.kind === 'low'
    ? `Good price: ${-r.pct}% below the usual $${r.usual.toFixed(2)}`
    : r.kind === 'high'
      ? `High: ${r.pct}% above the usual $${r.usual.toFixed(2)}`
      : `Normal price (usual $${r.usual.toFixed(2)})`;

// Two packs of the same thing: which is cheaper per unit, and by how much.
export function unitCompare(a: { p: number; size: number }, b: { p: number; size: number }): { cheaper: 'a' | 'b' | 'same'; pct: number; ua: number; ub: number } | null {
  if (!(a.p > 0 && a.size > 0 && b.p > 0 && b.size > 0)) return null;
  const ua = a.p / a.size, ub = b.p / b.size;
  const pct = Math.round((1 - Math.min(ua, ub) / Math.max(ua, ub)) * 100);
  return { cheaper: pct < 1 ? 'same' : ua < ub ? 'a' : 'b', pct, ua, ub };
}
