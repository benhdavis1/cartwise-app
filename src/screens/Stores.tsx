import React, { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { chainByKey } from '../data/chains';
import { clipTargetFor } from '../lib/clip';
import { EXTRA_STORE, miles, myStores } from '../lib/planner';
import { useNav } from '../lib/nav';
import { useApp } from '../lib/state';
import { Btn, Card, H2, Note } from '../components/ui';
import { C } from '../components/theme';
import { LivePrices } from './LivePrices';
import { LocationPicker } from './LocationPicker';
import { Screen, StoreLine } from './parts';

export function priceLevel(idx: number) {
  if (idx < 0.85) return 'Low prices';
  if (idx < 0.97) return 'Below average prices';
  if (idx <= 1.03) return 'Average prices';
  if (idx <= 1.1) return 'Above average prices';
  return 'Higher prices';
}

export function Stores() {
  const { state, update, result } = useApp();
  const { openClip } = useNav();
  const [changing, setChanging] = useState(!state.place);
  const hasClub = state.stores.some((s) => chainByKey(s.chain).member);
  const inPlan = new Set(result && result.ok ? result.ids : []);
  const mine = myStores(state);
  const toggleMine = (id: string) =>
    update((d) => {
      // The first star replaces the guess: start from the guessed stores so none are lost.
      if (!Object.keys(d.mine ?? {}).length) d.mine = Object.fromEntries([...mine.ids].map((x) => [x, 1 as const]));
      d.mine = d.mine ?? {};
      if (d.mine[id]) delete d.mine[id];
      else d.mine[id] = 1;
    });

  return (
    <Screen sub="Stores">
      <Card>
        <Note>SHOPPING NEAR</Note>
        <Text style={{ fontWeight: '800', fontSize: 18, marginTop: 2 }}>{state.place?.label ?? 'No location yet'}</Text>
        {!changing && <Btn small kind="ghost" label="Change location" onPress={() => setChanging(true)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
        {changing && (
          <View style={{ marginTop: 12 }}>
            <LocationPicker onDone={() => setChanging(false)} />
            {state.place && <Btn small kind="ghost" label="Cancel" onPress={() => setChanging(false)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
          </View>
        )}
      </Card>

      {hasClub && (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontWeight: '700' }}>I have a warehouse club membership</Text>
            <Note>Turn on to let Costco or Sam's Club into the plan. Their packs are bigger, so a week can cost more up front.</Note>
          </View>
          <Switch value={state.settings.costco} onValueChange={(v) => update((d) => { d.settings.costco = v; })} trackColor={{ true: C.g }} />
        </Card>
      )}

      <H2>Stores near you</H2>
      <Note style={{ marginBottom: 10 }}>
        ★ marks the stores you usually shop at. Cartwise plans with those and only adds another if it saves ${EXTRA_STORE} or more a week.
        {mine.guessed && mine.ids.size ? ' Your stars are a guess for now: tap to fix them.' : ''} Switch off any store you won't use.
      </Note>
      <Card style={{ paddingVertical: 6 }}>
        {state.stores.map((s, i) => {
          const ch = chainByKey(s.chain);
          const on = state.allowed[s.id] !== false;
          const blockedByClub = !!ch.member && !state.settings.costco;
          const mi = state.place ? miles(state.place, s) : null;
          const liveCount = Object.keys(s.live ?? {}).length;
          const checkedCount = liveCount || (s.checked ? Object.keys(s.checked).length : s.reference || s.chain === 'marianos' ? 42 : 0);
          const star = mine.ids.has(s.id);
          // Distinct items with a real price, wherever it came from.
          const real = Math.max(
            checkedCount,
            new Set([...Object.keys(s.live ?? {}), ...Object.keys(s.checked ?? {}), ...Object.keys(state.userPrices[s.id] ?? {}), ...Object.keys(state.shared?.[s.id] ?? {})]).size,
          );
          const bits = [
            inPlan.has(s.id) ? 'In your plan' : null,
            mi != null ? `${mi.toFixed(1)} mi` : null,
            ch.key === 'other' ? 'Average prices' : priceLevel(ch.idx),
            real ? `${real} real prices` : 'Prices estimated',
          ].filter(Boolean);
          const clip = clipTargetFor(s.chain);
          return (
            <View key={s.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: on && !blockedByClub ? 1 : 0.55 }}>
              <StoreLine
                st={s}
                sub={bits.join(' · ')}
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable onPress={() => toggleMine(s.id)} hitSlop={8} accessibilityRole="button" accessibilityLabel={star ? `${s.name} is one of your stores` : `Make ${s.name} one of your stores`}>
                      <Text style={{ fontSize: 22, color: star ? C.g : C.mute }}>{star ? '★' : '☆'}</Text>
                    </Pressable>
                    <Switch value={on} onValueChange={(v) => update((d) => { d.allowed[s.id] = v; })} trackColor={{ true: C.g }} accessibilityLabel={`Shop at ${s.name}`} />
                  </View>
                }
              />
              {clip && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 46, marginBottom: 10 }}>
                  <Note style={{ flex: 1 }}>Has digital coupons</Note>
                  <Btn small kind="ghost" label="Coupons" onPress={() => openClip(s.id)} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
      {!changing && (
        <>
          <H2>Real prices</H2>
          <LivePrices />
        </>
      )}
      <Note>Price levels come from Consumers' Checkbook's Chicago-area grocery survey where there is one, and are rough guesses otherwise.</Note>
    </Screen>
  );
}
