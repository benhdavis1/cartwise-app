import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { IT } from '../data/catalog';
import { chainByKey } from '../data/chains';
import { clipTargetFor } from '../lib/clip';
import { useNav } from '../lib/nav';
import { planCheckedOnly } from '../lib/planner';
import { useApp } from '../lib/state';
import { extrasCost } from '../lib/extras';
import { Btn, Card, H2, Note } from '../components/ui';
import { C, money, money0 } from '../components/theme';
import { BudgetPicker, Ring, Screen, StoreLine, storeById } from './parts';
import { NewWeekCard } from './NewWeek';
import { SpendingCard } from './Spending';
import { TodayCard } from './Today';
import { SavingsCard } from './Savings';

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
        <NewWeekCard />
        <Card>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>No plan yet</Text>
          <Note style={{ marginTop: 4 }}>{result && !result.ok ? result.msg : 'Finish setup to see a plan.'}</Note>
        </Card>
      </Screen>
    );

  const r = result;
  const xc = extrasCost(state);
  const left = st.budget - r.total - xc.total;
  const over = left < 0;
  const people = st.adults + st.kids;
  const order = r.rt.order.map((id) => storeById(state.stores, id)!).filter(Boolean);
  const clipStores = order.filter((s) => clipTargetFor(s.chain));
  const sales = r.lines.filter((l) => !l.have && l.pr.sale != null).sort((a, b) => (b.pr.sale! - b.pr.p) * b.pk - (a.pr.sale! - a.pr.p) * a.pk);
  const saleSave = sales.reduce((a, l) => a + (l.pr.sale! - l.pr.p) * l.pk, 0);
  // A store's total is marked "about" when much of it rests on estimated prices.
  const estAt = (sid: string) => {
    const ls = r.lines.filter((l) => l.sid === sid && !l.have);
    const all = ls.reduce((a, l) => a + l.cost, 0);
    return all ? ls.filter((l) => l.pr.kind === 'estimate').reduce((a, l) => a + l.cost, 0) / all : 0;
  };
  const about = (share: number) => (share >= 0.3 ? 'about ' : '');

  return (
    <Screen sub={where}>
      <NewWeekCard />
      <View style={{ backgroundColor: C.g, borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 }}>
        <Ring spent={r.total + xc.total} budget={st.budget} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.lime, fontWeight: '700', fontSize: 13 }}>THIS {st.days === 7 ? 'WEEK' : `${st.days}-DAY PLAN`}</Text>
          <Text style={{ color: '#fff', fontSize: 22, fontWeight: '800', marginTop: 4, letterSpacing: -0.4 }}>
            {over ? `${money(-left)} over` : `${money(left)} left`}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.8)', marginTop: 6, lineHeight: 19 }}>
            {r.meals} meals for {people} {people === 1 ? 'person' : 'people'}, about {money(r.perServing)} a serving.{xc.total > 0 ? ` Includes ${money(xc.total)} of your own items.` : ''}
            {r.estimateShare >= 0.3 ? ' Partly estimated.' : ''}
          </Text>
        </View>
      </View>

      <TodayCard />
      <SpendingCard />
      <SavingsCard />

      {r.estimateShare > 0.05 && (
        <View style={{ backgroundColor: C.ebg, borderRadius: 14, padding: 12, marginBottom: 14 }}>
          <Text style={{ color: C.est, lineHeight: 19 }}>
            About {Math.round(r.estimateShare * 100)}% of this total is estimated from chain price levels, not real prices at your stores yet. Scan a receipt or type a shelf price on the List to make it real.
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

      {r.extra && r.extra.save > 0 && (
        <Card>
          <Text style={{ fontWeight: '700' }}>Added {r.extra.ids.map((id) => storeById(state.stores, id)?.name).join(' and ')}</Text>
          <Note style={{ marginTop: 4, fontSize: 13 }}>
            It saves about {money(r.extra.save)} this week over your usual {r.mine.length === 1 ? 'store' : 'stores'} alone. Turn it off on Stores to skip it.
          </Note>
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
              right={<Text style={{ fontWeight: '800', fontSize: 16 }}>{about(estAt(s.id))}{money(r.byStore[s.id] ?? 0)}</Text>}
            />
          );
        })}
        <Note style={{ marginTop: 6 }}>About {r.rt.drive} min of driving in all, home and back. Drive times are estimated from distance.</Note>
        <Btn kind="ghost" small label="See the list" onPress={() => go('list')} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </Card>

      {r.splits.length > 0 && (
        <Card>
          <Text style={{ fontWeight: '700' }}>Cheapest way to split it</Text>
          <Note style={{ marginTop: 4, fontSize: 13 }}>
            The same week of food at 1, 2 or 3 stores, with what each saves over one stop.
          </Note>
          {r.splits.map((o) => {
            const mine = o.ids.length === r.ids.length && o.ids.every((id) => r.ids.includes(id));
            const names = o.ids.map((id) => storeById(state.stores, id)?.name ?? id);
            return (
              <View key={o.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600' }}>{o.k === 1 ? '1 store' : `${o.k} stores`}: {names.join(' + ')}</Text>
                  <Note style={{ fontSize: 12.5 }}>
                    {o.k > 1 ? `Saves ${money(o.save)} · ` : ''}about {o.drive} min driving
                    {o.k > 1 ? ` · ${o.ids.map((id) => money(o.byStore[id] ?? 0)).join(' + ')}` : ''}
                  </Note>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 4 }}>
                  <Text style={{ fontWeight: '800', fontSize: 15 }}>{money(o.cost)}</Text>
                  {mine ? (
                    <Text style={{ fontSize: 12, fontWeight: '700', color: C.g }}>Your plan</Text>
                  ) : (
                    <Btn small kind="ghost" label="Use" onPress={() => update((d) => { d.settings.maxStores = o.k; d.settings.objective = 'cheapest'; })} />
                  )}
                </View>
              </View>
            );
          })}
          {r.splits.length === 1 && <Note style={{ marginTop: 10, fontSize: 12.5 }}>A second store would save under $1 this week, so one stop is cheapest.</Note>}
          {!r.splits.some((o) => o.ids.length === r.ids.length && o.ids.every((id) => r.ids.includes(id))) && st.objective === 'balanced' && (
            <Note style={{ marginTop: 10, fontSize: 12.5 }}>
              Your plan costs {money(r.total - r.splits[0].cost > 0 ? r.total - Math.min(...r.splits.map((o) => o.cost)) : 0)} more than the cheapest option because Cartwise counts your time at {money0(st.timeValue)} an hour and keeps driving short. Tap Use to go cheapest instead.
            </Note>
          )}
        </Card>
      )}

      {clipStores.length > 0 && (
        <Card style={{ backgroundColor: C.gl }}>
          <Text style={{ fontWeight: '800', fontSize: 16, color: C.g }}>Deals and coupons for your list</Text>
          {sales.length > 0 ? (
            <View style={{ marginTop: 6 }}>
              {sales.slice(0, 5).map((l) => (
                <Text key={l.sid + l.iid} style={{ fontSize: 13.5, lineHeight: 20, color: '#2a4a36' }}>
                  {IT[l.iid]?.n}: {money(l.pr.p)} at {storeById(state.stores, l.sid)?.name}, usually {money(l.pr.sale!)}
                </Text>
              ))}
              <Note style={{ marginTop: 4, fontSize: 12.5, color: '#2a4a36' }}>
                {sales.length} item{sales.length === 1 ? '' : 's'} on sale this week, saving {money(saleSave)} in all. Sale prices are already in your total.
              </Note>
            </View>
          ) : (
            <Note style={{ marginTop: 4, fontSize: 13, color: '#2a4a36' }}>
              No sale prices yet: they show here once live prices are on (Stores, Real prices). Meanwhile, open each store's coupon page with your list on top and clip the ones that match.
            </Note>
          )}
          {clipStores.map((s) => {
            const n = r.lines.filter((l) => l.sid === s.id && !l.have).length;
            return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 10, gap: 10 }}>
                <Text style={{ flex: 1, fontWeight: '600' }}>
                  {chainByKey(s.chain).name}
                  <Text style={{ fontWeight: '400', color: C.mute }}>{`  · ${n} item${n === 1 ? '' : 's'}`}{sales.some((l) => l.sid === s.id) ? ` · ${sales.filter((l) => l.sid === s.id).length} on sale` : ''}</Text>
                </Text>
                <Btn small label="Coupons" onPress={() => openClip(s.id)} />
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
