import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { chainByKey } from '../data/chains';
import { clipTargetFor } from '../lib/clip';
import { useNav } from '../lib/nav';
import { planCheckedOnly } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, H2, Note } from '../components/ui';
import { C, money, money0 } from '../components/theme';
import { BudgetPicker, Ring, Screen, StoreLine, storeById } from './parts';

export function Home() {
  const { state, result, update } = useApp();
  const { go, openClip } = useNav();
  const st = state.settings;
  const where = state.place?.label ?? 'No location yet';
  const alt = useMemo(() => (result && result.ok && result.estimateShare > 0.5 ? planCheckedOnly(state) : null), [result, state]);

  if (!state.stores.length)
    return (
      <Screen sub={where}>
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>Add a location to plan</Text>
          <Note style={{ marginTop: 4 }}>Cartwise needs a ZIP code or city to find stores.</Note>
          <Btn label="Pick a location" onPress={() => go('stores')} style={{ marginTop: 12 }} />
        </Card>
      </Screen>
    );

  if (!result || !result.ok)
    return (
      <Screen sub={where}>
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>No plan yet</Text>
          <Note style={{ marginTop: 4 }}>{result && !result.ok ? result.msg : 'Finish setup to see a plan.'}</Note>
        </Card>
      </Screen>
    );

  const r = result;
  const left = st.budget - r.total;
  const over = left < 0;
  const people = st.adults + st.kids;
  const order = r.rt.order.map((id) => storeById(state.stores, id)!).filter(Boolean);
  const oneBest = r.oneStore[0];
  const oneBestStore = oneBest ? storeById(state.stores, oneBest.id) : undefined;
  const saveVsOne = oneBest ? oneBest.cost - r.total : 0;
  const clipStores = order.filter((s) => clipTargetFor(s.chain));

  return (
    <Screen sub={where}>
      <View style={{ backgroundColor: C.g, borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 }}>
        <Ring spent={r.total} budget={st.budget} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.lime, fontWeight: '700', fontSize: 13 }}>THIS {st.days === 7 ? 'WEEK' : `${st.days}-DAY PLAN`}</Text>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4, letterSpacing: -0.4 }}>
            {over ? `${money(-left)} over` : `${money(left)} left`}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.8)', marginTop: 6, lineHeight: 19 }}>
            {r.meals} meals for {people} {people === 1 ? 'person' : 'people'}, about {money(r.perServing)} a serving.
          </Text>
        </View>
      </View>

      {r.estimateShare > 0.05 && (
        <View style={{ backgroundColor: C.ebg, borderRadius: 14, padding: 12, marginBottom: 14 }}>
          <Text style={{ color: C.est, lineHeight: 19 }}>
            About {Math.round(r.estimateShare * 100)}% of this total is estimated from chain price levels, not checked at your stores yet. Tap an item on the List to enter what you see on the shelf.
          </Text>
        </View>
      )}

      {alt && alt.ok && alt.ids.join() !== r.ids.join() && (
        <Card>
          <Text style={{ fontWeight: '700' }}>Using only checked prices</Text>
          <Note style={{ marginTop: 4, fontSize: 13 }}>
            {alt.ids.map((id) => storeById(state.stores, id)?.name).join(' and ')} would be {money(alt.total)} for the same kind of week, from prices read for those exact stores.
            {alt.total > r.total ? ` The plan above may save about ${money(alt.total - r.total)} more, if the estimates hold.` : ''}
          </Note>
          <Btn small kind="ghost" label="Use just these stores" onPress={() => update((d) => { for (const s of d.stores) if (!alt.ids.includes(s.id)) d.allowed[s.id] = false; })} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      )}

      <H2>Your trip</H2>
      <Card>
        {order.map((s, i) => {
          const leg = r.rt.legs[i];
          return (
            <StoreLine
              key={s.id}
              st={s}
              sub={`${i === 0 ? 'From home' : 'Then'} about ${leg.min} min · ${r.lines.filter((l) => l.sid === s.id && !l.have).length} items`}
              right={<Text style={{ fontWeight: '800', fontSize: 16 }}>{money(r.byStore[s.id] ?? 0)}</Text>}
            />
          );
        })}
        <Note style={{ marginTop: 6 }}>About {r.rt.drive} min of driving in all, home and back. Drive times are estimated from distance.</Note>
        <Btn kind="ghost" small label="See the list" onPress={() => go('list')} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </Card>

      {oneBestStore && r.ids.length > 1 && (
        <Card>
          <Text style={{ fontWeight: '700' }}>Why {r.ids.length} stores?</Text>
          <Note style={{ marginTop: 4, fontSize: 13 }}>
            Everything at {oneBestStore.name} alone would be {money(oneBest.cost)}, so splitting saves {money(saveVsOne)}.
            {st.objective === 'balanced' ? ` Cartwise counts your time at ${money0(st.timeValue)} an hour when it decides.` : ''}
          </Note>
        </Card>
      )}

      {clipStores.length > 0 && (
        <Card style={{ backgroundColor: C.gl }}>
          <Text style={{ fontWeight: '800', fontSize: 16, color: C.g }}>Clip this week's coupons</Text>
          <Note style={{ marginTop: 4, fontSize: 13, color: '#2a4a36' }}>
            Sign in to your store account on the store's own page, then Cartwise taps Clip on every coupon for you.
          </Note>
          {clipStores.map((s) => {
            const log = state.clipLog[chainByKey(s.chain).key];
            return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 }}>
                <Text style={{ flex: 1, fontWeight: '600' }}>
                  {chainByKey(s.chain).name}
                  {log ? <Text style={{ fontWeight: '400', color: C.mute }}>{`  · ${log.clipped} clipped ${log.at}`}</Text> : null}
                </Text>
                <Btn small label="Clip all" onPress={() => openClip(s.id)} />
              </View>
            );
          })}
        </Card>
      )}

      <H2>Budget</H2>
      <BudgetPicker />
    </Screen>
  );
}
