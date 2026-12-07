// The list as a text message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IT } from '../src/data/catalog';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../src/data/sample';
import { defaultState } from '../src/lib/defaults';
import { addExtra } from '../src/lib/extras';
import { plan } from '../src/lib/planner';
import { listText } from '../src/lib/shareList';
import type { AppState } from '../src/lib/types';

const sample = (): AppState => ({ ...defaultState(), place: SAMPLE_PLACE, stores: SAMPLE_STORES, onboarded: true });

test('the text lists every item to buy, by store, with tick boxes and own items', () => {
  const s = sample();
  addExtra(s, 'Paper towels', { p: 6 });
  let r = plan(s);
  if (!r.ok) throw new Error(r.msg);
  const first = r.lines.find((l) => !l.have)!;
  s.got[first.iid] = 1;
  r = plan(s);
  if (!r.ok) throw new Error(r.msg);
  const t = listText(s, r);
  assert.match(t, /^Grocery list, about \$\d+\.\d\d/);
  for (const sid of r.rt.order) {
    const st = s.stores.find((x) => x.id === sid)!;
    if (r.lines.some((l) => !l.have && l.sid === sid)) assert.ok(t.includes(st.name.toUpperCase()), st.name);
  }
  for (const l of r.lines.filter((x) => !x.have)) assert.ok(t.includes(IT[l.iid].n), IT[l.iid].n);
  assert.ok(t.includes(`✓ ${first.pk > 1 ? `${first.pk} × ` : ''}${IT[first.iid].n}`));
  assert.ok(t.includes('ANY STORE\n☐ Paper towels'));
  assert.ok(t.trim().endsWith('Made with Cartwise'));
});
