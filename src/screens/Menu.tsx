// A plain row that opens something: used by the More menu and Home's short links.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Note } from '../components/ui';
import { C } from '../components/theme';

export function MenuRow({ title, sub, onPress, first }: { title: string; sub?: string; onPress: () => void; first?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={sub ? `${title}. ${sub}` : title}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 13, borderTopWidth: first ? 0 : 1, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}
    >
      <View style={{ flex: 1 }}>
        <Text style={{ fontWeight: '700', fontSize: 16 }}>{title}</Text>
        {sub ? <Note style={{ marginTop: 2 }} numberOfLines={2}>{sub}</Note> : null}
      </View>
      <Text style={{ color: C.mute, fontSize: 22, fontWeight: '300' }}>›</Text>
    </Pressable>
  );
}

// The top of a page inside More: a back link and a title.
export function PageTop({ title, onBack, note }: { title: string; onBack: () => void; note?: string }) {
  return (
    <View style={{ marginBottom: 10 }}>
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back to More" hitSlop={10} style={{ alignSelf: 'flex-start' }}>
        <Text style={{ color: C.g, fontWeight: '700', fontSize: 15 }}>‹ More</Text>
      </Pressable>
      <Text style={{ fontSize: 24, fontWeight: '800', marginTop: 8, letterSpacing: -0.4 }}>{title}</Text>
      {note ? <Note style={{ marginTop: 4, fontSize: 14 }}>{note}</Note> : null}
    </View>
  );
}
