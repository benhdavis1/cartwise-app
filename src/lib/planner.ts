// The Cartwise planner, ported from the web demo as pure functions (no UI, no globals),
// so the same logic can run in the app, on a server, or in tests.
import { BASE_CHECKED_ON, IT, ITEMS, RC, RECIPES, SLOTS, type Recipe, type Slot } from '../data/catalog';
import { chainByKey } from '../data/chains';
import { miles } from './geo';
import type { AppState, Price, Store } from './types';

type Prices = Record<string, Record<string, Price>>;
// fromPantry: units of the item the pantry covers this week (the rest is bought).
export type Line = { iid: string; sid: string; need: number; pk: number; pr: Price; cost: number; have?: boolean; staple?: boolean; pantry?: boolean; fromPantry?: number };
export type Route = { order: string[]; drive: number; legs: { to: string; min: number }[] };
export type PlanResult =
  | { ok: false; msg: string }
  | {
      ok: true;
      sch: Record<string, string | null>[];
      lines: Line[];
      total: number;
      ids: string[];
      rt: Route;
      byStore: Record<string, number>;
      perServing: number;
      estimateShare: number; // share of the total that is estimated
      mine: string[]; // the shopper's own stores (set, or guessed from receipts and trips)
      extra?: { ids: string[]; save: number }; // stores beyond yours in the plan, and what they save over yours alone
      oneStore: { id: string; cost: number }[];
      splits: SplitOption[]; // cheapest way to buy this same week at exactly 1, 2 and 3 stores
      meals: number;
    };
// The cheapest set of exactly k stores for a week's food, its driving, and what it saves
// against the cheapest single store.
export type SplitOption = { k: number; ids: string[]; cost: number; drive: number; save: number; byStore: Record<string, number> };

const r2 = (v: number) => Math.round(v * 100) / 100;

// ---------- distance and drive time ----------
export { miles };
// Road distance is roughly 1.3x straight-line; 20 mph average plus 2 min to park.
export const driveMin = (mi: number) => Math.round(((mi * 1.3) / 20) * 60 + 2);
export function minutesFromHome(st: Store, home: { lat: number; lng: number } | null) {
  if (st.minutes != null) return st.minutes;
  return home ? driveMin(miles(home, st)) : 10;
}

// ---------- prices ----------
const dayOf = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// How many of the item's units are in the pack a typed price at this store is for.
export function packUnits(st: Store, iid: string): number {
  const it = IT[iid], ch = chainByKey(st.chain);
  const lv = st.live?.[iid], ck = st.checked?.[iid];
  return lv ? lv.u : ck ? ck.u : it.u * (ch.bulk ? it.cm ?? 3 : 1);
}

