// The pantry: what's already at home, in each item's own unit. The planner uses it first, and
// "use it up" ideas are meals that make the most of it.
import { IT, RECIPES, SLOTS, type Recipe } from '../data/catalog';
import { eligible, ingr, servingsPerMeal } from './planner';
import type { AppState } from './types';

const HALF = ['', '½'];
// "½ pack", "1 pack", "1½ packs" in half-pack steps, with the pack size: "1½ × 12 ct".
export function packsLabel(iid: string, units: number): string {
  const it = IT[iid];
  if (!it) return '';
  const halves = Math.max(0, Math.round((units / it.u) * 2));
  if (halves === 0) return `a little (${it.sz})`;
  const whole = Math.floor(halves / 2), half = HALF[halves % 2];
  const n = whole ? `${whole}${half}` : half;
  return `${n} × ${it.sz}`;
}

export const packs = (iid: string, units: number) => (IT[iid] ? units / IT[iid].u : 0);

// Add or remove half a pack.
export function stepPantry(d: AppState, iid: string, dir: 1 | -1): void {
  const it = IT[iid];
  if (!it) return;
  d.pantry = d.pantry ?? {};
  const halves = Math.round(((d.pantry[iid] ?? 0) / it.u) * 2) + dir;
  if (halves <= 0) delete d.pantry[iid];
  else d.pantry[iid] = (halves / 2) * it.u;
}

export type UseIdea = { r: Recipe; uses: string[]; missing: string[] }; // missing: must-have items not at home in full

// Meals that use the most of what's at home, for the meals the household plans.
export function useItUp(state: AppState, limit = 6): UseIdea[] {
  const p = state.pantry ?? {};
  if (!Object.keys(p).length) return [];
  const k = servingsPerMeal(state);
  const out: (UseIdea & { score: number })[] = [];
  for (const r of RECIPES) {
    if (!eligible(r, state)) continue;
    let score = 0;
    const uses: string[] = [], missing: string[] = [];
    for (const [iid, q, opt] of ingr(r, state)) {
      const have = p[iid] ?? 0;
      if (!opt && have < q * k - 1e-6) missing.push(iid);
      if (have <= 0) continue;
      uses.push(iid);
      score += Math.min(1, have / Math.max(1e-6, q * k)); // share of this ingredient covered
    }
    // Meals you can make now come first, then ones short a single item.
    if (uses.length) out.push({ r, uses, missing, score: score + (missing.length === 0 ? 3 : missing.length === 1 ? 1 : 0) + r.a * 0.01 });
  }
  return out.sort((a, b) => b.score - a.score).slice(0, limit).map(({ r, uses, missing }) => ({ r, uses, missing }));
}

// Put a meal on the plan: the first day whose slot isn't already chosen by hand.
export function planMeal(d: AppState, recipeId: string): number {
  const r = RECIPES.find((x) => x.id === recipeId);
  if (!r) return -1;
  for (let day = 0; day < d.settings.days; day++) {
    const key = `${day}${r.s}`;
    if (!d.locks[key]) { d.locks[key] = r.id; return day; }
  }
  d.locks[`0${r.s}`] = r.id;
  return 0;
}

export const slotName = (s: string) => SLOTS.find((x) => x[0] === s)?.[1] ?? '';
