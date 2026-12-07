// Price book: what you paid for each item, where, and where it's usually cheapest.
import React, { useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { priceBook, removePrice, shortDate } from '../lib/priceBook';
import { useApp } from '../lib/state';
import { Btn, Note } from '../components/ui';
import { C, money } from '../components/theme';

const field = { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, height: 40, fontSize: 15, color: C.ink };

export function priceBookSub(n: number): string {
  return n ? `${n} item${n === 1 ? '' : 's'} with prices you typed` : 'Prices you type while shopping show up here';
}

export function PriceBookView() {
  const { state, update } = useApp();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState<string | null>(null);
  const all = priceBook(state);
  const rows = q ? priceBook(state, q) : all;

  if (!all.length) {
    return <Note>When you type a shelf price on the List or in shopping mode, it's kept here, so you can see what you paid and which store is cheaper for that item.</Note>;
  }

  return (
    <View>
      {all.length > 6 && (
        <TextInput value={q} onChangeText={setQ} placeholder="Find an item" placeholderTextColor={C.mute} accessibilityLabel="Find an item" style={[field, { marginBottom: 6 }]} />
      )}
      {!rows.length && <Note>No item matches that.</Note>}
      {rows.map((r) => {
        const isOpen = open === r.iid;
        return (
          <View key={r.iid} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
            <Pressable onPress={() => setOpen(isOpen ? null : r.iid)} accessibilityRole="button" accessibilityLabel={`${r.name}, last ${money(r.last.p)}`}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Text style={{ flex: 1, fontWeight: '700' }}>{r.name} <Text style={{ fontWeight: '400', color: C.mute }}>{r.size}</Text></Text>
                <Text style={{ fontWeight: '800' }}>{money(r.last.p)}</Text>
              </View>
              <Note style={{ fontSize: 13 }}>
                Last at {r.last.store || 'a store'}, {shortDate(r.last.at)}
                {r.n > 1 ? ` · low ${money(r.low.p)}, high ${money(r.high.p)}` : ''}
              </Note>
              {r.best && <Text style={{ fontSize: 13, color: C.g, fontWeight: '600', marginTop: 2 }}>Usually cheapest at {r.best.store} ({money(r.best.avg)})</Text>}
            </Pressable>
            {isOpen && (
              <View style={{ marginTop: 8, gap: 6 }}>
                {r.usual != null && <Note style={{ fontSize: 13 }}>Usual price, counting store prices too: {money(r.usual)}</Note>}
                {r.history.map((x) => (
                  <View key={x.at + x.p} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={{ flex: 1, fontSize: 14 }}>{shortDate(x.at)} · {x.store || 'a store'}</Text>
                    <Text style={{ fontWeight: '700', fontSize: 14 }}>{money(x.p)}</Text>
                    <Btn small kind="ghost" label="Remove" onPress={() =>
                      Alert.alert('Remove this price?', `${money(x.p)} at ${x.store || 'a store'} on ${shortDate(x.at)}`, [
                        { text: 'Keep', style: 'cancel' },
                        { text: 'Remove', style: 'destructive', onPress: () => update((d) => { removePrice(d, r.iid, x.at, x.p); }) },
                      ])} />
                  </View>
                ))}
              </View>
            )}
          </View>
        );
      })}
      <Note style={{ fontSize: 12.5, marginTop: 6 }}>Prices are per pack, as you typed them. Tap an item to see each price or remove a typo.</Note>
    </View>
  );
}