// Where a price comes from, most trusted first: what you typed or scanned, Kroger's price for
// that store today, prices other shoppers saw at that store, prices checked on the store's site,
// other shoppers' prices at the same chain nearby, the reference basket, then an estimate.
export function priceOf(st: Store, iid: string, state: AppState): Price {
  const it = IT[iid], ch = chainByKey(st.chain);
  const mult = ch.bulk ? it.cm ?? 3 : 1;
  const user = state.userPrices[st.id]?.[iid];
  const ck = st.checked?.[iid];
  const lv = st.live?.[iid];
  const sh = state.shared?.[st.id]?.[iid];
  if (user == null && lv) {
    const day = st.liveAt ? dayOf(st.liveAt) : 'today';
    return { p: lv.p, u: lv.u, kind: 'checked', lb: lv.lb, sale: lv.p < lv.reg ? lv.reg : undefined,
      src: `Kroger price for this store, ${day}${lv.p < lv.reg ? ` (on sale, usually $${lv.reg.toFixed(2)})` : ''}` };
  }
  if (user != null) return { p: user, u: packUnits(st, iid), kind: 'yours', lb: lv ? lv.lb : ck ? ck.lb : `${it.n}, ${it.sz}`, src: 'You entered this price' };
  const shared = (x: NonNullable<typeof sh>): Price => ({
    p: r2(x.pu * it.u * mult), u: it.u * mult, kind: 'checked', lb: `${it.n}, ${it.sz}`,
    src: x.scope === 'store'
      ? `Seen at this store by ${x.n} Cartwise shoppers, latest ${dayOf(x.at)}`
      : `Seen at ${ch.name} stores nearby by ${x.n} Cartwise shoppers, latest ${dayOf(x.at)}`,
  });
  if (sh?.scope === 'store') return shared(sh);
  if (ck) return { p: ck.p, u: ck.u, kind: 'checked', lb: ck.lb, src: st.checkedSrc ?? 'Checked on the store site' };
  if (sh) return shared(sh);
  if (st.reference || st.chain === 'marianos')
    return { p: it.p, u: it.u, kind: 'checked', lb: `${it.n}, ${it.sz}`, src: `marianos.com online price, ${BASE_CHECKED_ON}` };
  const p = r2(it.p * mult * ch.idx);
  return {
    p, u: it.u * mult, kind: 'estimate',
    lb: ch.bulk ? `${it.n}, bulk pack (about ${+mult.toFixed(1)}x ${it.sz})` : `${it.n}, ${it.sz}`,
    src: `Estimate: reference price x ${ch.idx.toFixed(2)} (${ch.cb ? "Consumers' Checkbook price level" : 'rough price level'})`,
  };
}
export function buildPrices(state: AppState): Prices {
  const out: Prices = {};
  for (const st of state.stores) {
    out[st.id] = {};
    for (const it of ITEMS) out[st.id][it.id] = priceOf(st, it.id, state);
  }
  return out;
}

// ---------- diet and recipes ----------
export function itemBanned(iid: string, state: AppState) {
  const f = IT[iid].f ?? {}, d = state.settings.diet;
  if (state.avoid[iid]) return true;
  if (d.df && f.d) return true;
  if (d.gf && f.g) return true;
  if (f.m) {
    if (d.veg) return true;
    if (d.pesc && f.m !== 'fish') return true;
    if (d.nobeef && f.m === 'beef') return true;
  }
  return false;
}
export const ingr = (r: Recipe, state: AppState) => r.i.filter((x) => !(x[2] && itemBanned(x[0], state)));
export function eligible(r: Recipe, state: AppState) {
  if (!state.settings.meals[r.s]) return false;
  if (state.settings.diet.quick && r.t > 20) return false;
  return r.i.every((x) => x[2] || !itemBanned(x[0], state));
}
export const servingsPerMeal = (s: AppState) => s.settings.adults + 0.6 * s.settings.kids;
export const activeSlots = (s: AppState) => SLOTS.filter(([k]) => s.settings.meals[k]).map(([k]) => k);
const OFF: Record<Slot, number> = { b: 0, l: 1, d: 2, s: 3 };

type Sel = Partial<Record<Slot, string[]>>;
// Cook once, eat twice. Leftovers nights repeat the night before's dinner (cooked double), spread
// through the week; "lunch is last night's dinner" packs the rest for the next day's lunch.
const LEFT_DAYS: Record<number, number[]> = { 0: [], 1: [3], 2: [2, 5], 3: [1, 3, 5] };
export function leftoverDays(state: AppState): number[] {
  return (LEFT_DAYS[state.settings.leftNights ?? 0] ?? []).filter((d) => d < state.settings.days);
}
// Whether this day's meal is planned as leftovers of the previous day's dinner (a meal picked by
// hand always wins).
export function isLeftover(day: number, slot: string, state: AppState): boolean {
  if (day < 1 || !state.settings.meals.d || state.locks[day + slot]) return false;
  if (slot === 'd') return leftoverDays(state).includes(day);
  if (slot === 'l') return !!state.settings.lunchLeft;
  return false;
}

