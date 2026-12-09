// Parts of the plan that used to crowd Home: deals and coupons, and cheaper ways to split the trip.
import React, { useMemo } from 'react';
import { Text, View } from 'react-native';
import { IT } from '../data/catalog';
import { chainByKey } from '../data/chains';
import { clipTargetFor } from '../lib/clip';
import { useNav } from '../lib/nav';
import { planCheckedOnly, type PlanResult } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, Note } from '../components/ui';
import { C, money, money0 } from '../components/theme';
import { storeById } from './parts';

type Ok = Extract<PlanResult, { ok: true }>;

// Items on sale in this week's plan, biggest saving first.
export function salesIn(r: Ok) {
  const sales = r.lines.filter((l) => !l.have && l.pr.sale != null).sort((a, b) => (b.pr.sale! - b.pr.p) * b.pk - (a.pr.sale! - a.pr.p) * a.pk);
  return { sales, save: sales.reduce((a, l) => a + (l.pr.sale! - l.pr.p) * l.pk, 0) };
}

export function DealsView() {
  const { state, result } = useApp();
  const { openClip } = useNav();
  if (!result || !result.ok) return <Card><Note>Deals show here once you have a plan.</Note></Card>;
  const r = result;
  const order = r.rt.order.map((id) => storeById(state.stores, id)!).filter(Boolean);
  const clipStores = order.filter((s) => clipTargetFor(s.chain));
  const { sales, save } = salesIn(r);
  return (
    <>
      <Card>
        <Text style={{ fontWeight: '800', fontSize: 16 }}>On sale in your plan</Text>
        {sales.length ? (
          <View style={{ marginTop: 6 }}>
            {sales.map((l) => (
              <Text key={l.sid + l.iid} style={{ fontSize: 14, lineHeight: 21 }}>
                {IT[l.iid]?.n}: {money(l.pr.p)} at {storeById(state.stores, l.sid)?.name}, usually {money(l.pr.sale!)}
              </Text>
            ))}
            <Note style={{ marginTop: 6 }}>Saves {money(save)} in all. Sale prices are already in your total.</Note>
          </View>
        ) : (
          <Note style={{ marginTop: 4 }}>No sale prices yet. They show up once a store has real prices (Stores tab, Update prices).</Note>
        )}
      </Card>
      {clipStores.length > 0 ? (
        <Card>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>Digital coupons</Text>
          <Note style={{ marginTop: 4 }}>Opens the store's coupon page with your list on top, so you can clip the ones that match.</Note>
          {clipStores.map((s) => {
            const n = r.lines.filter((l) => l.sid === s.id && !l.have).length;
            return (
              <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12, gap: 10 }}>
                <Text style={{ flex: 1, fontWeight: '600' }}>
                  {chainByKey(s.chain).name}
                  <Text style={{ fontWeight: '400', color: C.mute }}>{`  · ${n} item${n === 1 ? '' : 's'} on your list`}</Text>
                </Text>
                <Btn small label="Coupons" onPress={() => openClip(s.id)} />
              </View>
            );
          })}
        </Card>
      ) : (
        <Note>None of the stores in this week's plan has a coupon page Cartwise can open.</Note>
      )}
    </>
  );
}

// The same week at 1, 2 or 3 stores, plus the plan using only checked prices.
export function CompareView() {
  const { state, result, update } = useApp();
  const alt = useMemo(() => (result && result.ok && result.estimateShare > 0.5 ? planCheckedOnly(state) : null), [result, state]);
  if (!result || !result.ok) return <Card><Note>Options show here once you have a plan.</Note></Card>;
  const r = result;
  const st = state.settings;
  const name = (id: string) => storeById(state.stores, id)?.name ?? id;
  const isMine = (ids: string[]) => ids.length === r.ids.length && ids.every((id) => r.ids.includes(id));
  return (
    <>
      {r.splits.length > 0 && (
        <Card>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>One store or more?</Text>
          <Note style={{ marginTop: 4 }}>The same week of food at 1, 2 or 3 stores.</Note>
          {r.splits.map((o) => (
            <View key={o.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontWeight: '600' }}>{o.ids.map(name).join(' + ')}</Text>
                <Note style={{ fontSize: 12.5 }}>{o.k > 1 ? `Saves ${money(o.save)} · ` : ''}about {o.drive} min driving</Note>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Text style={{ fontWeight: '800', fontSize: 15 }}>{money(o.cost)}</Text>
                {isMine(o.ids) ? (
                  <Text style={{ fontSize: 12, fontWeight: '700', color: C.g }}>Your plan</Text>
                ) : (
                  <Btn small kind="ghost" label="Use this" onPress={() => update((d) => { d.settings.maxStores = o.k; d.settings.objective = 'cheapest'; })} />
                )}
              </View>
            </View>
          ))}
          {r.splits.length === 1 && <Note style={{ marginTop: 10 }}>A second store would save under $1 this week, so one stop is cheapest.</Note>}
          {!r.splits.some((o) => isMine(o.ids)) && st.objective === 'balanced' && (
            <Note style={{ marginTop: 10 }}>
              Your plan isn't the very cheapest because Cartwise counts your time at {money0(st.timeValue)} an hour and keeps driving short. Tap Use this to go cheapest instead.
            </Note>
          )}
        </Card>
      )}

      {r.extra && r.extra.save > 0 && (
        <Card>
          <Text style={{ fontWeight: '700' }}>Why {r.extra.ids.map(name).join(' and ')} is in your plan</Text>
          <Note style={{ marginTop: 4 }}>
            It saves about {money(r.extra.save)} this week over your usual {r.mine.length === 1 ? 'store' : 'stores'}. Switch it off on the Stores tab to skip it.
          </Note>
        </Card>
      )}

      {alt && alt.ok && alt.ids.join() !== r.ids.join() && (
        <Card>
          <Text style={{ fontWeight: '700' }}>Using only real prices</Text>
          <Note style={{ marginTop: 4 }}>
            {alt.ids.map(name).join(' and ')} would be {money(alt.total)}, from prices read at those exact stores.
            {alt.total > r.total ? ` Your plan may save about ${money(alt.total - r.total)} more, if its estimates hold.` : ''}
          </Note>
          <Btn small kind="ghost" label="Use just these stores" onPress={() => update((d) => { for (const s of d.stores) if (!alt.ids.includes(s.id)) d.allowed[s.id] = false; })} style={{ marginTop: 10, alignSelf: 'flex-start' }} />
        </Card>
      )}

      {r.estimateShare > 0.05 && (
        <Card style={{ backgroundColor: C.ebg }}>
          <Text style={{ color: C.est, lineHeight: 19 }}>
            About {Math.round(r.estimateShare * 100)}% of this week's total is an estimate, not a real price at your store yet. Scanning a receipt or typing a shelf price on the List makes it real.
          </Text>
        </Card>
      )}
    </>
  );
}
