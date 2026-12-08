// Live prices from Kroger's public developer API, for every Kroger-family store
// (Kroger, Mariano's, Ralphs, Fred Meyer, King Soopers and the rest).
//
// The shopper pastes a client ID and secret from their own free Kroger developer app into
// Cartwise; they stay on the phone. This is fine for a test build. A public release must move the
// secret to a small server, because anything inside an app can be read out of it.
//
// Flow: client-credentials token (scope product.compact) -> find the Kroger location for each
// store by its map point -> search each basket item at that location -> keep the best match whose
// package size is close to ours, scaled to our units. Items with no good match keep their estimate.
// Limits on the free tier: Products 10,000 calls a day, Locations 1,600 a day.
import { ITEMS, type Item } from '../data/catalog';
import { chainByKey } from '../data/chains';
import { miles } from './geo';
import type { LivePrice, Store } from './types';

export type KrogerKeys = { id: string; secret: string };
type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

const API = 'https://api.kroger.com/v1';

export const isKrogerStore = (st: Store) => chainByKey(st.chain).clip?.family === 'kroger';

// What to type into Kroger's search for each basket item.
export const TERMS: Record<string, string> = {
  eggs: 'large eggs 12 count', milk: '2% milk gallon', yogurt: 'plain greek yogurt 32 oz', butter: 'salted butter 1 lb',
  cheddar: 'shredded cheddar cheese 8 oz', amcheese: 'american cheese slices 16', stringcheese: 'string cheese 12',
  hummus: 'hummus 10 oz', banana: 'bananas', apples: 'gala apples 3 lb bag', salad: 'romaine salad', tomato: 'roma tomato',
  carrots: 'baby carrots 1 lb', broccoli: 'broccoli crown', potatoes: 'russet potatoes 5 lb', onions: 'yellow onions 3 lb',
  pepper: 'green bell pepper', chicken: 'boneless skinless chicken breast', thighs: 'frozen boneless chicken thighs',
  beef: 'ground beef 80/20 1 lb', turkey: 'sliced turkey breast deli 16 oz', salmon: 'atlantic salmon fillet',
  tuna: 'chunk light tuna 5 oz', bread: 'whole wheat bread', buns: 'hamburger buns 8', tortillas: 'flour tortillas 10 count',
  oats: 'old fashioned oats 42 oz', cereal: 'toasted oats cereal', granola: 'oats honey granola', pancake: 'complete pancake mix',
  pb: 'creamy peanut butter 16 oz', spaghetti: 'spaghetti 1 lb', marinara: 'marinara sauce 24 oz', rice: 'long grain white rice 2 lb',
  blackbeans: 'black beans 15 oz', dicedtom: 'diced tomatoes 14.5 oz', soup: 'condensed tomato soup', shells: 'taco shells 12',
  salsa: 'medium salsa 16 oz', mayo: 'mayonnaise 30 oz', berries: 'frozen mixed berries 16 oz', frozenveg: 'frozen mixed vegetables 12 oz',
};

// Other words to try when the first search finds nothing with a usable price and size.
// Only items that miss cost the extra searches.
export const MORE: Record<string, string[]> = {
  eggs: ['large eggs'], milk: ['2% reduced fat milk'], yogurt: ['greek yogurt plain'], butter: ['butter sticks'],
  cheddar: ['cheddar cheese shredded'], amcheese: ['american singles', 'american cheese'], stringcheese: ['mozzarella string cheese'],
  hummus: ['hummus'], banana: ['banana'], apples: ['gala apples', 'apples bag'], salad: ['salad mix', 'iceberg lettuce'],
  tomato: ['tomatoes on the vine', 'tomato'], carrots: ['baby carrots'], broccoli: ['broccoli', 'broccoli florets'],
  potatoes: ['russet potatoes'], onions: ['yellow onions'], pepper: ['bell pepper'], chicken: ['chicken breast'],
  thighs: ['boneless skinless chicken thighs', 'chicken thighs'], beef: ['ground beef'], turkey: ['deli turkey breast', 'oven roasted turkey breast'],
  salmon: ['salmon fillet', 'salmon'], tuna: ['tuna in water'], bread: ['wheat bread'], buns: ['hamburger buns'],
  tortillas: ['flour tortillas'], oats: ['old fashioned oats', 'rolled oats'], cereal: ['toasted whole grain oat cereal', 'oat cereal'],
  granola: ['granola'], pancake: ['pancake mix', 'buttermilk pancake mix'], pb: ['peanut butter'], spaghetti: ['spaghetti'],
  marinara: ['pasta sauce'], rice: ['white rice'], blackbeans: ['black beans'], dicedtom: ['diced tomatoes'], soup: ['tomato soup'],
  shells: ['hard taco shells'], salsa: ['salsa'], mayo: ['mayonnaise'], berries: ['frozen berry blend', 'frozen strawberries'],
  frozenveg: ['frozen mixed vegetables', 'frozen vegetables'],
};

