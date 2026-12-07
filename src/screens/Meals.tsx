import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { IT, RC, RECIPES, SLOTS, type Slot } from '../data/catalog';
import { eligible, ingr } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, H2, Note } from '../components/ui';
import { C } from '../components/theme';
import { SaleDinners } from './SaleDinners';
import { UseItUpCard } from './Pantry';
import { Screen } from './parts';

const DAY = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7', 'Day 8', 'Day 9', 'Day 10', 'Day 11', 'Day 12', 'Day 13', 'Day 14'];
const SLOT_NAME = Object.fromEntries(SLOTS) as Record<Slot, string>;

export function Meals() {
  const { state, result, update } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [picking, setPicking] = useState<string | null>(null);

  if (!result || !result.ok)
    return (
      <Screen sub="Meals">
        <Card><Note style={{ fontSize: 14 }}>{result && !result.ok ? result.msg : 'Set up a location first.'}</Note></Card>
      </Screen>
    );

  const lockCount = Object.keys(state.locks).length;

  return (
    <Screen sub="Meals">
      <Note style={{ fontSize: 13, marginBottom: 4 }}>
        Cartwise picks meals that fit your budget and repeats a few so ingredients get used up. Tap a meal to see how to make it or swap it.
      </Note>
      <View style={{ marginTop: 10 }}>
        <UseItUpCard />
        <SaleDinners />
      </View>
      {lockCount > 0 && (
        <Btn kind="ghost" small label={`Clear my ${lockCount} picks`} onPress={() => update((d) => { d.locks = {}; })} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
      )}
      {result.sch.map((row, d) => (
        <View key={d}>
          <H2>{DAY[d]}</H2>
          <Card style={{ paddingVertical: 6 }}>
            {(Object.keys(row) as Slot[]).map((s, i) => {
              const id = row[s];
              const key = `${d}${s}`;
              const r = id ? RC[id] : null;
              const locked = !!state.locks[key];
              return (
                <View key={s} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line, paddingVertical: 10 }}>
                  <Pressable onPress={() => { setOpen(open === key ? null : key); setPicking(null); }}>
                    <Text style={{ color: C.mute, fontSize: 12, fontWeight: '700' }}>
                      {SLOT_NAME[s].toUpperCase()}{locked ? '  · YOUR PICK' : ''}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '600', marginTop: 2 }}>{r ? r.n : 'Nothing fits'}</Text>
                    {r ? <Note>{r.t ? `${r.t} min` : 'No cooking'}</Note> : null}
                  </Pressable>
                  {open === key && r && (
                    <View style={{ marginTop: 8 }}>
                      <Text style={{ lineHeight: 20 }}>{r.how}</Text>
                      <Note style={{ marginTop: 6 }}>Uses: {ingr(r, state).map(([iid]) => IT[iid].n.toLowerCase()).join(', ')}</Note>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                        <Btn small kind="ghost" label="Swap this meal" onPress={() => setPicking(picking === key ? null : key)} />
                        {locked && <Btn small kind="ghost" label="Let Cartwise pick" onPress={() => update((x) => { delete x.locks[key]; })} />}
                      </View>
                      {picking === key && (
                        <View style={{ marginTop: 8 }}>
                          {RECIPES.filter((x) => x.s === s && x.id !== r.id && eligible(x, state)).map((x) => (
                            <Pressable
                              key={x.id}
                              onPress={() => { update((dd) => { dd.locks[key] = x.id; }); setPicking(null); }}
                              style={({ pressed }) => ({ paddingVertical: 9, paddingHorizontal: 10, borderRadius: 10, backgroundColor: pressed ? C.gl : C.bg, marginBottom: 6 })}
                            >
                              <Text style={{ fontWeight: '600' }}>{x.n}</Text>
                              <Note>{x.t ? `${x.t} min` : 'No cooking'}</Note>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              );
            })}
          </Card>
        </View>
      ))}
    </Screen>
  );
}
