import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from './src/components/theme';
import { onReminderTap, scheduleWeekly } from './src/lib/device';
import { NavProvider, type MorePage, type Tab } from './src/lib/nav';
import { StateProvider, useApp } from './src/lib/state';
import { ClipScreen } from './src/screens/ClipScreen';
import { Home } from './src/screens/Home';
import { ListScreen } from './src/screens/List';
import { Meals } from './src/screens/Meals';
import { Onboarding } from './src/screens/Onboarding';
import { SharedSync } from './src/screens/SharedSync';
import { Stores } from './src/screens/Stores';
import { More } from './src/screens/More';

const TABS: [Tab, string, string][] = [
  ['home', 'Home', '◉'],
  ['meals', 'Meals', '◐'],
  ['list', 'List', '☰'],
  ['stores', 'Stores', '⌂'],
  ['you', 'More', '⋯'],
];

function Shell() {
  const { state, ready } = useApp();
  const ins = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('home');
  const [clipFor, setClipFor] = useState<string | null>(null);
  const [page, setPage] = useState<MorePage | null>(null);
  const [newWeekAsked, setNewWeekAsked] = useState(false);
  const nav = useMemo(
    () => ({
      tab, go: (t: Tab) => { setPage(null); setTab(t); }, openClip: setClipFor,
      page, openMore: (p: MorePage | null) => { setPage(p); setTab('you'); },
      newWeekAsked, clearNewWeek: () => setNewWeekAsked(false),
    }),
    [tab, page, newWeekAsked],
  );

  // Tapping the weekly reminder opens Home with the one-tap new-week card.
  useEffect(() => onReminderTap(() => { setClipFor(null); setPage(null); setTab('home'); setNewWeekAsked(true); }), []);
  // Keep the phone's weekly reminder in step with the saved setting (e.g. after reinstalling).
  useEffect(() => {
    if (ready && state.onboarded && state.reminder?.on) scheduleWeekly(state.reminder).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  if (!ready)
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg }}>
        <ActivityIndicator color={C.g} />
      </View>
    );
  if (!state.onboarded) return <Onboarding />;

  const Body = { home: Home, meals: Meals, list: ListScreen, stores: Stores, you: More }[tab];
  return (
    <NavProvider value={nav}>
      <View style={{ flex: 1, backgroundColor: C.bg }}>
        <SharedSync />
        <Body />
        <View
          style={{
            position: 'absolute', left: 12, right: 12, bottom: Math.max(ins.bottom, 10),
            flexDirection: 'row', backgroundColor: C.card, borderRadius: 22, paddingVertical: 8,
            shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 14, shadowOffset: { width: 0, height: 4 },
          }}
        >
          {TABS.map(([k, label, icon]) => {
            const on = k === tab;
            return (
              <Pressable key={k} onPress={() => nav.go(k)} accessibilityRole="tab" accessibilityState={{ selected: on }} style={{ flex: 1, alignItems: 'center', paddingVertical: 4 }}>
                <View style={{ backgroundColor: on ? C.gl : 'transparent', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 2 }}>
                  <Text style={{ fontSize: 17, color: on ? C.g : C.mute }}>{icon}</Text>
                </View>
                <Text style={{ fontSize: 11, fontWeight: on ? '800' : '600', color: on ? C.g : C.mute, marginTop: 2 }}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
        <Modal visible={!!clipFor} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setClipFor(null)}>
          {clipFor && <ClipScreen storeId={clipFor} onClose={() => setClipFor(null)} />}
        </Modal>
      </View>
    </NavProvider>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StateProvider>
        <StatusBar style="dark" />
        <Shell />
      </StateProvider>
    </SafeAreaProvider>
  );
}