// A meal marked "eating out" (or skipped): nothing is cooked or bought for it.
export const EAT_OUT = 'out';

function schedule(sel: Sel, state: AppState) {
  const out: Record<string, string | null>[] = [];
  for (let d = 0; d < state.settings.days; d++) {
    const row: Record<string, string | null> = {};
    for (const s of activeSlots(state)) {
      const lk = state.locks[d + s];
      if (lk === EAT_OUT) row[s] = null;
      else if (lk && RC[lk] && eligible(RC[lk], state)) row[s] = lk;
      else if (isLeftover(d, s, state) && out[d - 1]?.d) row[s] = out[d - 1].d;
      else {
        const l = sel[s] ?? [];
        row[s] = l.length ? l[(d + OFF[s] + (state.week ?? 0)) % l.length] : null;
      }
    }
    out.push(row);
  }
  return out;
}
export function grossNeeds(sch: Record<string, string | null>[], state: AppState) {
  const n: Record<string, number> = {}, k = servingsPerMeal(state);
  for (const row of sch)
    for (const s in row) {
      const r = row[s] ? RC[row[s] as string] : null;
      if (!r) continue;
      for (const [iid, q] of ingr(r, state)) n[iid] = (n[iid] ?? 0) + q * k;
    }
  // Staples are bought every week, on top of what the meals need.
  for (const iid in state.staples ?? {}) {
    const packs = state.staples[iid];
    if (!IT[iid] || state.avoid[iid] || !(packs > 0)) continue;
    n[iid] = (n[iid] ?? 0) + packs * IT[iid].u;
  }
  return n;
}
// What still has to be bought once the pantry is used up first. Because the meal optimizer
// prices plans with this, recipes that use what's already at home come out cheaper and win.
function needsOf(sch: Record<string, string | null>[], state: AppState) {
  const n = grossNeeds(sch, state);
  for (const iid in state.pantry ?? {}) if (n[iid] != null) n[iid] = Math.max(0, n[iid] - (state.pantry[iid] ?? 0));
  return n;
}
// An estimated price has to beat a real one by this much to win: estimates can be off, and
// a real price you can count on is worth more than a guess that looks a little cheaper.
export const EST_MARGIN = 0.1;
const trust = (pr: Price) => (pr.kind === 'estimate' ? 1 + EST_MARGIN : 1);

// total is what the food costs; adj adds the margin on estimated prices, for choosing stores.
function basket(need: Record<string, number>, ids: string[], PR: Prices, state: AppState, detail = false) {
  let total = 0, adj = 0;
  const lines: Line[] = [];
  for (const iid in need) {
    const q = need[iid];
    if (q <= 1e-9) continue;
    let best: { pk: number; cost: number; pr: Price } | null = null, bestId = '', bestAdj = Infinity;
    for (const sid of ids) {
      const pr = PR[sid][iid];
      const pk = Math.max(1, Math.ceil(q / pr.u - 1e-9));
      const cost = pk * pr.p, a = cost * trust(pr);
      if (!best || a < bestAdj - 1e-9) { best = { pk, cost, pr }; bestId = sid; bestAdj = a; }
    }
    if (!best) continue;
    if (state.have[iid]) { if (detail) lines.push({ iid, sid: bestId, need: q, pk: best.pk, pr: best.pr, cost: 0, have: true }); continue; }
    total += best.cost;
    adj += bestAdj;
    if (detail) lines.push({ iid, sid: bestId, need: q, ...best });
  }
  return { total, adj, lines };
}
// A favorite counts as much more appealing, so it stays in the plan whenever the budget allows.
const FAV_BONUS = 4;
const appealOf = (sel: Sel, state: AppState) =>
  schedule(sel, state).reduce((a, row) => a + Object.values(row).reduce((b, id) => b + (id ? RC[id].a + (state.fav?.[id] ? FAV_BONUS : 0) : 0), 0), 0);

