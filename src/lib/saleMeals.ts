// Meals from sales: rank dinners by how much of them is on sale at the shopper's stores this
// week, then let the shopper pick dinners and lock them into the plan, so their ingredients
// land on the list (sized for the household, with staples, priced like everything else).
//
// Sale prices only come from a live price feed (Kroger today). Cartwise never makes up a sale:
// with no sale prices, the same list is ranked by cost per serving instead, and says so.
import { RECIPES, type Recipe } from '../data/catalog';
import { allowedIds, buildPrices, EAT_OUT, eligible, ingr, leftoverDays } from './planner';
import type { AppState, Price } from './types';

export type DinnerIdea = {
  id: string;
  perServing: number; // cheapest cost per serving at the stores considered
  save: number; // how much of that serving's cost is sale savings
  onSale: { iid: string; sid: string }[]; // ingredients on sale, and where
};

// Stores to consider: the plan's own stores when there is a plan, else every store that's on.
export function dinnerIdeas(state: AppState, storeIds?: string[]): DinnerIdea[] {
  const ids = storeIds?.length ? storeIds : allowedIds(state);
  if (!ids.length || !state.settings.meals.d) return [];
  const PR = buildPrices(state);
  const best = (iid: string): { pr: Price; sid: string } | null => {
    let out: { pr: Price; sid: string } | null = null;
    for (const sid of ids) {
      const pr = PR[sid]?.[iid];
      if (pr && (!out || pr.p / pr.u < out.pr.p / out.pr.u)) out = { pr, sid };
    }
    return out;
  };
  const ideas: DinnerIdea[] = [];
  for (const r of RECIPES as Recipe[]) {
    if (r.s !== 'd' || !eligible(r, state)) continue;
    let per = 0, save = 0;
    const onSale: DinnerIdea['onSale'] = [];
    for (const [iid, q] of ingr(r, state)) {
      const b = best(iid);
      if (!b) continue;
      per += (q * b.pr.p) / b.pr.u;
      if (b.pr.sale != null && b.pr.sale > b.pr.p) {
        save += (q * (b.pr.sale - b.pr.p)) / b.pr.u;
        onSale.push({ iid, sid: b.sid });
      }
    }
    ideas.push({ id: r.id, perServing: per, save, onSale });
  }
  // Most sale savings first; with no sales, cheapest per serving first.
  return ideas.sort((a, b) => b.save - a.save || a.perServing - b.perServing);
}

export const anySales = (ideas: DinnerIdea[]) => ideas.some((i) => i.save > 0.005);

// Puts the picked dinners on the plan's days, in turn, replacing earlier dinner picks only.
export function setDinners(d: AppState, picks: string[]): void {
  for (const k of Object.keys(d.locks)) if (k.endsWith('d') && d.locks[k] !== EAT_OUT) delete d.locks[k];
  if (!picks.length) return;
  // Leftovers nights stay leftovers of the dinner before them.
  const left = new Set(leftoverDays(d));
  let i = 0;
  for (let day = 0; day < d.settings.days; day++) {
    if ((left.has(day) && day > 0) || d.locks[`${day}d`] === EAT_OUT) continue;
    d.locks[`${day}d`] = picks[i++ % picks.length];
  }
}
