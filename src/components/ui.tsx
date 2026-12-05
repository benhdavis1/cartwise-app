import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { C } from './theme';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function H1({ children }: { children: React.ReactNode }) {
  return <Text style={s.h1}>{children}</Text>;
}
export function H2({ children, style }: { children: React.ReactNode; style?: StyleProp<TextStyle> }) {
  return <Text style={[s.h2, style]}>{children}</Text>;
}
export function Note({ children, style, numberOfLines }: { children: React.ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  return <Text style={[s.note, style]} numberOfLines={numberOfLines}>{children}</Text>;
}

export function Btn({ label, onPress, kind = 'primary', small, disabled, style }: {
  label: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'lime' | 'danger'; small?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const bg = { primary: C.g, ghost: C.line, lime: C.lime, danger: C.warn }[kind];
  const fg = kind === 'ghost' ? C.ink : kind === 'lime' ? '#173a22' : '#fff';
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.btn, small && s.btnSm, { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 }, style]}
    >
      <Text style={[s.btnT, small && { fontSize: 13 }, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

export function Stepper({ label, value, onChange, min, max, hint }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; hint?: string;
}) {
  return (
    <View style={s.step}>
      <Text style={{ fontWeight: '600', fontSize: 15, flex: 1 }}>
        {label}
        {hint ? <Text style={{ color: C.mute, fontWeight: '400', fontSize: 12 }}> {hint}</Text> : null}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Pressable accessibilityLabel={`Less ${label}`} style={s.stepB} onPress={() => onChange(Math.max(min, value - 1))}><Text style={s.stepBT}>−</Text></Pressable>
        <Text style={s.stepV}>{value}</Text>
        <Pressable accessibilityLabel={`More ${label}`} style={s.stepB} onPress={() => onChange(Math.min(max, value + 1))}><Text style={s.stepBT}>+</Text></Pressable>
      </View>
    </View>
  );
}

export function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[s.chip, on && { backgroundColor: C.ink }]}>
      <Text style={{ fontWeight: '600', fontSize: 13, color: on ? C.bg : C.ink }}>{label}</Text>
    </Pressable>
  );
}

export function Seg<T extends string | number>({ options, value, onChange }: { options: [T, string][]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={s.seg}>
      {options.map(([v, l]) => (
        <Pressable key={String(v)} onPress={() => onChange(v)} style={[s.segB, v === value && s.segOn]}>
          <Text style={{ fontWeight: '600', fontSize: 13, textAlign: 'center' }}>{l}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function Tag({ kind }: { kind: 'checked' | 'estimate' | 'yours' }) {
  const m = { checked: [C.gl, C.g, 'checked'], estimate: [C.ebg, C.est, 'estimate'], yours: ['#e6e9ff', '#3340a0', 'yours'] }[kind];
  return <Text style={[s.tag, { backgroundColor: m[0], color: m[1] }]}>{m[2]}</Text>;
}

export function Badge({ name, color, size = 34 }: { name: string; color: string; size?: number }) {
  const w = name.replace(/[^A-Za-z' -]/g, '').split(/[\s-]+/).filter(Boolean);
  let ini = (w[0] ?? '?').slice(0, 2);
  if (/^aldi$/i.test(w[0] ?? '')) ini = 'AL';
  else if (w.length > 1 && !/^(market|wholesale|supercenter|fresh|foods?)$/i.test(w[1])) ini = w[0][0] + w[1][0];
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{ini.toUpperCase()}</Text>
    </View>
  );
}

export const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.05, shadowRadius: 2, shadowOffset: { width: 0, height: 1 } },
  h1: { fontSize: 30, fontWeight: '800', letterSpacing: -0.6, color: C.ink },
  h2: { fontSize: 18, fontWeight: '800', letterSpacing: -0.3, color: C.ink, marginTop: 18, marginBottom: 10 },
  note: { fontSize: 12, color: C.mute, lineHeight: 17 },
  btn: { borderRadius: 14, minHeight: 48, paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  btnSm: { minHeight: 36, borderRadius: 10, paddingHorizontal: 12 },
  btnT: { fontWeight: '700', fontSize: 16 },
  step: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.card, borderRadius: 14, paddingVertical: 8, paddingRight: 8, paddingLeft: 14, marginBottom: 10 },
  stepB: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' },
  stepBT: { fontSize: 20, fontWeight: '600' },
  stepV: { fontSize: 20, fontWeight: '800', minWidth: 24, textAlign: 'center' },
  chip: { borderRadius: 999, backgroundColor: C.card, paddingVertical: 8, paddingHorizontal: 13, marginRight: 8, marginBottom: 8 },
  seg: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 12, padding: 3, gap: 3 },
  segB: { flex: 1, borderRadius: 9, minHeight: 38, justifyContent: 'center', paddingHorizontal: 4 },
  segOn: { backgroundColor: C.card },
  tag: { fontSize: 10.5, fontWeight: '700', borderRadius: 5, paddingHorizontal: 5, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
});
