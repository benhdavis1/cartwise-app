// "Dinners from this week's sales" card at the top of the Meals screen.
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { IT, RC } from '../data/catalog';
import { plan, servingsPerMeal } from '../lib/planner';
import { anySales, dinnerIdeas, setDinners } from '../lib/saleMeals';
import { useApp } from '../lib/state';
import { Btn, Card, Note } from '../components/ui';
import { C, money } from '../components/theme';
import { storeById } from './parts';

const SHOW = 6;

export function SaleDinners() {
  const { state, result, update } = useApp();
  const [picks, setPicks] = useState<string[]>([]);
  const [all, setAll] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const ids = result && result.ok ? result.ids : undefined;
  const ideas = useMemo(() => dinnerIdeas(state, ids), [state, ids]);
  const sales = anySales(ideas);

  // What the week would cost with these dinners, from the real planner (packages, staples and all).
  const preview = useMemo(() => {
    if (!picks.length) return null;
    const draft = JSON.parse(JSON.stringify(state));
    setDinners(draft, picks);
    const r = plan(draft);
    return r.ok ? r.total : null;
  }, [picks, state]);

  if (!state.settings.meals.d)
    return (
      <Card>
        <Text style={{ fontWeight: '700' }}>Dinners from this week's sales</Text>
        <Note style={{ marginTop: 4 }}>Turn on Dinner under More, Food and meals, to get dinner ideas built around sales.</Note>
      </Card>
    );
  if (!ideas.length) return null;

  const people = servingsPerMeal(state);
  const shown = all ? ideas : ideas.slice(0, SHOW);
  const toggle = (id: string) => { setDone(null); setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id])); };
  const saleStores = [...new Set(ideas.flatMap((i) => i.onSale.map((o) => o.sid)))].map((sid) => storeById(state.stores, sid)?.name).filter(Boolean);

  return (
    <Card>
      <Text style={{ fontWeight: '800', fontSize: 16, color: C.g }}>Dinners from this week's sales</Text>
      <Note style={{ marginTop: 4, fontSize: 13 }}>
        {sales
          ? `Built around sale prices at ${saleStores.join(' and ')}. Pick the dinners you want and Cartwise adds what they need to your list.`
          : "No sale prices yet, so these are the cheapest dinners at your stores. Turn on Real prices in Stores and they'll be built around this week's sales. Pick the ones you want and Cartwise adds what they need to your list."}
      </Note>
      {shown.map((i) => {
        const r = RC[i.id];
        const on = picks.includes(i.id);
        return (
          <Pressable
            key={i.id}
            onPress={() => toggle(i.id)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line, marginTop: 4 }}
          >
            <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: on ? C.g : '#b9c2bd', backgroundColor: on ? C.g : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
              {on ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600', fontSize: 15 }}>{r.n}</Text>
              <Note style={{ fontSize: 12.5 }}>
                About {money(i.perServing * people)} for the household · {r.t} min
              </Note>
              {i.save > 0.005 && (
                <Text style={{ fontSize: 12.5, color: C.warn, fontWeight: '700', marginTop: 2 }}>
                  On sale: {i.onSale.map((o) => IT[o.iid].n.toLowerCase()).join(', ')} (saves {money(i.save * people)})
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
      {ideas.length > SHOW && (
        <Btn small kind="ghost" label={all ? 'Show fewer' : `Show all ${ideas.length}`} onPress={() => setAll(!all)} style={{ alignSelf: 'flex-start', marginTop: 8 }} />
      )}
      {picks.length > 0 && (
        <View style={{ marginTop: 12 }}>
          {preview != null && result && result.ok && (
            <Note style={{ fontSize: 13 }}>
              With {picks.length === 1 ? 'this dinner' : `these ${picks.length} dinners`} every night in turn, your week comes to {money(preview)}
              {preview > state.settings.budget ? `, ${money(preview - state.settings.budget)} over your budget.` : ` (it is ${money(result.total)} now).`}
            </Note>
          )}
          <Btn
            label={`Use ${picks.length === 1 ? 'this dinner' : `these ${picks.length} dinners`}`}
            onPress={() => {
              update((d) => { setDinners(d, picks); });
              setDone(`Done. ${picks.length === 1 ? 'Its' : 'Their'} ingredients are on your list.`);
              setPicks([]);
            }}
            style={{ marginTop: 10, alignSelf: 'flex-start' }}
          />
        </View>
      )}
      {done && <Text style={{ marginTop: 10, color: C.g, fontWeight: '600' }}>{done}</Text>}
    </Card>
  );
}
