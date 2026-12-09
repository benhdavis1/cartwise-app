// The weekly routine's one-tap start: shown on Home when a new week is due, or when the shopper
// taps the weekly reminder. Staples are always on the list; meals can be fresh or last week's.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useNav } from '../lib/nav';
import { weekDue, reminderLabel } from '../lib/reminder';
import { useApp } from '../lib/state';
import { startNewWeek } from '../lib/weeks';
import { Btn, Note } from '../components/ui';
import { C } from '../components/theme';

export function NewWeekCard() {
  const { state, update, result } = useApp();
  const { newWeekAsked, clearNewWeek, go } = useNav();
  const [hidden, setHidden] = useState(false);
  const due = weekDue(state);
  if (!(newWeekAsked || (due && !hidden))) return null;

  const staples = Object.keys(state.staples ?? {}).length;
  const favs = Object.keys(state.fav ?? {}).length;
  const hasLast = !!(result && result.ok) || (state.weeks ?? []).length > 0;
  const done = (mode: 'fresh' | 'same') => {
    update((d) => { startNewWeek(d, result, mode); });
    clearNewWeek();
    setHidden(true);
    go('list');
  };
  const bits = [staples ? `${staples} staple${staples === 1 ? '' : 's'}` : null, favs ? `${favs} favorite meal${favs === 1 ? '' : 's'}` : null].filter(Boolean);

  return (
    <View style={{ backgroundColor: C.lime, borderRadius: 20, padding: 16, marginBottom: 14 }}>
      <Text style={{ fontWeight: '800', fontSize: 18, color: '#173a22' }}>Time to plan this week</Text>
      <Text style={{ color: '#173a22', marginTop: 4, lineHeight: 20 }}>
        One tap saves last week and builds a new list with today's prices{bits.length ? `, starting from your ${bits.join(' and ')}` : ''}.
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
        <Btn small label="Start this week" onPress={() => done('fresh')} />
        {hasLast && <Btn small kind="ghost" label="Same meals as last week" onPress={() => done('same')} />}
        <Btn small kind="ghost" label="Not now" onPress={() => { clearNewWeek(); setHidden(true); }} />
      </View>
      {!state.reminder?.on && <Note style={{ marginTop: 10, color: '#2e4a33' }}>Want a reminder on your planning day? Set one under More, Weekly reminder.</Note>}
      {state.reminder?.on && <Note style={{ marginTop: 10, color: '#2e4a33' }}>Reminder: {reminderLabel(state.reminder)}.</Note>}
    </View>
  );
}
