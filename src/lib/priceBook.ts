// Price book: every shelf price you typed (on the List or in shopping mode), item by item,
// with the last price, the lowest and highest, and the store where it's usually cheapest.
import { IT } from '../data/catalog';
import { typicalPrice, type SeenPrice } from './prices';
import type { AppState } from './types';

export type BookRow = {
  iid: string;
  name: string;
  size: string;
  last: SeenPrice;
  low: SeenPrice;
  high: SeenPrice;
  n: number;
  usual: number | null;
  best: { store: string; avg: number; n: number } | null; // cheapest store on average, when 2+ stores have prices
  history: SeenPrice[]; // newest first
};

const r2 = (v: number) => Math.round(v * 100) / 100;

export function priceBook(s: Pick<AppState, 'priceLog' | 'stores'>, q = ''): BookRow[] {
  const query = q.trim().toLowerCase();
  const rows: BookRow[] = [];
  for (const [iid, log] of Object.entries(s.priceLog ?? {})) {
    const it = IT[iid];
    if (!it || !log?.length) continue;
    if (query && !it.n.toLowerCase().includes(query)) continue;
    const hist = [...log].sort((a, b) => b.at.localeCompare(a.at));
    let low = hist[0], high = hist[0];
    for (const x of hist) {
      if (x.p < low.p) low = x;
      if (x.p > high.p) high = x;
    }
    const by: Record<string, number[]> = {};
    for (const x of hist) if (x.store) (by[x.store] = by[x.store] ?? []).push(x.p);
    const stores = Object.entries(by).map(([store, ps]) => ({ store, avg: r2(ps.reduce((a, b) => a + b, 0) / ps.length), n: ps.length }));
    stores.sort((a, b) => a.avg - b.avg || b.n - a.n);
    const t = typicalPrice(s, iid);
    rows.push({
      iid, name: it.n, size: it.sz, last: hist[0], low, high, n: hist.length,
      usual: t ? r2(t.p) : null,
      best: stores.length >= 2 && stores[0].avg < stores[stores.length - 1].avg ? stores[0] : null,
      history: hist,
    });
  }
  rows.sort((a, b) => a.name.localeCompare(b.name));
  return rows;
}

// Take out one typed price (say, a typo). Matches on time and price.
export function removePrice(d: AppState, iid: string, at: string, p: number): void {
  const log = d.priceLog?.[iid];
  if (!log) return;
  const i = log.findIndex((x) => x.at === at && x.p === p);
  if (i < 0) return;
  log.splice(i, 1);
  if (!log.length) delete d.priceLog[iid];
}

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
