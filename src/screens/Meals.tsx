import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { IT, RC, RECIPES, SLOTS, type Slot } from '../data/catalog';
import { EAT_OUT, eligible, ingr, isLeftover } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, H2, Note, Seg } from '../components/ui';
import { Switch } from 'react-native';
import { C } from '../components/theme';
import { SaleDinners } from './SaleDinners';
import { UseItUpCard } from './Pantry';
import { Fold } from './Setup';
import { Screen } from './parts';
import { dayDate, planDay } from '../lib/today';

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
  const today = planDay(state.weekStart, state.settings.days);

  return (
    <Screen sub="Meals">
      <Note style={{ fontSize: 14, marginBottom: 4 }}>
        Tap a meal to see how to make it, swap it for another, or mark it as eating out.
      </Note>
      {lockCount > 0 && (
        <Btn kind="ghost" small label={`Clear my ${lockCount} picks`} onPress={() => update((d) => { d.locks = {}; })} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
      )}
      {result.sch.map((row, d) => (
        <View key={d}>
          <H2>{DAY[d]}{state.weekStart ? ` · ${dayDate(state.weekStart, d)}` : ''}{today === d ? '  · Today' : ''}</H2>
          <Card style={{ paddingVertical: 6 }}>
            {(Object.keys(row) as Slot[]).map((s, i) => {
              const id = row[s];
              const key = `${d}${s}`;
              const r = id ? RC[id] : null;
              const out = state.locks[key] === EAT_OUT;
              const locked = !!state.locks[key] && !out;
              const left = isLeftover(d, s, state) && r != null;
              const fav = !!(r && state.fav?.[r.id]);
              return (
                <View key={s} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line, paddingVertical: 10 }}>
                  <Pressable onPress={() => { setOpen(open === key ? null : key); setPicking(null); }}>
                    <Text style={{ color: C.mute, fontSize: 12, fontWeight: '700' }}>
                      {SLOT_NAME[s].toUpperCase()}{locked ? '  · YOUR PICK' : ''}{out ? '  · OUT' : ''}{left ? '  · LEFTOVERS' : ''}{fav ? '  · ★' : ''}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '600', marginTop: 2, color: out ? C.mute : C.ink }}>{out ? 'Eating out or skipping' : r ? r.n : 'Nothing fits'}</Text>
                    {out ? <Note>Nothing to cook or buy for this one.</Note> : r ? <Note>{left ? `From ${DAY[d - 1]}'s dinner: cook double that night. Just reheat.` : r.t ? `${r.t} min` : 'No cooking'}</Note> : null}
                  </Pressable>
                  {open === key && out && (
                    <Btn small kind="ghost" label="Plan a meal here again" style={{ alignSelf: 'flex-start', marginTop: 8 }} onPress={() => update((x) => { delete x.locks[key]; })} />
                  )}
                  {open === key && r && (
                    <View style={{ marginTop: 8 }}>
                      <Text style={{ lineHeight: 20 }}>{r.how}</Text>
                      <Note style={{ marginTop: 6 }}>Uses: {ingr(r, state).map(([iid]) => IT[iid].n.toLowerCase()).join(', ')}</Note>
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                        <Btn small kind="ghost" label="Swap this meal" onPress={() => setPicking(picking === key ? null : key)} />
                        <Btn small kind="ghost" label={fav ? '★ Favorite' : '☆ Favorite'} onPress={() => update((x) => { x.fav = x.fav ?? {}; if (x.fav[r.id]) delete x.fav[r.id]; else x.fav[r.id] = 1; })} />
                        <Btn small kind="ghost" label="Eating out" onPress={() => { update((x) => { x.locks[key] = EAT_OUT; }); setPicking(null); }} />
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
      <H2>Cook less, save more</H2>
      <Fold
        title="Leftovers nights"
        sub={(state.settings.leftNights ?? 0) ? `${state.settings.leftNights} night${state.settings.leftNights === 1 ? '' : 's'} a week of last night's dinner` : 'Off. Cook once, eat twice.'}
      >
        <Note style={{ marginBottom: 10 }}>Leftovers nights repeat the night before's dinner, cooked double, so the list stays about the same and you cook less.</Note>
        <Seg options={[[0, 'None'], [1, '1 night'], [2, '2 nights'], [3, '3 nights']]} value={state.settings.leftNights ?? 0} onChange={(v) => update((x) => { x.settings.leftNights = v; })} />
        {!!state.settings.meals.l && !!state.settings.meals.d && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
            <Text style={{ flex: 1, fontWeight: '600' }}>Lunch is last night's dinner</Text>
            <Switch value={!!state.settings.lunchLeft} onValueChange={(v) => update((x) => { x.settings.lunchLeft = v; })} trackColor={{ true: C.g }} />
          </View>
        )}
      </Fold>
      <UseItUpCard />
      <SaleDinners />
    </Screen>
  );
}
