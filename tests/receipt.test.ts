// Receipt reading: Jewel-Osco and Trader Joe's style receipts as Live Text copies them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { priceOf } from '../src/lib/planner';
import { applyReceipt, matchItem, packPrice, parseReceipt, storesForReceipt } from '../src/lib/receipt';

const JEWEL = `JEWEL-OSCO
1220 S ELMHURST RD
STORE 3189 (847) 555-0100
SIG LARGE EGGS 12CT          3.49 B
   Card Savings              1.00-
LUCERNE 2% MILK GAL          3.99 B
2 @ 1.25
SIG BLACK BEANS 15OZ         2.50 B
BANANAS
  1.62 lb @ 0.59 /lb         0.96 B
GROUND BEEF 80/20           6.49 B
PEANUT BUTTER CREAMY        3.29 B
SIG SALTED BUTTER 1LB        4.99 B
PAPER TOWELS 6RL             8.99 T
TAX                          0.72
**** BALANCE                33.42
VISA                        33.42
CHANGE                       0.00
TOTAL SAVINGS                1.00`;

const TJS = `TRADER JOE'S
1840 N Clybourn Ave
Chicago IL 60614
ORGANIC BANANA EACH          0.29
ORGANIC BANANA EACH          0.29
GREEK YOGURT PLAIN NONFAT    4.99
2 @ 2.29
MARINARA SAUCE               4.58
SPAGHETTI                    0.99
FROZEN MIXED BERRIES         3.49
SALSA AUTENTICA              2.99
SUBTOTAL                    17.62
TOTAL                       17.62
Items in Transaction: 8
Balance to pay $17.62
VISA $17.62`;

test('Jewel receipt: lines, savings, weight, quantity and total', () => {
  const r = parseReceipt(JEWEL);
  assert.equal(r.chain, 'jewel');
  assert.equal(r.total, 33.42);
  const by = (iid: string) => r.lines.find((l) => l.iid === iid);
  assert.equal(by('eggs')?.price, 2.49, 'card savings come off the eggs');
  assert.equal(by('milk')?.price, 3.99);
  const beans = by('blackbeans')!;
  assert.equal(beans.qty, 2);
  assert.equal(packPrice(beans), 1.25);
  const ban = by('banana')!;
  assert.equal(ban.perLb, 0.59);
  assert.equal(packPrice(ban), 0.59);
  assert.equal(by('pb')?.price, 3.29);
  assert.equal(by('butter')?.price, 4.99, 'salted butter, not peanut butter');
  assert.ok(r.lines.some((l) => /paper towels/i.test(l.name) && l.iid === null), 'non-food lines stay unmatched');
  assert.ok(!r.lines.some((l) => /tax|balance|visa|change|savings/i.test(l.name)));
});

test("Trader Joe's receipt: balance to pay and quantities", () => {
  const r = parseReceipt(TJS);
  assert.equal(r.chain, 'tj');
  assert.equal(r.total, 17.62);
  const ids = r.lines.map((l) => l.iid);
  assert.deepEqual(ids, ['banana', 'banana', 'yogurt', 'marinara', 'spaghetti', 'berries', 'salsa']);
  const mar = r.lines.find((l) => l.iid === 'marinara')!;
  assert.equal(mar.qty, 2);
  assert.equal(packPrice(mar), 2.29);
});

test('Live Text that read names first, then prices', () => {
  const r = parseReceipt(`TRADER JOE'S\nSPAGHETTI\nSALSA AUTENTICA\nHUMMUS\n0.99\n2.99\n3.49\nTOTAL 7.47`);
  assert.deepEqual(r.lines.map((l) => [l.iid, l.price]), [['spaghetti', 0.99], ['salsa', 2.99], ['hummus', 3.49]]);
  assert.equal(r.total, 7.47);
});

test('matching picks the specific item and leaves unsure lines alone', () => {
  assert.equal(matchItem('PEANUT BUTTER CREAMY'), 'pb');
  assert.equal(matchItem('SIG SALTED BUTTER'), 'butter');
  assert.equal(matchItem('DICED TOMATOES 14.5OZ'), 'dicedtom');
  assert.equal(matchItem('ROMA TOMATOES'), 'tomato');
  assert.equal(matchItem('TOMATO SOUP'), 'soup');
  assert.equal(matchItem('HONEY OATS GRANOLA'), 'granola');
  assert.equal(matchItem('OLD FASHIONED OATS'), 'oats');
  assert.equal(matchItem('ALMOND MILK'), null);
  assert.equal(matchItem('CHKN BREAST BNLS'), 'chicken');
  assert.equal(matchItem('CHICKEN THIGHS BNLS'), 'thighs');
  assert.equal(matchItem('DISH SOAP'), null);
});

test('saving a receipt sets your prices at that store and logs the trip', () => {
  const s = { ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true };
  const sid = s.stores[0].id;
  const r = parseReceipt(JEWEL);
  const out = applyReceipt(s, sid, r.lines, r.total, new Date('2026-12-07T18:00:00Z'));
  assert.equal(out.trip, 33.42);
  assert.equal(s.trips[0].amount, 33.42);
  assert.equal(s.userPrices[sid].eggs, 2.49);
  assert.equal(s.userPrices[sid].blackbeans, 1.25);
  assert.ok(out.prices >= 6);
  const p = priceOf(s.stores[0], 'eggs', s);
  assert.equal(p.p, 2.49);
  assert.equal(p.kind, 'yours');
  assert.equal(s.priceLog.eggs[0].p, 2.49);
});

test('stores of the receipt chain come first', () => {
  const s = { ...defaultState(), stores: [
    { id: 'a', name: 'ALDI', lat: 0, lng: 0, chain: 'aldi' },
    { id: 'j', name: 'Jewel-Osco', lat: 0, lng: 0, chain: 'jewel' },
  ] };
  assert.deepEqual(storesForReceipt(s, 'jewel'), ['j', 'a']);
});

test('a quantity line after its item works too', () => {
  const r = parseReceipt(`MARINARA SAUCE  4.58\n  2 @ 2.29\nSPAGHETTI  0.99\nTOTAL 5.57`);
  assert.equal(r.lines[0].qty, 2);
  assert.equal(r.lines[1].qty, 1);
});

test('nothing useful in the text gives no lines', () => {
  const r = parseReceipt('hello\nthis is not a receipt');
  assert.deepEqual(r.lines, []);
  assert.equal(r.total, null);
});