function optimize(sel0: Sel, ids: string[], elig: Record<string, { id: string }[]>, PR: Prices, state: AppState): Sel {
  const sel: Sel = JSON.parse(JSON.stringify(sel0));
  const costOf = () => basket(needsOf(schedule(sel, state), state), ids, PR, state).total;
  let cur = costOf(), ap = appealOf(sel, state);
  const B = state.settings.budget;
  for (let pass = 0; pass < 6; pass++) {
    let improved = false;
    for (const s of activeSlots(state)) {
      const list = sel[s]!;
      for (let k = 0; k < list.length; k++)
        for (const cand of elig[s]) {
          if (list.includes(cand.id)) continue;
          const old = list[k];
          list[k] = cand.id;
          const c = costOf(), a = appealOf(sel, state);
          let better: boolean;
          if (cur > B + 1e-9) better = c < cur - 0.004;
          else if (state.settings.spend === 'best') better = c <= B + 1e-9 && (a > ap || (a === ap && c < cur - 0.004));
          else better = c < cur - 0.004 || (Math.abs(c - cur) < 0.004 && a > ap);
          if (better) { cur = c; ap = a; improved = true; } else list[k] = old;
        }
    }
    if (!improved) break;
  }
  return sel;
}
function combos(ids: string[], k: number) {
  const out: string[][] = [];
  const rec = (st: number, acc: string[]) => {
    if (acc.length) out.push(acc.slice());
    if (acc.length === k) return;
    for (let i = st; i < ids.length; i++) { acc.push(ids[i]); rec(i + 1, acc); acc.pop(); }
  };
  rec(0, []);
  return out;
}
function perms<T>(a: T[]): T[][] {
  if (a.length <= 1) return [a];
  const o: T[][] = [];
  a.forEach((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).forEach((p) => o.push([x, ...p])));
  return o;
}
function route(ids: string[], state: AppState): Route {
  const by = (id: string) => state.stores.find((s) => s.id === id)!;
  const home = state.place;
  let best: Route | null = null;
  for (const p of perms(ids)) {
    const st = p.map(by);
    const legs = [{ to: st[0].id, min: minutesFromHome(st[0], home) }];
    for (let i = 1; i < st.length; i++) legs.push({ to: st[i].id, min: driveMin(miles(st[i - 1], st[i])) });
    legs.push({ to: 'home', min: minutesFromHome(st[st.length - 1], home) });
    const drive = legs.reduce((a, l) => a + l.min, 0);
    if (!best || drive < best.drive) best = { order: p, legs, drive };
  }
  return best!;
}
// A store that isn't one of yours has to save at least this much a week to join the plan.
export const EXTRA_STORE = 5;
function score(ids: string[], cost: number, rt: Route, state: AppState, mine: Set<string>) {
  const extra = mine.size ? ids.filter((id) => !mine.has(id)).length * EXTRA_STORE : 0;
  if (state.settings.objective === 'cheapest') return cost + extra + rt.drive * 0.0001 + ids.length * 0.00001;
  return cost + extra + (state.settings.timeValue * (rt.drive + 15 * ids.length)) / 60;
}

// The shopper's own stores: the ones they marked, or else the ones they've scanned receipts,
// typed prices or logged trips at (last 4 months).
export function myStores(state: AppState, now = Date.now()): { ids: Set<string>; guessed: boolean } {
  const here = new Set(state.stores.map((s) => s.id));
  const set = Object.keys(state.mine ?? {}).filter((id) => here.has(id));
  if (set.length) return { ids: new Set(set), guessed: false };
  const out = new Set<string>();
  for (const sid in state.userPrices ?? {}) if (here.has(sid) && Object.keys(state.userPrices[sid]).length) out.add(sid);
  for (const t of state.trips ?? []) {
    if (now - Date.parse(t.at) > 120 * 864e5) continue;
    const hits = state.stores.filter((s) => s.name === t.store);
    if (hits.length) out.add(hits.sort((a, b) => minutesFromHome(a, state.place) - minutesFromHome(b, state.place))[0].id);
  }
  return { ids: out, guessed: true };
}
export function allowedIds(state: AppState) {
  return state.stores
    .filter((st) => state.allowed[st.id] !== false && (!chainByKey(st.chain).member || state.settings.costco))
    .map((st) => st.id);
}