// About how much one of these weighs, in ounces, so "each" and "per lb" can be compared
// (stores sell broccoli and tomatoes either way).
const EACH_OZ: Record<string, number> = { tomato: 3, broccoli: 10, pepper: 6, banana: 5.3, apples: 6, onions: 8, potatoes: 8 };

// ---------- package sizes ----------
export type Size = { q: number; dim: 'wt' | 'vol' | 'ct' };
const WT: Record<string, number> = { oz: 1, lb: 16, lbs: 16, g: 1 / 28.35, kg: 35.27 };
const VOL: Record<string, number> = { floz: 1, gal: 128, gallon: 128, qt: 32, pt: 16, l: 33.81, ml: 0.03381 };
const CT = new Set(['ct', 'count', 'pk', 'pack', 'each', 'ea', 'slices', 'slice', 'sticks', 'stick', 'pc', 'pcs']);

// "12 ct", "1 gal", "32 oz", "1.25 lb", "per lb (about 3)", "14.5 oz can", "2 x 6 oz" -> a number and a kind.
export function parseSize(raw: string | undefined): Size | null {
  if (!raw) return null;
  const s = raw.toLowerCase().replace(/fl\.?\s*oz/g, 'floz').replace(/about|approx\.?/g, ' ');
  if (/^\s*per\s+lb/.test(s)) return { q: 16, dim: 'wt' };
  if (/^\s*(each|ea)\b/.test(s)) return { q: 1, dim: 'ct' };
  const multi = s.match(/(\d+)\s*x\s*(\d*\.?\d+)\s*([a-z]+)/);
  const frac = s.match(/(\d+)\s*\/\s*(\d+)\s*([a-z]+)/);
  const m = s.match(/(\d*\.?\d+)\s*([a-z]+)/);
  if (!multi && !frac && !m) return null;
  const n = multi ? +multi[1] * +multi[2] : frac ? +frac[1] / +frac[2] : +m![1];
  const unit = (multi ? multi[3] : frac ? frac[3] : m![2]).replace(/\.$/, '');
  if (!(n > 0)) return null;
  if (unit in WT) return { q: n * WT[unit], dim: 'wt' };
  if (unit in VOL) return { q: n * VOL[unit], dim: 'vol' };
  if (CT.has(unit)) return { q: n, dim: 'ct' };
  return null;
}

// How many of our packages one of theirs equals, or null if the sizes can't be compared.
export function sizeRatio(it: Item, theirs: string | undefined): number | null {
  const ours = parseSize(it.sz), t = parseSize(theirs);
  // Our size has no number (loaf, bag, giant box): a package is a package.
  if (!ours) return /loaf|bag|box/.test(it.sz) ? 1 : null;
  if (!t) return null;
  let a = ours.q, b = t.q, lo = 0.4, hi = 2.5;
  if (ours.dim !== t.dim) {
    const dims = ours.dim + t.dim;
    // A gallon of milk labeled by weight still counts: a fluid ounce weighs about 1.04 oz.
    if (dims === 'volwt') a *= 1.04;
    else if (dims === 'wtvol') b *= 1.04;
    // Produce sold "each" in one place and by the pound in another: a price per pound is a
    // price for a pound's worth, however many that is.
    else if (EACH_OZ[it.id] && (dims === 'ctwt' || dims === 'wtct')) {
      if (dims === 'ctwt') a *= EACH_OZ[it.id];
      else b *= EACH_OZ[it.id];
      lo = 0.1; hi = 10;
    } else return null;
  }
  const r = b / a;
  return r >= lo && r <= hi ? r : null;
}

// ---------- API calls ----------
function b64(s: string) {
  const g = globalThis as { btoa?: (x: string) => string };
  if (g.btoa) return g.btoa(s);
  const c = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < s.length; i += 3) {
    const n = (s.charCodeAt(i) << 16) | ((s.charCodeAt(i + 1) || 0) << 8) | (s.charCodeAt(i + 2) || 0);
    out += c[(n >> 18) & 63] + c[(n >> 12) & 63] + (i + 1 < s.length ? c[(n >> 6) & 63] : '=') + (i + 2 < s.length ? c[n & 63] : '=');
  }
  return out;
}

export class KrogerError extends Error {
  constructor(public plain: string) { super(plain); }
}

let cached: { key: string; token: string; until: number } | null = null;

