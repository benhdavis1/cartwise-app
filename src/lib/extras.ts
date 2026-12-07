// Your own items: anything that isn't one of the groceries Cartwise plans meals with
// (paper towels, a favorite brand, birthday candles). They sit on the list beside the plan,
// can come back every week, and count toward the total when you give a price.
import type { AppState, Extra } from './types';

export const EXTRA_CATS = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Frozen', 'Drinks', 'Household', 'Other'];

const KEYS: [string, string[]][] = [
  ['Household', ['paper towel', 'toilet', 'tissue', 'napkin', 'soap', 'detergent', 'dish', 'trash bag', 'garbage bag', 'foil', 'plastic wrap', 'ziploc', 'sponge', 'bleach', 'cleaner', 'shampoo', 'conditioner', 'toothpaste', 'toothbrush', 'deodorant', 'diaper', 'wipes', 'lotion', 'razor', 'battery', 'batteries', 'light bulb', 'cat litter', 'dog food', 'cat food']],
  ['Drinks', ['coffee', 'tea', 'juice', 'soda', 'water', 'seltzer', 'beer', 'wine', 'lemonade', 'sports drink', 'kombucha']],
  ['Frozen', ['frozen', 'ice cream', 'pizza', 'popsicle', 'waffles', 'ice']],
  ['Bakery', ['bagel', 'muffin', 'roll', 'bun', 'bread', 'croissant', 'cake', 'cookie', 'donut', 'pie']],
  ['Meat and fish', ['pork', 'bacon', 'sausage', 'ham', 'steak', 'shrimp', 'chicken', 'turkey', 'beef', 'salmon', 'cod', 'tilapia', 'hot dog', 'meatball', 'ribs']],
  ['Dairy and eggs', ['cheese', 'cream', 'milk', 'yogurt', 'egg', 'butter', 'creamer']],
  ['Produce', ['lettuce', 'spinach', 'kale', 'lemon', 'lime', 'avocado', 'garlic', 'cucumber', 'grape', 'orange', 'strawberr*', 'blueberr*', 'raspberr*', 'celery', 'mushroom', 'cilantro', 'parsley', 'zucchini', 'squash', 'corn', 'pear', 'watermelon', 'peach', 'melon', 'pineapple', 'mango', 'cabbage', 'sweet potato', 'ginger', 'herbs', 'basil', 'green beans', 'asparagus', 'cauliflower']],
  ['Pantry', ['chips', 'crackers', 'pasta', 'noodle', 'sauce', 'oil', 'vinegar', 'flour', 'sugar', 'salt', 'spice', 'ketchup', 'mustard', 'jelly', 'jam', 'honey', 'syrup', 'nuts', 'almond', 'popcorn', 'pretzel', 'bars', 'candy', 'chocolate', 'canned', 'beans', 'broth', 'stock', 'quinoa', 'lentil']],
];

// Whole words (with a plural s or es), so "rice" isn't ice and "steak" isn't tea.
// A word ending in * matches anything that starts with it.
const wordRe = (w: string) => w.endsWith('*') ? new RegExp(`\\b${w.slice(0, -1)}`) : new RegExp(`\\b${w}(s|es)?\\b`);

// A best guess at the aisle from the name, so the list and shopping mode can sort it.
// The shopper can change it.
export function guessCategory(name: string): string {
  const n = name.toLowerCase();
  for (const [cat, words] of KEYS) if (words.some((w) => wordRe(w).test(n))) return cat;
  return 'Other';
}

const clean = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, 60);

export type ExtraInput = { c?: string; p?: number; qty?: number; every?: boolean };

// Add an item. Returns null for an empty name or a price that can't be right. Adding a name
// that's already there (any capitals) adds to its count instead of a second line.
export function addExtra(d: AppState, name: string, o: ExtraInput = {}): Extra | null {
  const n = clean(name);
  if (!n) return null;
  if (o.p != null && !(Number.isFinite(o.p) && o.p > 0 && o.p <= 500)) return null;
  const qty = Math.max(1, Math.min(99, Math.round(o.qty ?? 1)));
  d.extras = d.extras ?? [];
  const same = d.extras.find((x) => x.n.toLowerCase() === n.toLowerCase());
  if (same) {
    same.qty = Math.min(99, same.qty + qty);
    if (o.p != null) same.p = Math.round(o.p * 100) / 100;
    if (o.every) same.every = 1;
    return same;
  }
  const x: Extra = { id: `x${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, n, c: o.c && EXTRA_CATS.includes(o.c) ? o.c : guessCategory(n), qty };
  if (o.p != null) x.p = Math.round(o.p * 100) / 100;
  if (o.every) x.every = 1;
  d.extras.push(x);
  return x;
}

export function removeExtra(d: AppState, id: string): void {
  d.extras = (d.extras ?? []).filter((x) => x.id !== id);
}

export function editExtra(d: AppState, id: string, ch: Partial<Pick<Extra, 'n' | 'c' | 'qty' | 'p' | 'every'>>): void {
  const x = (d.extras ?? []).find((e) => e.id === id);
  if (!x) return;
  if (ch.n != null && clean(ch.n)) x.n = clean(ch.n);
  if (ch.c != null && EXTRA_CATS.includes(ch.c)) x.c = ch.c;
  if (ch.qty != null) x.qty = Math.max(1, Math.min(99, Math.round(ch.qty)));
  if ('p' in ch) {
    if (ch.p != null && Number.isFinite(ch.p) && ch.p > 0 && ch.p <= 500) x.p = Math.round(ch.p * 100) / 100;
    else delete x.p;
  }
  if ('every' in ch) { if (ch.every) x.every = 1; else delete x.every; }
}

export function toggleExtraGot(d: AppState, id: string): void {
  const x = (d.extras ?? []).find((e) => e.id === id);
  if (!x) return;
  if (x.got) delete x.got; else x.got = 1;
}

// What your own items add to the week, counting only the ones with a price.
export function extrasCost(s: AppState): { total: number; priced: number; unpriced: number } {
  let total = 0, priced = 0, unpriced = 0;
  for (const x of s.extras ?? []) {
    if (x.p != null) { total += x.p * x.qty; priced++; } else unpriced++;
  }
  return { total: Math.round(total * 100) / 100, priced, unpriced };
}

// At the start of a new week: one-off items leave the list, every-week items come back unticked.
export function rollExtras(d: AppState): void {
  d.extras = (d.extras ?? []).filter((x) => x.every).map((x) => { const y = { ...x }; delete y.got; return y; });
}

export const extraLabel = (x: Extra) => `${x.qty > 1 ? `${x.qty} × ` : ''}${x.n}`;
