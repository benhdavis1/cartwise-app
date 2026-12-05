import React from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { C, F } from './theme';

// The Cartwise mark from the web demo: green tile, lime cart, white check, a lime leaf.
export function Logo({ size = 44 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" accessibilityLabel="Cartwise logo">
      <Defs>
        <LinearGradient id="cwg" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#23a361" />
          <Stop offset="0.55" stopColor="#0f5e36" />
          <Stop offset="1" stopColor="#073820" />
        </LinearGradient>
        <LinearGradient id="cwh" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity={0.22} />
          <Stop offset="1" stopColor="#fff" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="64" height="64" rx="15" fill="url(#cwg)" />
      <Path d="M0 15A15 15 0 0 1 15 0h34a15 15 0 0 1 15 15v9C44 30 20 30 0 24z" fill="url(#cwh)" />
      <Path d="M47.5 6.5c6.8-.6 10.4 3 10 9.6-6.8.6-10.6-3-10-9.6z" fill="#d9f99d" />
      <Path d="M48.5 7.5l8 8" stroke="#0f5e36" strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M9.5 16.5h6.8l6.9 24h23.4l5.6-17H19.4" fill="none" stroke="#d9f99d" strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M28.2 31.6l4.3 4.1 9.2-9.4" fill="none" stroke="#fff" strokeWidth={4.4} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx="26.5" cy="49" r="3.9" fill="#d9f99d" />
      <Circle cx="44" cy="49" r="3.9" fill="#d9f99d" />
    </Svg>
  );
}

export function Wordmark({ size = 27 }: { size?: number }) {
  return (
    <Text style={{ fontSize: size, fontWeight: '800', letterSpacing: -0.8, color: C.ink, fontFamily: F.title }}>
      Cart<Text style={{ color: C.g }}>wise</Text>
    </Text>
  );
}

export function Brand({ sub }: { sub?: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <Logo size={40} />
      <View>
        <Wordmark />
        {sub ? <Text style={{ color: C.mute, fontSize: 13 }}>{sub}</Text> : null}
      </View>
    </View>
  );
}
