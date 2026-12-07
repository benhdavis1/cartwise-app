// Week to week: close this week (saving what was bought and the meals), start the next one,
// and notice what the household buys every week so it can become a staple.
import { IT } from '../data/catalog';
import { thisWeekTrips } from './budget';
import { rollExtras } from './extras';
import { bankSavings } from './savings';
import type { PlanResult } from './planner';
import type { AppState, Week } from './types';

const KEEP = 12; // weeks of history kept on the phone

export function closeWeek(d: AppState, r: PlanResult, now = new Date()): void {
  if (!r.ok) return;
  const meals: Record<string, string> = {};
  r.sch.forEach((row, day) => { for (const s in row) if (row[s]) meals[`${day}${s}`] = row[s] as string; });
  const wk: Week = {
    at: now.toISOString(),
    total: Math.round(r.total * 100) / 100,
    stores: r.rt.order.map((id) => d.stores.find((s) => s.id === id)?.name ?? id),
    got: Object.keys(d.got),
    meals,
    budget: d.settings.budget,
  };
  wk.saved = bankSavings(d, r, wk.at);
  const spent = thisWeekTrips(d, now);
  if (spent.length) wk.spent = Math.round(spent.reduce((a, t) => a + t.amount, 0) * 100) / 100;
  d.weeks = [wk, ...(d.weeks ?? [])].slice(0, KEEP);
  rollPantry(d, r);
  rollExtras(d);
  d.week = (d.week ?? 0) + 1;
  d.got = {};
  d.have = {};
  d.locks = {};
  d.weekStart = now.toISOString();
}

// One tap to start the new week: save this week, then plan fresh meals (staples stay on the
// list) or last week's meals again. Works even if there is no plan to save yet.
export function startNewWeek(d: AppState, r: PlanResult | null, mode: 'fresh' | 'same', now = new Date()): void {
  const last = d.weeks?.[0];
  if (r && r.ok) closeWeek(d, r, now);
  else { d.got = {}; d.have = {}; d.locks = {}; d.week = (d.week ?? 0) + 1; rollExtras(d); }
  d.weekStart = now.toISOString();
  const src = r && r.ok ? d.weeks[0] : last;
  if (mode === 'same' && src) repeatWeek(d, src);
}

// Short-lived foods aren't carried into next week's pantry on their own: leftover bananas or
// bread after a week are a guess too far. Anything the shopper put in the pantry is still tracked.
const PERISHABLE = new Set(['Produce', 'Bakery']);

// At the end of a week: the pantry is used first by the week's meals, and what was bought beyond
// the week's needs (the rest of a dozen eggs, most of a bag of rice) goes into the pantry.
// It's an estimate, and the shopper can fix it any time.
export function rollPantry(d: AppState, r: PlanResult): void {
  if (!r.ok) return;
  const p = { ...(d.pantry ?? {}) };
  for (const l of r.lines) {
    const it = IT[l.iid];
    if (!it) continue;
    const used = l.fromPantry ?? 0;
    const bought = !l.have && d.got[l.iid] ? l.pk * l.pr.u : 0;
    const extra = Math.max(0, bought - l.need);
    const tracked = p[l.iid] != null;
    let next = (p[l.iid] ?? 0) - used;
    if (extra > 1e-6 && (tracked || !PERISHABLE.has(it.c))) next += extra;
    if (next > 0.05) p[l.iid] = Math.round(next * 100) / 100;
    else delete p[l.iid];
  }
  d.pantry = p;
}

// Items checked off in at least 3 of the last 4 weeks that aren't staples yet.
export function suggestedStaples(s: AppState): string[] {
  const last = (s.weeks ?? []).slice(0, 4);
  if (last.length < 3) return [];
  const count: Record<string, number> = {};
  for (const w of last) for (const iid of new Set(w.got)) count[iid] = (count[iid] ?? 0) + 1;
  return Object.keys(count).filter((iid) => count[iid] >= 3 && !s.staples?.[iid] && !s.avoid[iid]).sort();
}

// Plan a past week's meals again (only days that fit the current plan length).
export function repeatWeek(d: AppState, w: Week): void {
  d.locks = {};
  for (const key in w.meals) {
    const day = parseInt(key, 10);
    if (day < d.settings.days) d.locks[key] = w.meals[key];
  }
}
