// Back up and restore: a round trip keeps everything, and bad pastes are refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { backupSummary, fromBackup, toBackup, withDefaults } from '../src/lib/backup';
import { addTrip } from '../src/lib/budget';
import { defaultState } from '../src/lib/defaults';
import { addExtra } from '../src/lib/extras';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true, weekStart: '2026-12-06T12:00:00.000Z' });

test('a backup restores to the same state, even with words around it', () => {
  const s = sample();
  s.pantry.eggs = 6;
  addExtra(s, 'Paper towels', { p: 6, every: true });
  addTrip(s, 82.5, 'Aldi');
  const text = `My note title\n${toBackup(s)}\n\nSent from my iPhone`;
  const r = fromBackup(text);
  if (!r.ok) throw new Error(r.why);
  assert.deepEqual(r.state, s);
  assert.match(backupSummary(r.state), /1 trip/);
});

test('bad pastes get a plain reason', () => {
  for (const t of ['', 'hello', '{not json}', '[1,2]', '{"a":1}', toBackup(sample()).slice(0, 200)]) {
    const r = fromBackup(t);
    assert.equal(r.ok, false, t.slice(0, 30));
    if (!r.ok) assert.ok(r.why.length > 10);
  }
});

test('an old backup without newer parts gets defaults filled in', () => {
  const old = { settings: { budget: 120 }, stores: [], onboarded: true } as unknown as Partial<AppState>;
  const s = withDefaults(old, new Date('2026-12-07T00:00:00Z'));
  assert.equal(s.settings.budget, 120);
  assert.equal(s.settings.adults, 2);
  assert.deepEqual(s.extras, []);
  assert.deepEqual(s.pantry, {});
  assert.equal(s.weekStart, '2026-12-07T00:00:00.000Z');
});
