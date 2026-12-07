// What's at home: edit the pantry, and meals that use it up.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { IT, ITEMS } from '../data/catalog';
import { packsLabel, planMeal, slotName, stepPantry, useItUp } from '../lib/pantry';
import { useApp } from '../lib/state';
import { Btn, Card, Chip, Note } from '../components/ui';
import { C } from '../components/theme';
import { CAT_ORDER } from './Setup';

const Round = ({ label, onPress, a11y }: { label: string; onPress: () => void; a11y: string }) => (
  <Pressable accessibilityLabel={a11y} onPress={onPress} hitSlop={6} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ fontSize: 18, fontWeight: '600' }}>{label}</Text>
  </Pressable>
);

export function PantryEdit() {
  const { state, update } = useApp();
  const [adding, setAdding] = useState(false);
  const ids = Object.keys(state.pantry ?? {}).filter((iid) => IT[iid]).sort((a, b) => IT[a].n.localeCompare(IT[b].n));
  return (
    <View>
      <Note>What's already at home. The plan uses it first, so you buy less. Cartwise also adds leftovers when you start a new week (the rest of a dozen eggs, most of a bag of rice). It's a best guess, so fix it any time.</Note>
      {ids.map((iid) => (
        <View key={iid} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderTopWidth: 1, borderTopColor: C.line, marginTop: 4 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600' }}>{IT[iid].n}</Text>
            <Note>{packsLabel(iid, state.pantry[iid])}</Note>
          </View>
          <Round label="−" a11y={`Less ${IT[iid].n}`} onPress={() => update((d) => { stepPantry(d, iid, -1); })} />
          <Round label="+" a11y={`More ${IT[iid].n}`} onPress={() => update((d) => { stepPantry(d, iid, 1); })} />
        </View>
      ))}
      <Btn small label={adding ? 'Done adding' : 'Add what you have'} kind={adding ? 'ghost' : 'primary'} onPress={() => setAdding(!adding)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
      {adding && CAT_ORDER.map((cat) => {
        const opts = ITEMS.filter((it) => it.c === cat && !state.avoid[it.id] && !state.pantry?.[it.id]);
        if (!opts.length) return null;
        return (
          <View key={cat}>
            <Text style={{ color: C.mute, fontWeight: '700', fontSize: 12, marginTop: 12, marginBottom: 6 }}>{cat.toUpperCase()}</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {opts.map((it) => <Chip key={it.id} label={`+ ${it.n}`} on={false} onPress={() => update((d) => { stepPantry(d, it.id, 1); stepPantry(d, it.id, 1); })} />)}
            </View>
          </View>
        );
      })}
      {ids.length > 0 && <Btn small kind="ghost" label="Empty the pantry" onPress={() => update((d) => { d.pantry = {}; })} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
    </View>
  );
}

// Meals that use up what's at home, each one tap from the plan.
export function UseItUpCard() {
  const { state, update } = useApp();
  const ideas = useItUp(state, 5);
  const [done, setDone] = useState<Record<string, string>>({});
  if (!ideas.length) return null;
  return (
    <Card>
      <Text style={{ fontWeight: '800', fontSize: 16 }}>Use what you have</Text>
      <Note style={{ marginTop: 2 }}>Meals that use up your pantry, the ones you can make now first. Plan one and it goes on the next open day.</Note>
      {ideas.map(({ r, uses, missing }) => (
        <View key={r.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line, marginTop: 6 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '600' }}>{r.n}</Text>
            <Note>{slotName(r.s)} · uses your {uses.map((iid) => IT[iid].n.toLowerCase()).join(', ')}</Note>
            {missing.length === 0 ? (
              <Text style={{ fontSize: 13, color: C.g, fontWeight: '700', marginTop: 2 }}>You have everything for this</Text>
            ) : missing.length <= 2 ? (
              <Text style={{ fontSize: 13, color: C.est, fontWeight: '600', marginTop: 2 }}>Just need {missing.map((iid) => IT[iid].n.toLowerCase()).join(' and ')}</Text>
            ) : null}
          </View>
          {done[r.id] ? (
            <Note style={{ color: C.g, fontWeight: '700' }}>{done[r.id]}</Note>
          ) : (
            <Btn small label="Plan it" onPress={() => {
              const day = planMeal(JSON.parse(JSON.stringify(state)), r.id); // same day the update will pick
              update((d) => { planMeal(d, r.id); });
              setDone((x) => ({ ...x, [r.id]: day >= 0 ? `Day ${day + 1}` : 'Planned' }));
            }} />
          )}
        </View>
      ))}
    </Card>
  );
}
