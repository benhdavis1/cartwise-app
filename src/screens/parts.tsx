// Small pieces shared by several screens.
import React from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';
import { chainByKey } from '../data/chains';
import { useApp } from '../lib/state';
import type { Store } from '../lib/types';
import { Brand } from '../components/Logo';
import { Badge, Chip, Note } from '../components/ui';
import { C, money0 } from '../components/theme';

export function Screen({ children, sub, onRefresh }: { children: React.ReactNode; sub?: string; onRefresh?: () => void }) {
  const ins = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ padding: 18, paddingTop: ins.top + 8, paddingBottom: 110 }}
      keyboardShouldPersistTaps="handled"
      refreshControl={onRefresh ? <RefreshControl refreshing={false} onRefresh={onRefresh} /> : undefined}
    >
      <View style={{ marginBottom: 14 }}>
        <Brand sub={sub} />
      </View>
      {children}
    </ScrollView>
  );
}

const PRESETS = [75, 100, 150, 200, 250, 300];
export function BudgetPicker() {
  const { state, update } = useApp();
  const b = state.settings.budget;
  return (
    <View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {PRESETS.map((v) => (
          <Chip key={v} label={money0(v)} on={b === v} onPress={() => update((d) => { d.settings.budget = v; })} />
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        {[-10, -5, 5, 10].map((dv) => (
          <Chip key={dv} label={(dv > 0 ? '+' : '−') + '$' + Math.abs(dv)} on={false} onPress={() => update((d) => { d.settings.budget = Math.max(20, Math.min(1000, d.settings.budget + dv)); })} />
        ))}
      </View>
    </View>
  );
}

// The budget ring from the demo's Home screen.
export function Ring({ spent, budget, size = 150 }: { spent: number; budget: number; size?: number }) {
  const sw = 14, r = (size - sw) / 2, c = 2 * Math.PI * r;
  const frac = budget > 0 ? Math.min(1, spent / budget) : 0;
  const over = spent > budget;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,0.18)" strokeWidth={sw} fill="none" />
        <Circle
          cx={size / 2} cy={size / 2} r={r}
          stroke={over ? C.warn : C.lime}
          strokeWidth={sw} fill="none" strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={{ color: '#fff', fontSize: size >= 140 ? 30 : 25, fontWeight: '800', letterSpacing: -1 }}>{money0(spent)}</Text>
      <Text style={{ color: 'rgba(255,255,255,0.75)', fontSize: 12 }}>of {money0(budget)}</Text>
    </View>
  );
}

export function StoreLine({ st, right, sub }: { st: Store; right?: React.ReactNode; sub?: string }) {
  const ch = chainByKey(st.chain);
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
      <Badge name={st.name} color={ch.col} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', fontSize: 15 }} numberOfLines={1}>{st.name}</Text>
        {sub ? <Note numberOfLines={2}>{sub}</Note> : null}
      </View>
      {right}
    </View>
  );
}

export const storeById = (stores: Store[], id: string) => stores.find((s) => s.id === id);
