// Your own items on the list: add anything by name, with a price if you know it, once or every week.
import React, { useState } from 'react';
import { Pressable, Switch, Text, TextInput, View } from 'react-native';
import { addExtra, EXTRA_CATS, editExtra, extraLabel, extrasCost, guessCategory, removeExtra, toggleExtraGot } from '../lib/extras';
import type { Extra } from '../lib/types';
import { useApp } from '../lib/state';
import { Btn, Chip, Note } from '../components/ui';
import { C, money } from '../components/theme';

const num = (t: string) => parseFloat(t.replace(/[^0-9.]/g, ''));

const box = (got: boolean, size: number) => ({
  width: size, height: size, borderRadius: size > 30 ? 10 : 8, borderWidth: 2,
  borderColor: got ? C.g : '#b9c2bd', backgroundColor: got ? C.g : 'transparent',
  alignItems: 'center' as const, justifyContent: 'center' as const,
});

const field = { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, height: 40, fontSize: 15 };

function AddForm() {
  const { update } = useApp();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [every, setEvery] = useState(false);
  const [msg, setMsg] = useState('');
  const add = () => {
    const p = price.trim() ? num(price) : undefined;
    if (!name.trim()) { setMsg('Type a name first.'); return; }
    if (p != null && !(p > 0 && p <= 500)) { setMsg('That price looks off. Leave it blank if you are not sure.'); return; }
    update((d) => { addExtra(d, name, { p, every }); });
    setMsg(`Added ${name.trim()}${every ? ', every week' : ''}.`);
    setName(''); setPrice('');
  };
  return (
    <View style={{ gap: 8, marginTop: 10 }}>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput value={name} onChangeText={(t) => { setName(t); setMsg(''); }} placeholder="Paper towels, coffee, birthday candles…" placeholderTextColor={C.mute}
          returnKeyType="done" onSubmitEditing={add} accessibilityLabel="Item name" style={[field, { flex: 1 }]} />
        <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="$ price" placeholderTextColor={C.mute}
          accessibilityLabel="Price, optional" style={[field, { width: 84 }]} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Switch value={every} onValueChange={setEvery} trackColor={{ true: C.g }} accessibilityLabel="Every week" />
        <Text style={{ flex: 1 }}>Every week</Text>
        <Btn small label="Add" onPress={add} />
      </View>
      {msg ? <Note>{msg}</Note> : <Note>Price is optional. With one, it counts toward your total.</Note>}
    </View>
  );
}

function ExtraRow({ x, big }: { x: Extra; big?: boolean }) {
  const { update } = useApp();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(x.p != null ? String(x.p) : '');
  const got = !!x.got;
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: big ? 14 : 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: big ? 14 : 12 }}>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: got }} accessibilityLabel={`Got ${x.n}`} hitSlop={8}
          onPress={() => update((d) => toggleExtraGot(d, x.id))} style={box(got, big ? 34 : 26)}>
          {got ? <Text style={{ color: '#fff', fontWeight: '800', fontSize: big ? 18 : 14 }}>✓</Text> : null}
        </Pressable>
        <Pressable style={{ flex: 1 }} onPress={() => setOpen(!open)} accessibilityLabel={`${x.n}, tap to change`}>
          <Text style={{ fontWeight: '600', fontSize: big ? 17 : 15, textDecorationLine: got ? 'line-through' : 'none', color: got ? C.mute : C.ink }}>{extraLabel(x)}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
            <Text style={{ fontSize: 11, fontWeight: '800', color: C.g }}>YOURS</Text>
            {x.every && <Text style={{ fontSize: 11, fontWeight: '800', color: C.g }}>EVERY WEEK</Text>}
            {!big && <Note>{x.c}</Note>}
          </View>
        </Pressable>
        <Text style={{ fontWeight: '800', fontSize: big ? 16 : 15, color: x.p != null ? C.ink : C.mute }}>{x.p != null ? money(x.p * x.qty) : 'no price'}</Text>
      </View>
      {open && (
        <View style={{ marginTop: 10, marginLeft: big ? 48 : 38, gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Btn small kind="ghost" label="−" onPress={() => update((d) => editExtra(d, x.id, { qty: x.qty - 1 }))} />
            <Text style={{ fontWeight: '700', minWidth: 22, textAlign: 'center' }}>{x.qty}</Text>
            <Btn small kind="ghost" label="+" onPress={() => update((d) => editExtra(d, x.id, { qty: x.qty + 1 }))} />
            <Text style={{ marginLeft: 8, fontWeight: '600' }}>$</Text>
            <TextInput value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="each" placeholderTextColor={C.mute}
              accessibilityLabel={`Price for one ${x.n}`} style={[field, { width: 80 }]} />
            <Btn small label="Save" onPress={() => { const v = num(price); update((d) => editExtra(d, x.id, { p: v > 0 ? v : undefined })); }} />
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Switch value={!!x.every} onValueChange={(v) => update((d) => editExtra(d, x.id, { every: v ? 1 : undefined }))} trackColor={{ true: C.g }} accessibilityLabel="Every week" />
            <Text>Every week</Text>
          </View>
          <Text style={{ color: C.mute, fontWeight: '700', fontSize: 12 }}>AISLE</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {EXTRA_CATS.map((c) => <Chip key={c} label={c} on={x.c === c} onPress={() => update((d) => editExtra(d, x.id, { c }))} />)}
          </View>
          <Btn small kind="ghost" label="Remove from list" style={{ alignSelf: 'flex-start' }} onPress={() => update((d) => removeExtra(d, x.id))} />
        </View>
      )}
    </View>
  );
}

// The list's "Your own items" card body.
export function ExtrasEdit() {
  const { state } = useApp();
  const xs = state.extras ?? [];
  const cost = extrasCost(state);
  return (
    <View>
      <Note>Anything Cartwise doesn't plan meals with: paper towels, coffee, a favorite brand. Tick them off like the rest.</Note>
      {xs.map((x) => <ExtraRow key={x.id} x={x} />)}
      {cost.priced > 0 && <Note style={{ marginTop: 8 }}>{money(cost.total)} for the ones with a price{cost.unpriced ? `, plus ${cost.unpriced} without one` : ''}.</Note>}
      <AddForm />
    </View>
  );
}

// Shopping mode: your items by aisle, with big rows. They're the same at every store.
export function ExtrasShop({ cats }: { cats: string[] }) {
  const { state } = useApp();
  const xs = (state.extras ?? []);
  if (!xs.length) return null;
  const order = [...cats, ...EXTRA_CATS.filter((c) => !cats.includes(c))];
  return (
    <View style={{ marginBottom: 8 }}>
      <Text style={{ color: C.mute, fontWeight: '800', fontSize: 13, marginTop: 8 }}>YOUR OWN ITEMS (ANY STORE)</Text>
      <View style={{ backgroundColor: C.card, borderRadius: 16, paddingHorizontal: 16, marginTop: 6, marginBottom: 12 }}>
        {order.flatMap((c) => xs.filter((x) => (EXTRA_CATS.includes(x.c) ? x.c : guessCategory(x.n)) === c).map((x) => <ExtraRow key={x.id} x={x} big />))}
      </View>
    </View>
  );
}
