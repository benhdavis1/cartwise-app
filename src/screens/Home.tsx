// Home: what's left of the budget, where to shop, and the two buttons that matter.
// Everything else (deals, savings, spending, settings) lives under More.
import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { clipTargetFor } from '../lib/clip';
import { useNav } from '../lib/nav';
import { useApp } from '../lib/state';
import { extrasCost } from '../lib/extras';
import { Btn, Card, H2, Note } from '../components/ui';
import { C, money } from '../components/theme';
import { Ring, Screen, StoreLine, storeById } from './parts';
import { NewWeekCard } from './NewWeek';
import { TodayCard } from './Today';
import { ShopMode } from './Shop';
import { MenuRow } from './Menu';
import { salesIn } from './PlanMore';

// Shown once after setup, and to anyone updating from the busier Home.
function HowItWorks() {
  const { update } = useApp();
  const steps = [
    'The green box shows what this week costs and what is left of your budget.',
    'Tap See my list for what to buy, store by store.',
    'At the store, tap Start shopping and tick things off as you go.',
  ];
  return (
    <Card style={{ backgroundColor: C.gl }}>
      <Text style={{ fontWeight: '800', fontSize: 17, color: C.g }}>How Cartwise works</Text>
      {steps.map((t, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
          <Text style={{ fontWeight: '800', color: C.g, width: 16 }}>{i + 1}</Text>
          <Text style={{ flex: 1, lineHeight: 20 }}>{t}</Text>
        </View>
      ))}
      <Note style={{ marginTop: 10 }}>Deals, receipts, savings and settings are under More, at the bottom right.</Note>
      <Btn small label="Got it" onPress={() => update((d) => { d.tour = 1; })} style={{ alignSelf: 'flex-start', marginTop: 12 }} />
    </Card>
  );
}

export function Home() {
  const { state, result } = useApp();
  const { go, openMore } = useNav();
  const [shopping, setShopping] = useState(false);
  const st = state.settings;
  const where = state.place?.label ?? 'No location yet';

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
  const { sales, save } = salesIn(r);
  const hasCoupons = order.some((s) => clipTargetFor(s.chain));
  // A store's total says "about" when much of it rests on estimated prices.
  const about = (sid: string) => {
    const ls = r.lines.filter((l) => l.sid === sid && !l.have);
    const all = ls.reduce((a, l) => a + l.cost, 0);
    const est = ls.filter((l) => l.pr.kind === 'estimate').reduce((a, l) => a + l.cost, 0);
    return all && est / all >= 0.3 ? 'about ' : '';
  };
  const items = r.lines.filter((l) => !l.have).length + (state.extras ?? []).length;
  const got = r.lines.filter((l) => !l.have && state.got[l.iid]).length + (state.extras ?? []).filter((x) => x.got).length;

  return (
    <Screen sub={where}>
      <NewWeekCard />
      {!state.tour && <HowItWorks />}

      <View style={{ backgroundColor: C.g, borderRadius: 24, padding: 20, flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 14 }}>
        <Ring spent={r.total + xc.total} budget={st.budget} size={120} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: C.lime, fontWeight: '700', fontSize: 13 }}>THIS {st.days === 7 ? 'WEEK' : `${st.days}-DAY PLAN`}</Text>
          <Text style={{ color: '#fff', fontSize: 24, fontWeight: '800', marginTop: 4, letterSpacing: -0.4 }}>
            {over ? `${money(-left)} over` : `${money(left)} left`}
          </Text>
          <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 4, lineHeight: 19 }}>
            {money(r.total + xc.total)}{r.estimateShare >= 0.3 ? ' (partly estimated)' : ''} for {r.meals} meals, {people} {people === 1 ? 'person' : 'people'}.
          </Text>
          <Pressable onPress={() => openMore('household')} hitSlop={8} accessibilityRole="button" style={{ marginTop: 8 }}>
            <Text style={{ color: C.lime, fontWeight: '700' }}>Change budget ›</Text>
          </Pressable>
        </View>
      </View>

      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
        <Btn label="See my list" onPress={() => go('list')} style={{ flex: 1 }} />
        <Btn kind="lime" label="Start shopping" onPress={() => setShopping(true)} style={{ flex: 1 }} />
      </View>
      {got > 0 && <Note style={{ marginTop: -6, marginBottom: 12 }}>{got} of {items} things in the cart so far.</Note>}
      <Modal visible={shopping} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setShopping(false)}>
        {shopping && <ShopMode onClose={() => setShopping(false)} />}
      </Modal>

      <H2>Where to shop</H2>
      <Card>
        {order.map((s, i) => (
          <StoreLine
            key={s.id}
            st={s}
            sub={`${i === 0 ? 'First' : 'Then'} · ${r.lines.filter((l) => l.sid === s.id && !l.have).length} items · about ${r.rt.legs[i].min} min away`}
            right={<Text style={{ fontWeight: '800', fontSize: 16 }}>{about(s.id)}{money(r.byStore[s.id] ?? 0)}</Text>}
          />
        ))}
        {r.extra && r.extra.save > 0 && (
          <Note style={{ marginTop: 6 }}>
            {r.extra.ids.map((id) => storeById(state.stores, id)?.name).join(' and ')} is added because it saves about {money(r.extra.save)} this week.
          </Note>
        )}
      </Card>

      <TodayCard />

      <Card style={{ paddingVertical: 2 }}>
        <MenuRow
          first
          title="Deals and coupons"
          sub={sales.length ? `${sales.length} item${sales.length === 1 ? '' : 's'} on sale in your plan, saving ${money(save)}` : hasCoupons ? 'Clip store coupons that match your list' : 'Sales show here once stores have real prices'}
          onPress={() => openMore('deals')}
        />
        {r.splits.length > 1 && (
          <MenuRow title="Cheaper ways to shop" sub="Compare one store with two or three" onPress={() => openMore('compare')} />
        )}
      </Card>
    </Screen>
  );
}