export async function token(keys: KrogerKeys, f: Fetch = fetch): Promise<string> {
  const key = keys.id + ':' + keys.secret;
  if (cached && cached.key === key && Date.now() < cached.until) return cached.token;
  let res: Response;
  try {
    res = await f(`${API}/connect/oauth2/token`, {
      method: 'POST',
      headers: { Authorization: `Basic ${b64(`${keys.id.trim()}:${keys.secret.trim()}`)}`, 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: 'grant_type=client_credentials&scope=product.compact',
    });
  } catch {
    throw new KrogerError("Couldn't reach Kroger. Check your connection and try again.");
  }
  if (res.status === 400 || res.status === 401) throw new KrogerError('Kroger turned down those codes. Check the client ID and secret from your Kroger developer app.');
  if (!res.ok) throw new KrogerError(`Kroger's sign-in answered with an error (${res.status}). Try again in a bit.`);
  const j = (await res.json()) as { access_token?: string; expires_in?: number };
  if (!j.access_token) throw new KrogerError("Kroger didn't send a sign-in token. Try again in a bit.");
  cached = { key, token: j.access_token, until: Date.now() + ((j.expires_in ?? 1800) - 60) * 1000 };
  return j.access_token;
}
export const forgetToken = () => { cached = null; };

async function get(path: string, tok: string, f: Fetch) {
  const res = await f(`${API}${path}`, { headers: { Authorization: `Bearer ${tok}`, Accept: 'application/json' } });
  if (res.status === 429) throw new KrogerError("Kroger's daily limit for these codes is used up. Try again tomorrow.");
  if (res.status === 401 || res.status === 403) throw new KrogerError('Kroger stopped accepting these codes. Check that your Kroger developer app has the Products and Locations APIs turned on.');
  if (!res.ok) return null;
  return (await res.json()) as any;
}

// The Kroger store at (or within a mile of) this map point.
export async function findLocation(st: Store, tok: string, f: Fetch = fetch): Promise<string | null> {
  const j = await get(`/locations?filter.latLong.near=${st.lat},${st.lng}&filter.radiusInMiles=2&filter.limit=5`, tok, f);
  const rows: any[] = j?.data ?? [];
  let best: { id: string; d: number } | null = null;
  for (const r of rows) {
    const g = r.geolocation ?? {};
    const d = g.latitude != null ? miles(st, { lat: +g.latitude, lng: +g.longitude }) : 1.5;
    if (d <= 1.0 && (!best || d < best.d)) best = { id: String(r.locationId), d };
  }
  return best?.id ?? null;
}

// Among Kroger's top results, the priced product whose package is closest to ours.
// Organic versions lose ties, since the basket is priced for regular items.
export function pickProduct(it: Item, rows: any[]): LivePrice | null {
  let best: { lp: LivePrice; score: number } | null = null;
  for (const r of rows) {
    for (const x of r.items ?? []) {
      const reg = +(x.price?.regular ?? 0), promo = +(x.price?.promo ?? 0);
      if (!(reg > 0)) continue;
      const ratio = sizeRatio(it, x.size);
      if (ratio == null) continue;
      const score = Math.abs(Math.log(ratio)) + (/organic/i.test(r.description ?? '') ? 0.3 : 0);
      if (best && score >= best.score - 1e-9) continue;
      const p = promo > 0 && promo < reg ? promo : reg;
      best = {
        score,
        lp: {
          p: Math.round(p * 100) / 100,
          reg: Math.round(reg * 100) / 100,
          u: it.u * ratio,
          lb: `${r.description ?? it.n}${x.size ? `, ${x.size}` : ''}`,
          pid: String(r.productId ?? ''),
        },
      };
    }
  }
  return best?.lp ?? null;
}

// Tries the main search words first, then the others, until one finds a usable product.
export async function priceItem(it: Item, loc: string, tok: string, f: Fetch = fetch, until = Infinity): Promise<LivePrice | null> {
  const terms = [TERMS[it.id] ?? it.n, ...(MORE[it.id] ?? [])];
  for (const [n, t] of terms.entries()) {
    if (n > 0 && Date.now() > until) break;
    const j = await get(`/products?filter.term=${encodeURIComponent(t)}&filter.locationId=${loc}&filter.limit=20`, tok, f);
    const lp = pickProduct(it, j?.data ?? []);
    if (lp) return lp;
  }
  return null;
}

// missing: item ids with no usable match. partial: stopped early to stay within a time limit.
export type RefreshResult = { storeId: string; loc: string | null; prices: Record<string, LivePrice>; matched: number; tried: number; missing: string[]; partial?: boolean };
export type RefreshOpts = { workers?: number; deadline?: number /* ms since epoch */ };

// Refreshes one store. Runs a few searches at a time so a whole basket takes seconds, not minutes.
export async function refreshStore(st: Store, keys: KrogerKeys, onStep?: (done: number, total: number) => void, f: Fetch = fetch, opts: RefreshOpts = {}): Promise<RefreshResult> {
  const tok = await token(keys, f);
  const loc = st.krogerLoc ?? (await findLocation(st, tok, f));
  const out: RefreshResult = { storeId: st.id, loc, prices: {}, matched: 0, tried: ITEMS.length, missing: [] };
  if (!loc) return out;
  const until = opts.deadline ?? Infinity;
  let i = 0, done = 0;
  const worker = async () => {
    while (i < ITEMS.length) {
      if (Date.now() > until) { out.partial = true; return; }
      const it = ITEMS[i++];
      const lp = await priceItem(it, loc, tok, f, until);
      if (lp) { out.prices[it.id] = lp; out.matched++; }
      onStep?.(++done, ITEMS.length);
    }
  };
  await Promise.all(Array.from({ length: opts.workers ?? 4 }, worker));
  out.missing = ITEMS.filter((it) => !out.prices[it.id]).map((it) => it.id);
  return out;
}
