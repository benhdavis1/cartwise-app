// What was actually spent: trips the shopper logs (store and amount), compared with the plan
// and the budget, week by week and month by month. Everything stays on the phone.
import type { AppState, Trip } from './types';

const DAY = 24 * 3600 * 1000;
const KEEP = 300;

export function addTrip(d: AppState, amount: number, store: string, now = new Date()): Trip | null {
  if (!Number.isFinite(amount) || amount <= 0 || amount > 10000) return null;
  const t: Trip = { id: `t${now.getTime()}${Math.floor(Math.random() * 1000)}`, at: now.toISOString(), amount: Math.round(amount * 100) / 100, store: store.trim() || 'Store' };
  d.trips = [t, ...(d.trips ?? [])].slice(0, KEEP);
  return t;
}
export function removeTrip(d: AppState, id: string): void {
  d.trips = (d.trips ?? []).filter((t) => t.id !== id);
}

const sum = (ts: Trip[]) => Math.round(ts.reduce((a, t) => a + t.amount, 0) * 100) / 100;

// Trips in the current week: since the week was started (or the last 7 days if unknown).
export function thisWeekTrips(s: Pick<AppState, 'trips' | 'weekStart'>, now = new Date()): Trip[] {
  const from = s.weekStart ? new Date(s.weekStart).getTime() : now.getTime() - 7 * DAY;
  return (s.trips ?? []).filter((t) => new Date(t.at).getTime() >= from);
}
export const weekSpent = (s: Pick<AppState, 'trips' | 'weekStart'>, now = new Date()) => sum(thisWeekTrips(s, now));

export function monthSpent(s: Pick<AppState, 'trips'>, now = new Date()): number {
  return sum((s.trips ?? []).filter((t) => { const d = new Date(t.at); return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth(); }));
}
// A month's budget from the weekly one: 52 weeks / 12 months.
export const monthBudget = (weekly: number) => Math.round((weekly * 52) / 12);

// Closed weeks where trips were logged, newest first, with what was planned and budgeted.
export function pastWeeks(s: Pick<AppState, 'weeks'>) {
  return (s.weeks ?? []).filter((w) => w.spent != null).map((w) => ({ at: w.at, spent: w.spent as number, plan: w.total, budget: w.budget ?? null }));
}

// Money kept under budget across logged weeks (negative when over).
export function underBudget(s: Pick<AppState, 'weeks'>): { weeks: number; amount: number } {
  const ws = pastWeeks(s).filter((w) => w.budget != null);
  return { weeks: ws.length, amount: Math.round(ws.reduce((a, w) => a + ((w.budget as number) - w.spent), 0) * 100) / 100 };
}
