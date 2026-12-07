// Week to week: close this week (saving what was bought and the meals), start the next one,
// and notice what the household buys every week so it can become a staple.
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
  };
  d.weeks = [wk, ...(d.weeks ?? [])].slice(0, KEEP);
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
  else { d.got = {}; d.have = {}; d.locks = {}; d.week = (d.week ?? 0) + 1; }
  d.weekStart = now.toISOString();
  const src = r && r.ok ? d.weeks[0] : last;
  if (mode === 'same' && src) repeatWeek(d, src);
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
