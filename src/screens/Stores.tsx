import React, { useState } from 'react';
import { Switch, Text, View } from 'react-native';
import { chainByKey } from '../data/chains';
import { clipTargetFor } from '../lib/clip';
import { minutesFromHome, miles } from '../lib/planner';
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

      {!changing && <LivePrices />}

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
      <Note style={{ marginBottom: 10 }}>Turn off any store you won't shop at. Cartwise compares the nearest 8 that are on.</Note>
      <Card style={{ paddingVertical: 6 }}>
        {state.stores.map((s, i) => {
          const ch = chainByKey(s.chain);
          const on = state.allowed[s.id] !== false;
          const blockedByClub = !!ch.member && !state.settings.costco;
          const mi = state.place ? miles(state.place, s) : null;
          const liveCount = Object.keys(s.live ?? {}).length;
          const checkedCount = liveCount || (s.checked ? Object.keys(s.checked).length : s.reference || s.chain === 'marianos' ? 42 : 0);
          const typed = Object.keys(state.userPrices[s.id] ?? {}).length;
          const bits = [
            mi != null ? `${mi.toFixed(1)} mi, about ${minutesFromHome(s, state.place)} min` : null,
            ch.key === 'other' ? 'Unknown chain, average prices assumed' : `${priceLevel(ch.idx)}${ch.cb ? '' : ' (rough guess)'}`,
            checkedCount ? `${checkedCount} prices ${liveCount ? 'from Kroger' : 'checked'}` : null,
            typed ? `${typed} typed by you` : null,
            inPlan.has(s.id) ? 'In your plan' : null,
          ].filter(Boolean);
          const clip = clipTargetFor(s.chain);
          return (
            <View key={s.id} style={{ borderTopWidth: i ? 1 : 0, borderTopColor: C.line, opacity: on && !blockedByClub ? 1 : 0.55 }}>
              <StoreLine
                st={s}
                sub={bits.join(' · ')}
                right={<Switch value={on} onValueChange={(v) => update((d) => { d.allowed[s.id] = v; })} trackColor={{ true: C.g }} accessibilityLabel={`Shop at ${s.name}`} />}
              />
              {clip && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 46, marginBottom: 10 }}>
                  <Note style={{ flex: 1 }}>Digital coupons can be clipped in the app.</Note>
                  <Btn small kind="ghost" label="Coupons" onPress={() => openClip(s.id)} />
                </View>
              )}
            </View>
          );
        })}
      </Card>
      <Note>Prices marked as a survey level come from Consumers' Checkbook's Chicago-area grocery survey; others are rough guesses. Kroger-family stores can use live prices from Kroger (see Real prices above).</Note>
    </Screen>
  );
}