// Keeps the search fast on a phone: only the nearest 8 allowed stores are combined.
const MAX_CANDIDATES = 8;

export function plan(state: AppState): PlanResult {
  const PR = buildPrices(state);
  let allowed = allowedIds(state);
  if (!allowed.length) return { ok: false, msg: 'Pick at least one store to shop at.' };
  if (servingsPerMeal(state) <= 0) return { ok: false, msg: 'Add at least one person.' };
  if (!activeSlots(state).length) return { ok: false, msg: 'Turn on at least one meal.' };
  // Your own stores only count when you still shop there (they're turned on).
  const mine = new Set([...myStores(state).ids].filter((id) => allowed.includes(id)));
  if (allowed.length > MAX_CANDIDATES) {
    const by = (id: string) => state.stores.find((s) => s.id === id)!;
    allowed = allowed
      .map((id) => ({ id, m: minutesFromHome(by(id), state.place) - (mine.has(id) ? 1e6 : 0) }))
      .sort((a, b) => a.m - b.m)
      .slice(0, MAX_CANDIDATES)
      .map((x) => x.id);
  }
  const unit = (r: Recipe) =>
    ingr(r, state).reduce((c, [iid, q]) => c + q * Math.min(...allowed.map((sid) => PR[sid][iid].p / PR[sid][iid].u)), 0);
  const elig: Record<string, { id: string; c: number }[]> = {};
  for (const s of activeSlots(state)) {
    elig[s] = RECIPES.filter((r) => r.s === s && eligible(r, state)).map((r) => ({ id: r.id, c: unit(r) })).sort((a, b) => a.c - b.c);
    if (!elig[s].length) {
      const nm = SLOTS.find((x) => x[0] === s)![1].toLowerCase();
      return { ok: false, msg: `No ${nm} recipes fit these diet settings. Loosen a diet setting or turn that meal off.` };
    }
  }
  let sel: Sel = {};
  for (const s of activeSlots(state)) {
    // Start from the household's favorites, then the cheapest recipes.
    const favs = elig[s].filter((x) => state.fav?.[x.id]), rest = elig[s].filter((x) => !state.fav?.[x.id]);
    sel[s] = [...favs, ...rest].slice(0, Math.min(state.settings.variety, elig[s].length)).map((x) => x.id);
  }

  const bestCombo = (sl: Sel) => {
    const k = Math.min(state.settings.maxStores, allowed.length);
    const need = needsOf(schedule(sl, state), state);
    let best: { ids: string[]; cost: number; rt: Route; sc: number } | null = null;
    for (const c of combos(allowed, k)) {
      const b = basket(need, c, PR, state), rt = route(c, state), sc = score(c, b.adj, rt, state, mine);
      if (!best || sc < best.sc - 1e-9) best = { ids: c, cost: b.total, rt, sc };
    }
    return best!;
  };
  sel = optimize(sel, allowed, elig, PR, state);
  let bc = bestCombo(sel);
  sel = optimize(sel, bc.ids, elig, PR, state);
  bc = bestCombo(sel);

  const sch = schedule(sel, state), need = needsOf(sch, state), bk = basket(need, bc.ids, PR, state, true);
  const byStore: Record<string, number> = {};
  for (const l of bk.lines) byStore[l.sid] = (byStore[l.sid] ?? 0) + l.cost;
  const splits: SplitOption[] = [];
  let prevAdj = Infinity;
  for (let k = 1; k <= Math.min(3, allowed.length); k++) {
    let best: { ids: string[]; cost: number; adj: number } | null = null;
    for (const c of combos(allowed, k)) {
      if (c.length !== k) continue;
      const b = basket(need, c, PR, state);
      if (!best || b.adj < best.adj - 0.004) best = { ids: c, cost: b.total, adj: b.adj };
    }
    if (!best) continue;
    // An extra store that saves under a dollar isn't worth the stop, so it isn't offered.
    // Savings that rest on estimates count for less.
    const prev = splits[splits.length - 1];
    if (prev && best.adj > prevAdj - 1) break;
    prevAdj = best.adj;
    const by: Record<string, number> = {};
    for (const l of basket(need, best.ids, PR, state, true).lines) by[l.sid] = (by[l.sid] ?? 0) + l.cost;
    splits.push({ k, ids: best.ids, cost: best.cost, drive: route(best.ids, state).drive, save: 0, byStore: by });
  }
  for (const o of splits) o.save = splits[0].cost - o.cost;
  for (const l of bk.lines) if (state.staples?.[l.iid]) l.staple = true;
  // Show what the pantry covers: fully covered items as "at home", partly covered ones with a note.
  const gross = grossNeeds(sch, state);
  for (const iid in state.pantry ?? {}) {
    const g = gross[iid] ?? 0, have = state.pantry[iid] ?? 0;
    if (!(g > 1e-9) || !(have > 1e-9) || !IT[iid]) continue;
    const used = Math.min(g, have);
    const line = bk.lines.find((l) => l.iid === iid);
    if (line) line.fromPantry = used;
    else {
      const sid = bc.ids[0];
      bk.lines.push({ iid, sid, need: 0, pk: 0, pr: PR[sid][iid], cost: 0, have: true, pantry: true, fromPantry: used });
    }
  }
  const est = bk.lines.filter((l) => !l.have && l.pr.kind === 'estimate').reduce((a, l) => a + l.cost, 0);
  // Stores beyond yours: what your own stores alone would cost for the same food.
  let extra: { ids: string[]; save: number } | undefined;
  const outside = bc.ids.filter((id) => !mine.has(id));
  if (mine.size && outside.length) {
    const own = [...mine];
    let alone = Infinity;
    for (const c of combos(own, Math.min(state.settings.maxStores, own.length))) alone = Math.min(alone, basket(need, c, PR, state).total);
    extra = { ids: outside, save: Math.max(0, alone - bk.total) };
  }
  const meals = sch.reduce((a, row) => a + Object.values(row).filter(Boolean).length, 0);
  return {
    ok: true, sch, lines: bk.lines, total: bk.total, ids: bc.ids, rt: bc.rt, byStore, meals,
    perServing: meals ? bk.total / (meals * servingsPerMeal(state)) : 0,
    estimateShare: bk.total ? est / bk.total : 0,
    mine: [...mine],
    extra,
    oneStore: allowed.map((id) => ({ id, cost: basket(need, [id], PR, state).total })).sort((a, b) => a.cost - b.cost),
    splits,
  };
}

// Stores whose prices were read for that exact store (not estimated from a chain level).
export const hasCheckedPrices = (st: Store, state?: Pick<AppState, 'shared'>) =>
  Object.keys(st.live ?? {}).length > 0 || !!st.reference || st.chain === 'marianos' || Object.keys(st.checked ?? {}).length > 0 ||
  Object.keys(state?.shared?.[st.id] ?? {}).length > 0;

// The same plan, limited to stores with checked prices, so an estimate-heavy plan
// can be compared with one the shopper can trust today.
export function planCheckedOnly(state: AppState): PlanResult | null {
  const checked = state.stores.filter((s) => hasCheckedPrices(s, state)).map((s) => s.id);
  if (!checked.length) return null;
  const allowed: Record<string, boolean> = {};
  for (const s of state.stores) allowed[s.id] = checked.includes(s.id) && state.allowed[s.id] !== false;
  if (!Object.values(allowed).some(Boolean)) return null;
  return plan({ ...state, allowed });
}
