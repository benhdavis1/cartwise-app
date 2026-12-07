// Nationwide place search parsing, the weekly reminder timing, one-tap new week, and favorites.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RECIPES } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { hasLocation, hasNotifications, scheduleWeekly, whereAmI } from '../src/lib/device';
import { geocodeUrl, isZip, parsePlaces, RADII, shortLabel, storesQuery } from '../src/lib/location';
import { eligible, plan } from '../src/lib/planner';
import { lastReminderTime, reminderLabel, timeLabel, weekDue } from '../src/lib/reminder';
import type { AppState } from '../src/lib/types';
import { startNewWeek } from '../src/lib/weeks';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('a 5-digit ZIP is searched as a postal code, anything else as text', () => {
  assert.ok(isZip('59801') && isZip(' 78704-1234 ') && !isZip('Boise, ID') && !isZip('5980'));
  assert.match(geocodeUrl('59801'), /postalcode=59801/);
  assert.match(geocodeUrl('78704-1234'), /postalcode=78704(&|$)/);
  assert.match(geocodeUrl('Boise, ID'), /q=Boise%2C%20ID/);
  assert.match(geocodeUrl('Boise, ID'), /countrycodes=us/);
});

test('place labels read like "Missoula, MT 59801" and repeats are dropped', () => {
  const row = (lat: string, extra: object) => ({ lat, lon: '-114', name: '59801', display_name: 'x', address: { city: 'Missoula', state: 'Montana', 'ISO3166-2-lvl4': 'US-MT', postcode: '59801', ...extra } });
  const out = parsePlaces([row('46.8', {}), row('46.81', {}), { lat: 'nope', lon: '1' }], '59801');
  assert.equal(out.length, 1);
  assert.equal(out[0].label, 'Missoula, MT 59801');
  assert.equal(shortLabel({ name: 'Marfa', address: { town: 'Marfa', state: 'Texas', 'ISO3166-2-lvl4': 'US-TX' } }), 'Marfa, TX');
  assert.equal(shortLabel({ name: 'x', address: { county: 'Presidio County', state: 'Texas' } }), 'Presidio County, Texas');
});

test('store search widens to about 19 miles and includes big-box grocery stores', () => {
  assert.deepEqual(RADII, [6000, 15000, 30000]);
  const q = storesQuery(30, -97, 30000);
  assert.match(q, /"shop"="supermarket"\]\(around:30000,30,-97\)/);
  assert.match(q, /Walmart\|Target/);
  assert.match(q, /Costco/);
});

test('without the phone packages, location and reminders report missing instead of crashing', async (t: any) => {
  if (hasLocation() || hasNotifications()) return t.skip('phone packages are installed here');
  assert.equal(hasLocation(), false);
  assert.equal(hasNotifications(), false);
  assert.deepEqual(await whereAmI(), { ok: false, why: 'missing' });
  assert.deepEqual(await scheduleWeekly({ on: true, day: 1, hour: 17, minute: 0 }), { ok: false, why: 'missing' });
});

test('reminder times and labels', () => {
  assert.equal(timeLabel(17, 0), '5:00 PM');
  assert.equal(timeLabel(0, 30), '12:30 AM');
  assert.equal(timeLabel(12, 0), '12:00 PM');
  assert.equal(reminderLabel({ on: true, day: 1, hour: 9, minute: 30 }), 'Sundays at 9:30 AM');
  // Wednesday Dec 9, 2026, 10:00 local. Last Sunday 5 PM reminder = Dec 6.
  const now = new Date(2026, 11, 9, 10, 0);
  const t = lastReminderTime({ on: true, day: 1, hour: 17, minute: 0 }, now);
  assert.equal(t.getDate(), 6);
  assert.equal(t.getHours(), 17);
  // Same day, before the time: a week back.
  const sun = new Date(2026, 11, 13, 9, 0);
  assert.equal(lastReminderTime({ on: true, day: 1, hour: 17, minute: 0 }, sun).getDate(), 6);
  assert.equal(lastReminderTime({ on: true, day: 1, hour: 17, minute: 0 }, new Date(2026, 11, 13, 17, 5)).getDate(), 13);
});

test('a new week is due after the reminder time passes, or after 7 days with no reminder', () => {
  const r = { on: true, day: 1, hour: 17, minute: 0 };
  const start = new Date(2026, 11, 6, 18, 0).toISOString(); // Sunday 6 PM, just after a reminder
  assert.equal(weekDue({ weekStart: start, reminder: r }, new Date(2026, 11, 10, 12)), false);
  assert.equal(weekDue({ weekStart: start, reminder: r }, new Date(2026, 11, 13, 16, 59)), false);
  assert.equal(weekDue({ weekStart: start, reminder: r }, new Date(2026, 11, 13, 17, 1)), true);
  const off = { ...r, on: false };
  assert.equal(weekDue({ weekStart: start, reminder: off }, new Date(2026, 11, 12, 12)), false);
  assert.equal(weekDue({ weekStart: start, reminder: off }, new Date(2026, 11, 13, 18, 1)), true);
  assert.equal(weekDue({ weekStart: undefined, reminder: r }, new Date()), false);
});

test('one tap starts the new week: saves the old one, keeps staples, can repeat meals', () => {
  const s = sample();
  s.staples = { milk: 1 };
  s.got = { milk: 1, eggs: 1 };
  const r = plan(s);
  assert.ok(r.ok);
  const now = new Date(2026, 11, 13, 17, 5);
  const fresh: AppState = JSON.parse(JSON.stringify(s));
  startNewWeek(fresh, r, 'fresh', now);
  assert.equal(fresh.weeks.length, 1);
  assert.equal(fresh.weekStart, now.toISOString());
  assert.deepEqual(fresh.got, {});
  assert.deepEqual(fresh.locks, {});
  assert.equal(fresh.staples.milk, 1);
  assert.equal(weekDue(fresh, new Date(2026, 11, 14)), false);

  const same: AppState = JSON.parse(JSON.stringify(s));
  startNewWeek(same, r, 'same', now);
  assert.ok(Object.keys(same.locks).length > 0);
  const again = plan(same);
  assert.ok(again.ok && r.ok);
  if (again.ok && r.ok) assert.deepEqual(again.sch, r.sch);

  // No plan yet: still starts the week.
  const empty: AppState = JSON.parse(JSON.stringify(s));
  startNewWeek(empty, null, 'fresh', now);
  assert.equal(empty.weekStart, now.toISOString());
  assert.deepEqual(empty.got, {});
});

test('a favorite dinner is planned when the budget allows', () => {
  const s = sample();
  s.settings.budget = 400;
  const dinners = RECIPES.filter((x) => x.s === 'd' && eligible(x, s));
  const base = plan(s);
  assert.ok(base.ok);
  if (!base.ok) return;
  const used = new Set(base.sch.map((row) => row.d));
  const fav = dinners.find((x) => !used.has(x.id));
  assert.ok(fav, 'some dinner is not planned by default');
  s.fav = { [fav!.id]: 1 };
  const withFav = plan(s);
  assert.ok(withFav.ok);
  if (withFav.ok) assert.ok(withFav.sch.some((row) => row.d === fav!.id));
});
