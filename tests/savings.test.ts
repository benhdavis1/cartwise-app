// The savings report: sales, pantry and the store split, banked week by week.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { plan } from '../src/lib/planner';
import { planSavings, savedTotal, savingsReport } from '../src/lib/savings';
import type { AppState } from '../src/lib/types';
import { closeWeek } from '../src/lib/weeks';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true, weekStart: '2026-12-06T12:00:00.000Z' });

test('pantry food the meals use counts as saved, at the price it would cost', () => {
  const s = sample();
  const a = plan(s);
  if (!a.ok) throw new Error(a.msg);
  const eggs = a.lines.find((l) => l.iid === 'eggs');
  assert.ok(eggs, 'plan uses eggs');
  s.pantry.eggs = 6;
  const b = plan(s);
  if (!b.ok) throw new Error(b.msg);
  const sv = planSavings(b);
  const line = b.lines.find((l) => l.iid === 'eggs')!;
  assert.ok(Math.abs(sv.pantry - Math.round((line.fromPantry ?? 0) * (line.pr.p / line.pr.u) * 100) / 100) < 0.02);
  assert.ok(sv.pantry > 0);
});

test('sale savings are regular minus sale price per pack', () => {
  const s = sample();
  const r = plan(s);
  if (!r.ok) throw new Error(r.msg);
  const l = r.lines.find((x) => !x.have)!;
  l.pr = { ...l.pr, sale: l.pr.p + 1 };
  assert.equal(planSavings(r).sale, l.pk);
});

test('closing weeks banks savings into the month and the running total', () => {
  const s = sample();
  s.pantry.eggs = 6;
  const r1 = plan(s);
  if (!r1.ok) throw new Error(r1.msg);
  const w1 = savedTotal(planSavings(r1));
  closeWeek(s, r1, new Date(2026, 11, 7));
  assert.equal(s.lifetime?.weeks, 1);
  assert.equal(savedTotal(s.weeks[0].saved!), w1);
  const r2 = plan(s);
  const rp = savingsReport(s, r2, new Date(2026, 11, 9));
  assert.equal(rp.weeks, 2);
  assert.equal(savedTotal(rp.ever), Math.round((w1 + savedTotal(rp.week)) * 100) / 100);
  assert.equal(savedTotal(rp.month), savedTotal(rp.ever));
  assert.equal(rp.under.weeks, 1);
  // A new month starts the month at this week only; the running total keeps going.
  const jan = savingsReport(s, r2, new Date(2027, 0, 3));
  assert.equal(savedTotal(jan.month), savedTotal(jan.week));
  assert.equal(savedTotal(jan.ever), savedTotal(rp.ever));
});

test('no plan means nothing saved, not an error', () => {
  const rp = savingsReport(sample(), null);
  assert.equal(savedTotal(rp.week), 0);
  assert.equal(rp.weeks, 1);
});
