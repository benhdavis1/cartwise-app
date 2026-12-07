// What Cartwise saved, counted conservatively from things it can show:
//  - sales: regular price minus sale price for each pack on the list
//  - pantry: what the food already at home would have cost to buy again
//  - stores: the plan versus buying the same list at the single cheapest store, when the plan
//    splits the trip across stores
// Budget is kept apart: being under budget is good news, but it isn't money a feature saved.
import type { PlanResult } from './planner';
import type { AppState, Saved } from './types';

const r2 = (v: number) => Math.round(v * 100) / 100;
export const EMPTY_SAVED: Saved = { sale: 0, pantry: 0, stores: 0 };
export const savedTotal = (x: Saved) => r2(x.sale + x.pantry + x.stores);

export function planSavings(r: PlanResult): Saved {
  if (!r.ok) return { ...EMPTY_SAVED };
  let sale = 0, pantry = 0;
  for (const l of r.lines) {
    if (!l.have && l.pr.sale != null && l.pr.sale > l.pr.p) sale += (l.pr.sale - l.pr.p) * l.pk;
    if (l.fromPantry && l.pr.u > 0) pantry += l.fromPantry * (l.pr.p / l.pr.u);
  }
  const best = r.oneStore?.[0]?.cost;
  const stores = r.rt.order.length > 1 && best != null && best > r.total ? best - r.total : 0;
  return { sale: r2(sale), pantry: r2(pantry), stores: r2(stores) };
}

const add = (a: Saved, b: Saved): Saved => ({ sale: r2(a.sale + b.sale), pantry: r2(a.pantry + b.pantry), stores: r2(a.stores + b.stores) });
const sameMonth = (iso: string, now: Date) => { const d = new Date(iso); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); };

export type Report = {
  week: Saved;
  month: Saved;
  ever: Saved;
  weeks: number; // weeks counted in `ever`, including this one
  since?: string; // when counting started
  under: { amount: number; weeks: number }; // budget minus spending, closed weeks of this month
};

// This week is the live plan; the month and "since you started" add the closed weeks.
export function savingsReport(s: AppState, r: PlanResult | null, now = new Date()): Report {
  const week = r ? planSavings(r) : { ...EMPTY_SAVED };
  let month = week;
  let under = 0, uw = 0;
  for (const w of s.weeks ?? []) {
    if (!sameMonth(w.at, now)) continue;
    if (w.saved) month = add(month, w.saved);
    if (w.budget != null) { under += w.budget - (w.spent ?? w.total); uw++; }
  }
  const life = s.lifetime;
  return {
    week, month,
    ever: life ? add(life.saved, week) : week,
    weeks: (life?.weeks ?? 0) + 1,
    since: life?.since ?? s.weekStart,
    under: { amount: r2(under), weeks: uw },
  };
}

// Called when a week is closed: keep that week's savings and add them to the running total.
export function bankSavings(d: AppState, r: PlanResult, at: string): Saved {
  const sv = planSavings(r);
  const life = d.lifetime ?? { saved: { ...EMPTY_SAVED }, weeks: 0, since: d.weekStart ?? at };
  d.lifetime = { saved: add(life.saved, sv), weeks: life.weeks + 1, since: life.since };
  return sv;
}
