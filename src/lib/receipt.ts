// Receipt reading: turns the text of a grocery receipt (copied from a photo with the iPhone's
// Live Text, or scanned straight into the box) into lines with prices, guesses which Cartwise
// item each line is, and saves the confirmed ones as your prices for that store.
// Nothing leaves the phone: the iPhone reads the picture, and this only reads the text.
import { IT } from '../data/catalog';
import { addTrip } from './budget';
import { recordPrice } from './prices';
import type { AppState } from './types';

export type ReceiptLine = {
  raw: string;
  name: string; // cleaned item text from the receipt
  price: number; // what the line cost, after any savings printed under it
  qty: number; // how many, when the receipt says "2 @ 1.99"
  lb?: number; // weight, when sold by the pound
  perLb?: number;
  iid: string | null; // best guess at the Cartwise item, or null
};

export type Receipt = { lines: ReceiptLine[]; total: number | null; chain: 'jewel' | 'tj' | null };

const MONEY = /\$?\s?(\d{1,4}[.,]\d{2})\s*(-)?\s*(?:[A-Z]{1,2}|\*)?\s*$/i;
const NEG = /(?:^|\s)-\s?\$?\d{1,4}[.,]\d{2}|\d[.,]\d{2}\s*-\s*(?:[A-Z]{1,2})?\s*$/;
const WEIGHT = /(\d+(?:[.,]\d+)?)\s*lbs?\s*@\s*\$?\s?(\d+[.,]\d{2})\s*\/\s*lbs?/i;
const QTY = /^(\d{1,2})\s*@\s*\$?\s?(\d+[.,]\d{2})(?:\s*(?:ea(?:ch)?)?)?/i;
const TOTAL_WORDS = /^\W*(?:\*+\s*)?(balance(?:\s+to\s+pay)?|total|amount\s+due|grand\s+total)\b/i;
const SKIP = /\b(sub-?total|tax|change|cash|visa|master\s?card|mastercard|amex|discover|debit|credit|tender|payment|approved|auth|acct|account|card\s*#|ref\b|trans|terminal|thank|items?\s+(?:sold|in)|store\s*#|cashier|receipt|member|rewards|points|you\s+saved|total\s+savings|savings\s+total|price\s+you\s+pay|regular\s+price|www\.|\.com|survey|feedback|tel\b|phone)/i;
const DISCOUNT_WORDS = /\b(savings?|sc|cpn|coupon|disc(?:ount)?|promo|club|card\s+sav|member\s+sav|deal|bonus|for\s+u|just\s+for)\b/i;

const num = (s: string) => parseFloat(s.replace(',', '.'));
const r2 = (v: number) => Math.round(v * 100) / 100;

export function detectChain(text: string): Receipt['chain'] {
  if (/jewel|osco/i.test(text)) return 'jewel';
  if (/trader\s*joe/i.test(text)) return 'tj';
  return null;
}

function cleanName(s: string): string {
  return s
    .replace(MONEY, '')
    .replace(/^\s*\d{4,}\s+/, '') // item codes
    .replace(/\s+\d{6,}\s*/g, ' ')
    .replace(/\b(?:sc|bc|ns)\b\s*$/i, '')
    .replace(/[*#]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const looksLikeName = (s: string) => /[a-z]{2,}/i.test(s) && !SKIP.test(s) && !TOTAL_WORDS.test(s) && !/^\d[\d\s/:-]*$/.test(s);

// Read receipt text into item lines and a total.
export function parseReceipt(text: string): Receipt {
  const rows = text.split(/\r?\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const chain = detectChain(text);
  const lines: ReceiptLine[] = [];
  let total: number | null = null, totalRank = 0;
  let pendingName: string | null = null; // a name line still waiting for its price
  let pendingMod: { qty?: number; each?: number; lb?: number; perLb?: number } | null = null;
  let lastWasItem = false;

  const push = (name: string, price: number, raw: string) => {
    const l: ReceiptLine = { raw, name, price: r2(price), qty: 1, iid: null };
    if (pendingMod) { if (fits(l.price, pendingMod)) applyMod(l, pendingMod); pendingMod = null; }
    l.iid = matchItem(l.name);
    lines.push(l);
    lastWasItem = true;
  };

  for (const row of rows) {
    const t = TOTAL_WORDS.exec(row);
    if (t && !/sub/i.test(row) && !/sav/i.test(row)) {
      const m = MONEY.exec(row);
      const rank = /balance/i.test(t[1]) ? 3 : /due/i.test(t[1]) ? 2 : 1;
      if (m && rank >= totalRank) { total = num(m[1]); totalRank = rank; }
      pendingName = null; lastWasItem = false;
      continue;
    }

    const w = WEIGHT.exec(row), q = QTY.exec(row);
    if (w || q) {
      const mod = w ? { lb: num(w[1]), perLb: num(w[2]) } : { qty: parseInt(q![1], 10), each: num(q![2]) };
      const rest = row.replace(w ? WEIGHT : QTY, ' ');
      const m = MONEY.exec(rest);
      const restName = cleanName(rest.replace(MONEY, ''));
      if (m && looksLikeName(restName)) { pendingMod = mod; push(restName, num(m[1]), row); pendingName = null; continue; }
      if (m && pendingName) { pendingMod = mod; push(pendingName, num(m[1]), row); pendingName = null; continue; }
      // A "2 @ 1.25" line belongs to the item next to it whose price it adds up to.
      const last = lastWasItem ? lines[lines.length - 1] : null;
      if (last && fits(m ? num(m[1]) : last.price, mod) && (!m || Math.abs(num(m[1]) - last.price) < 0.02)) { applyMod(last, mod); continue; }
      pendingMod = mod;
      continue;
    }

    if (SKIP.test(row)) { lastWasItem = false; continue; }

    const m = MONEY.exec(row);
    const negative = NEG.test(row) || (m && m[2] === '-');
    if (m && negative) {
      // Savings printed under an item come off that item.
      if (lines.length && (DISCOUNT_WORDS.test(row) || lastWasItem)) {
        const last = lines[lines.length - 1];
        last.price = r2(Math.max(0, last.price - num(m[1])));
      }
      continue;
    }
    if (m) {
      const name = cleanName(row);
      if (looksLikeName(name)) { push(name, num(m[1]), row); pendingName = null; continue; }
      if (pendingName) { push(pendingName, num(m[1]), row); pendingName = null; continue; }
      lastWasItem = false;
      continue;
    }
    const name = cleanName(row);
    if (looksLikeName(name) && !/^(jewel|osco|trader|joe)/i.test(name)) pendingName = name;
    lastWasItem = false;
  }

  // Live Text sometimes reads the names column, then the prices column. If most names came
  // without prices, pair them up in order.
  if (lines.length < 2) {
    const paired = pairColumns(rows);
    if (paired.length > lines.length) {
      paired.forEach((l) => { l.iid = matchItem(l.name); });
      return { lines: paired, total, chain };
    }
  }
  return { lines, total, chain };
}

const fits = (price: number, mod: { qty?: number; each?: number; lb?: number; perLb?: number }) =>
  mod.qty && mod.each ? Math.abs(mod.qty * mod.each - price) <= 0.03 : mod.lb && mod.perLb ? Math.abs(mod.lb * mod.perLb - price) <= 0.05 : false;

function applyMod(l: ReceiptLine, mod: { qty?: number; each?: number; lb?: number; perLb?: number }) {
  if (mod.qty && mod.qty > 0) l.qty = mod.qty;
  if (mod.lb && mod.perLb) { l.lb = mod.lb; l.perLb = mod.perLb; }
}

function pairColumns(rows: string[]): ReceiptLine[] {
  const names: string[] = [], prices: number[] = [];
  let past = false;
  for (const row of rows) {
    if (TOTAL_WORDS.test(row) && !/sub/i.test(row)) past = true;
    if (past) continue;
    if (/^\$?\s?\d{1,4}[.,]\d{2}\s*[A-Z]{0,2}$/i.test(row)) prices.push(num(row.replace(/[^\d.,]/g, '')));
    else if (!SKIP.test(row) && looksLikeName(cleanName(row)) && !/^(jewel|osco|trader|joe)/i.test(row)) names.push(cleanName(row));
  }
  if (names.length < 2 || prices.length < 2 || Math.abs(names.length - prices.length) > 1) return [];
  const n = Math.min(names.length, prices.length);
  return Array.from({ length: n }, (_, i) => ({ raw: `${names[i]} ${prices[i].toFixed(2)}`, name: names[i], price: r2(prices[i]), qty: 1, iid: null }));
}

// ---------- matching receipt words to Cartwise items ----------
// Words as receipts print them, most specific first. Each alias's words must all appear.
const ALIASES: Record<string, string[]> = {
  eggs: ['large eggs', 'lg eggs', 'eggs lg', 'eggs large', 'egg', 'eggs'],
  milk: ['2% milk', 'milk 2%', 'reduced fat milk', 'rf milk', 'milk'],
  yogurt: ['greek yogurt', 'greek yog', 'grk yog', 'yogurt'],
  butter: ['salted butter', 'butter'],
  cheddar: ['shredded cheddar', 'shred cheddar', 'shred ched', 'cheddar', 'ched'],
  amcheese: ['american cheese', 'amer cheese', 'american singles', 'amer chs', 'american', 'singles'],
  stringcheese: ['string cheese', 'string chs', 'mozzarella string', 'string'],
  hummus: ['hummus'],
  banana: ['bananas', 'banana', 'ban'],
  apples: ['gala apples', 'apples gala', 'gala', 'apples', 'apple'],
  salad: ['romaine', 'salad mix', 'salad'],
  tomato: ['roma tomatoes', 'tomatoes roma', 'roma tomato', 'tomato roma', 'roma'],
  carrots: ['baby carrots', 'carrots baby', 'carrots', 'carrot'],
  broccoli: ['broccoli crown', 'broccoli', 'brocc'],
  potatoes: ['russet potatoes', 'potatoes russet', 'russet', 'potatoes', 'potato'],
  onions: ['yellow onions', 'onions yellow', 'yellow onion', 'onions', 'onion'],
  pepper: ['green bell pepper', 'green pepper', 'pepper green', 'bell pepper', 'peppers green'],
  chicken: ['chicken breast', 'chkn breast', 'chkn brst', 'chix breast', 'bnls breast', 'breast boneless'],
  thighs: ['chicken thighs', 'chicken thigh', 'chkn thigh', 'thighs'],
  beef: ['ground beef', 'grnd beef', 'gr beef', 'beef 80', '80/20'],
  turkey: ['turkey breast', 'sliced turkey', 'deli turkey', 'turkey'],
  salmon: ['salmon'],
  tuna: ['chunk light tuna', 'tuna'],
  bread: ['whole wheat bread', 'wheat bread', 'ww bread', 'whole wheat', 'bread'],
  buns: ['hamburger buns', 'hamburger bun', 'burger buns', 'buns'],
  tortillas: ['flour tortillas', 'flour tortilla', 'tortillas', 'tortilla'],
  oats: ['old fashioned oats', 'rolled oats', 'old fashioned', 'oats'],
  cereal: ['toasted oats cereal', 'toasted oats', 'cheerios', 'cereal'],
  granola: ['granola'],
  pancake: ['pancake mix', 'pancake', 'bisquick'],
  pb: ['peanut butter', 'pnut butter', 'pnt btr', 'creamy pb'],
  spaghetti: ['spaghetti', 'spaghet'],
  marinara: ['marinara', 'pasta sauce'],
  rice: ['long grain rice', 'white rice', 'long grain', 'rice'],
  blackbeans: ['black beans', 'black bean', 'blk beans', 'blk bean'],
  dicedtom: ['diced tomatoes', 'diced tomato', 'diced tom'],
  soup: ['tomato soup', 'tom soup', 'soup'],
  shells: ['taco shells', 'taco shell', 'hard shells'],
  salsa: ['salsa'],
  mayo: ['mayonnaise', 'mayo'],
  berries: ['mixed berries', 'berry medley', 'mixed berry', 'frozen berries', 'berries'],
  frozenveg: ['mixed vegetables', 'mixed veg', 'frozen vegetables', 'frozen veg', 'veg blend'],
};
// Words that rule an item out, so "peanut butter" isn't butter and "diced tomatoes" isn't Romas.
const NOT: Record<string, RegExp> = {
  butter: /peanut|pnut|pnt|almond|cookie/, eggs: /noodle|nog|roll|plant/, milk: /almond|oat|soy|chocolate|choc|coconut|cashew/,
  tomato: /diced|soup|sauce|paste|crushed|canned/, oats: /granola|honey|cereal|toasted|milk/, chicken: /thigh|soup|broth|nugget|stock/,
  rice: /cake|krisp|vinegar|noodle/, bread: /crumb|stick/, soup: /noodle|chicken/, cheddar: /cracker|goldfish/, turkey: /ground|bacon/,
  apples: /sauce|juice|pie/, carrots: /cake/, potatoes: /chip|frozen|fries|sweet/, onions: /green|ring|powder/, salsa: /chip/,
  berries: /fresh/, banana: /bread|chip/, beef: /broth|jerky/,
};

const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9%/ ]+/g, ' ').split(/\s+/).filter(Boolean);
const wordHit = (tokens: string[], w: string) =>
  tokens.some((t) => t === w || (t.startsWith(w) && w.length >= 3) || (w.length >= 4 && t.length >= 4 && w.startsWith(t)));

// The Cartwise item a receipt line most likely is, or null when nothing fits or two fit equally.
export function matchItem(name: string): string | null {
  const tokens = words(name);
  if (!tokens.length) return null;
  const low = name.toLowerCase();
  let best: string | null = null, bestScore = 0, tie = false;
  for (const [iid, al] of Object.entries(ALIASES)) {
    if (NOT[iid]?.test(low)) continue;
    for (const a of al) {
      const ws = a.split(' ');
      if (!ws.every((w) => wordHit(tokens, w))) continue;
      const score = ws.length * 10 + a.length; // more words, more specific
      if (score > bestScore) { best = iid; bestScore = score; tie = false; }
      else if (score === bestScore && best !== iid) tie = true;
      break; // aliases are most specific first
    }
  }
  return tie ? null : best;
}

// Pounds in one Cartwise pack, for items a receipt may price by the pound.
const LB_PER_PACK: Record<string, number> = { banana: 1, apples: 3, potatoes: 5, onions: 3, chicken: 1.25, thighs: 3, beef: 1, salmon: 1, pepper: 0.5, tomato: 0.25, broccoli: 0.75 };

// The price of one Cartwise-size pack, from a receipt line.
export function packPrice(l: Pick<ReceiptLine, 'price' | 'qty' | 'perLb' | 'iid'>): number | null {
  if (!l.iid || !IT[l.iid]) return null;
  if (l.perLb && LB_PER_PACK[l.iid]) return r2(l.perLb * LB_PER_PACK[l.iid]);
  if (!(l.price > 0)) return null;
  return r2(l.price / Math.max(1, l.qty));
}

export type Applied = { prices: number; trip: number | null };

// Save the confirmed lines as your prices at that store, and log the trip to the budget.
export function applyReceipt(d: AppState, sid: string, lines: ReceiptLine[], total: number | null, now = new Date()): Applied {
  const st = d.stores.find((s) => s.id === sid);
  const storeName = st?.name ?? 'Store';
  let prices = 0;
  const seen = new Set<string>();
  for (const l of lines) {
    const p = packPrice(l);
    if (!l.iid || p == null || !(p > 0) || p > 500 || seen.has(l.iid)) continue;
    seen.add(l.iid);
    d.userPrices[sid] = d.userPrices[sid] ?? {};
    d.userPrices[sid][l.iid] = p;
    recordPrice(d, l.iid, storeName, p, now);
    prices++;
  }
  const t = total != null && total > 0 ? addTrip(d, total, storeName, now) : null;
  return { prices, trip: t ? t.amount : null };
}

// Stores near you that match the receipt's chain, first.
export function storesForReceipt(s: Pick<AppState, 'stores'>, chain: Receipt['chain']): string[] {
  const key = chain === 'jewel' ? 'jewel' : chain === 'tj' ? 'tj' : null;
  const match = key ? s.stores.filter((x) => x.chain === key) : [];
  return [...match, ...s.stores.filter((x) => !match.includes(x))].map((x) => x.id);
}
