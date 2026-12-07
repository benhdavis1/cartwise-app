// Home's "Today" card: what's on the plan today, how to make it, and tomorrow's dinner.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { IT, RC, SLOTS, type Slot } from '../data/catalog';
import { EAT_OUT, ingr, isLeftover } from '../lib/planner';
import { useNav } from '../lib/nav';
import { useApp } from '../lib/state';
import { dayDate, planDay } from '../lib/today';
import { Btn, Card, Note } from '../components/ui';
import { C } from '../components/theme';

const SLOT_NAME = Object.fromEntries(SLOTS) as Record<Slot, string>;

export function TodayCard() {
  const { state, result } = useApp();
  const { go } = useNav();
  const [open, setOpen] = useState<Slot | null>(null);
  if (!result || !result.ok) return null;
  const d = planDay(state.weekStart, state.settings.days);
  if (d == null) return null;
  const row = result.sch[d] ?? {};
  const outs = (SLOTS.map(([s]) => s) as Slot[]).filter((s) => s in row && state.locks[`${d}${s}`] === EAT_OUT);
  const slots = (SLOTS.map(([s]) => s) as Slot[]).filter((s) => row[s]);
  if (!slots.length && !outs.length) return null;
  const tmr = result.sch[d + 1]?.d;
  const tmrLeft = tmr && isLeftover(d + 1, 'd', state);
  return (
    <Card>
      <Text style={{ color: C.mute, fontSize: 12, fontWeight: '800' }}>TODAY · DAY {d + 1}{state.weekStart ? ` · ${dayDate(state.weekStart, d).toUpperCase()}` : ''}</Text>
      {slots.map((s) => {
        const r = RC[row[s] as string];
        if (!r) return null;
        const left = isLeftover(d, s, state);
        const isOpen = open === s;
        return (
          <View key={s} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10, marginTop: 6 }}>
            <Pressable onPress={() => setOpen(isOpen ? null : s)} accessibilityLabel={`${SLOT_NAME[s]}: ${r.n}. Tap for how to make it.`}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ width: 74, color: C.mute, fontWeight: '700', fontSize: 13 }}>{SLOT_NAME[s]}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600', fontSize: 15 }}>{r.n}</Text>
                  <Note>{left ? 'Leftovers: just reheat' : r.t ? `${r.t} min` : 'No cooking'}</Note>
                </View>
                <Text style={{ color: C.g, fontWeight: '700' }}>{isOpen ? 'Hide' : 'How'}</Text>
              </View>
            </Pressable>
            {isOpen && (
              <View style={{ marginTop: 8, marginLeft: 82 }}>
                <Text style={{ lineHeight: 20 }}>{left ? "Reheat what's left from last night's dinner." : r.how}</Text>
                <Note style={{ marginTop: 6 }}>Uses: {ingr(r, state).map(([iid]) => IT[iid].n.toLowerCase()).join(', ')}</Note>
              </View>
            )}
          </View>
        );
      })}
      {outs.length > 0 && <Note style={{ marginTop: 6 }}>Eating out: {outs.map((s) => SLOT_NAME[s].toLowerCase()).join(' and ')}.</Note>}
      {tmr && RC[tmr] && (
        <Note style={{ marginTop: 6 }}>
          Tomorrow's dinner: {RC[tmr].n}{tmrLeft ? ' (leftovers, so cook tonight\'s dinner double)' : ''}.
        </Note>
      )}
      <Btn small kind="ghost" label="All meals" onPress={() => go('meals')} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
    </Card>
  );
}
