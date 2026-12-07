// Shopping mode: one store at a time, aisle by aisle, big rows to tick with a thumb, a running
// total, a price check for anything on the shelf, and "done here" to log the trip.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IT } from '../data/catalog';
import { addTrip, weekSpent } from '../lib/budget';
import type { Line } from '../lib/planner';
import { ratePrice, ratingText, recordPrice, unitCompare } from '../lib/prices';
import { useApp } from '../lib/state';
import { Btn, Card, Chip, Note } from '../components/ui';
import { C, money } from '../components/theme';
import { storeById } from './parts';
import { ExtrasShop } from './Extras';
import { aisleOrder, hasLayout, moveAisle, resetAisles } from '../lib/aisles';

const num = (t: string) => parseFloat(t.replace(/[^0-9.]/g, ''));

function Input({ value, onChange, placeholder, label, w = 90 }: { value: string; onChange: (t: string) => void; placeholder: string; label: string; w?: number }) {
  return (
    <TextInput value={value} onChangeText={onChange} keyboardType="decimal-pad" placeholder={placeholder} placeholderTextColor={C.mute} accessibilityLabel={label}
      style={{ backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, height: 42, width: w, fontSize: 16 }} />
  );
}

// Two packs side by side: which one is cheaper for what you get.
export function UnitCompare() {
  const [a, setA] = useState({ p: '', s: '' });
  const [b, setB] = useState({ p: '', s: '' });
  const r = unitCompare({ p: num(a.p), size: num(a.s) }, { p: num(b.p), size: num(b.s) });
  const row = (lbl: string, v: { p: string; s: string }, set: (v: { p: string; s: string }) => void) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
      <Text style={{ fontWeight: '800', width: 18 }}>{lbl}</Text>
      <Text>$</Text>
      <Input value={v.p} onChange={(t) => set({ ...v, p: t })} placeholder="price" label={`Pack ${lbl} price`} />
      <Text>for</Text>
      <Input value={v.s} onChange={(t) => set({ ...v, s: t })} placeholder="size" label={`Pack ${lbl} size`} w={70} />
      <Note>oz, ct…</Note>
    </View>
  );
  return (
    <View>
      <Note>Same thing, two sizes? Type each price and size in the same unit.</Note>
      {row('A', a, setA)}
      {row('B', b, setB)}
      {r && (
        <Text style={{ marginTop: 10, fontWeight: '700', color: r.cheaper === 'same' ? C.mute : C.g }}>
          {r.cheaper === 'same' ? 'About the same per unit.' : `${r.cheaper.toUpperCase()} is ${r.pct}% cheaper per unit (${money(Math.min(r.ua, r.ub))} vs ${money(Math.max(r.ua, r.ub))}).`}
        </Text>
      )}
    </View>
  );
}

export function ShopMode({ onClose }: { onClose: () => void }) {
  const { state, result, update } = useApp();
  const ins = useSafeAreaInsets();
  const order = result && result.ok ? result.rt.order : [];
  const [sid, setSid] = useState(order[0] ?? '');
  const [priceFor, setPriceFor] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [compare, setCompare] = useState(false);
  const [paid, setPaid] = useState('');
  const [logged, setLogged] = useState<Record<string, number>>({});
  const [layout, setLayout] = useState(false);

  if (!result || !result.ok) return null;
  const st = storeById(state.stores, sid);
  const lines = result.lines.filter((l) => !l.have && l.sid === sid);
  const inCart = lines.filter((l) => state.got[l.iid]);
  const cartTotal = inCart.reduce((a, l) => a + l.cost, 0);
  const storeTotal = result.byStore[sid] ?? 0;
  const left = lines.length - inCart.length;
  const spentWeek = weekSpent(state);
  const budget = state.settings.budget;
  const idx = order.indexOf(sid);
  const next = idx >= 0 && idx < order.length - 1 ? order[idx + 1] : null;
  const aisles = aisleOrder(state, sid);

  const row = (l: Line) => {
    const it = IT[l.iid];
    const got = !!state.got[l.iid];
    const open = priceFor === l.iid;
    const v = num(draft);
    const rt = open && v > 0 ? ratePrice(state, l.iid, v, l.pr.u) : null;
    return (
      <View key={l.iid} style={{ borderTopWidth: 1, borderTopColor: C.line }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: got }}
          accessibilityLabel={it.n}
          onPress={() => update((d) => { if (d.got[l.iid]) delete d.got[l.iid]; else d.got[l.iid] = 1; })}
          style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, opacity: pressed ? 0.7 : 1 })}
        >
          <View style={{ width: 34, height: 34, borderRadius: 10, borderWidth: 2, borderColor: got ? C.g : '#b9c2bd', backgroundColor: got ? C.g : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
            {got ? <Text style={{ color: '#fff', fontWeight: '800', fontSize: 18 }}>✓</Text> : null}
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 17, fontWeight: '600', textDecorationLine: got ? 'line-through' : 'none', color: got ? C.mute : C.ink }}>
              {l.pk > 1 ? `${l.pk} × ` : ''}{it.n}
            </Text>
            <Note numberOfLines={1}>{l.pr.lb}{l.pr.sale != null ? ' · on sale' : ''}</Note>
          </View>
          <Pressable hitSlop={8} onPress={() => { setPriceFor(open ? null : l.iid); setDraft(''); }} accessibilityLabel={`Check the price of ${it.n}`}>
            <Text style={{ fontWeight: '800', fontSize: 16, color: open ? C.g : C.ink }}>{money(l.cost)}</Text>
            <Text style={{ fontSize: 10, color: C.mute, textAlign: 'right' }}>check</Text>
          </Pressable>
        </Pressable>
        {open && (
          <View style={{ paddingBottom: 12, marginLeft: 48 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '600' }}>Shelf price $</Text>
              <Input value={draft} onChange={setDraft} placeholder={l.pr.p.toFixed(2)} label={`Shelf price for ${it.n}`} />
              <Btn small label="Save" onPress={() => {
                if (!(v > 0)) return;
                update((d) => {
                  d.userPrices[sid] = d.userPrices[sid] ?? {};
                  d.userPrices[sid][l.iid] = Math.round(v * 100) / 100;
                  recordPrice(d, l.iid, st?.name ?? '', (v / l.pr.u) * it.u);
                });
                setPriceFor(null);
              }} />
            </View>
            {rt && <Text style={{ marginTop: 6, fontWeight: '700', color: rt.kind === 'low' ? C.g : rt.kind === 'high' ? C.warn : C.mute }}>{ratingText(rt)}</Text>}
            <Note style={{ marginTop: 4 }}>For {l.pr.lb}. Saving it updates the plan and teaches Cartwise the usual price.</Note>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 10 }}>
        <Text style={{ flex: 1, fontSize: 22, fontWeight: '800' }}>Shopping</Text>
        <Btn small kind="ghost" label="Close" onPress={onClose} />
      </View>
      {order.length > 1 && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 16 }}>
          {order.map((id) => <Chip key={id} label={storeById(state.stores, id)?.name ?? id} on={id === sid} onPress={() => { setSid(id); setPriceFor(null); setPaid(''); }} />)}
        </View>
      )}
      <View style={{ backgroundColor: C.g, marginHorizontal: 16, borderRadius: 16, padding: 14, marginTop: 4 }}>
        <Text style={{ color: '#fff', fontSize: 20, fontWeight: '800' }}>{money(cartTotal)} in the cart</Text>
        <Text style={{ color: 'rgba(255,255,255,0.85)', marginTop: 2 }}>
          of about {money(storeTotal)} here · {left ? `${left} item${left === 1 ? '' : 's'} left` : 'all done here'}
        </Text>
        <Text style={{ color: C.lime, marginTop: 4, fontWeight: '600' }}>
          Week so far {money(spentWeek + cartTotal)} of {money(budget)} with this cart
        </Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ins.bottom + 40 }} keyboardShouldPersistTaps="handled">
        <Card style={{ paddingVertical: 10 }}>
          <Pressable onPress={() => setLayout(!layout)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '700' }}>Aisle order at {st?.name ?? 'this store'}</Text>
              {!layout && <Note style={{ fontSize: 12.5 }} numberOfLines={1}>{hasLayout(state, sid) ? aisles.join(', ') : 'Set it once so the list follows your walk'}</Note>}
            </View>
            <Text style={{ color: C.g, fontWeight: '700' }}>{layout ? 'Done' : 'Change'}</Text>
          </Pressable>
          {layout && (
            <View style={{ marginTop: 6 }}>
              {aisles.map((cat, i) => (
                <View key={cat} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 }}>
                  <Text style={{ width: 20, color: C.mute, fontWeight: '700' }}>{i + 1}</Text>
                  <Text style={{ flex: 1, fontWeight: '600' }}>{cat}</Text>
                  <Btn small kind="ghost" label="Up" disabled={i === 0} onPress={() => update((d) => { moveAisle(d, sid, cat, -1); })} />
                  <Btn small kind="ghost" label="Down" disabled={i === aisles.length - 1} onPress={() => update((d) => { moveAisle(d, sid, cat, 1); })} />
                </View>
              ))}
              {hasLayout(state, sid) && <Btn small kind="ghost" label="Back to the usual order" onPress={() => update((d) => { resetAisles(d, sid); })} style={{ alignSelf: 'flex-start', marginTop: 6 }} />}
              <Note style={{ fontSize: 12.5, marginTop: 6 }}>Saved for this store only.</Note>
            </View>
          )}
        </Card>
        {aisles.map((cat) => {
          const cl = lines.filter((l) => IT[l.iid].c === cat);
          if (!cl.length) return null;
          return (
            <View key={cat} style={{ marginBottom: 8 }}>
              <Text style={{ color: C.mute, fontWeight: '800', fontSize: 13, marginTop: 8 }}>{cat.toUpperCase()}</Text>
              <Card style={{ paddingVertical: 0, marginTop: 6 }}>{cl.map(row)}</Card>
            </View>
          );
        })}
        {!lines.length && <Note style={{ fontSize: 14 }}>Nothing from the plan to buy at this store.</Note>}
        <ExtrasShop cats={aisles} />

        <Card>
          <Text style={{ fontWeight: '800', fontSize: 16 }}>Done at {st?.name ?? 'this store'}?</Text>
          {logged[sid] != null ? (
            <Text style={{ marginTop: 6, color: C.g, fontWeight: '700' }}>Logged {money(logged[sid])}. It counts toward this week's budget.</Text>
          ) : (
            <>
              <Note style={{ marginTop: 2 }}>Type the total from the receipt to track it against your budget.</Note>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10 }}>
                <Text style={{ fontWeight: '700', fontSize: 18 }}>$</Text>
                <Input value={paid} onChange={setPaid} placeholder={cartTotal ? cartTotal.toFixed(2) : 'total'} label="Total paid" w={120} />
                <Btn small label="Log it" onPress={() => {
                  const v = num(paid) || cartTotal;
                  if (!(v > 0)) return;
                  update((d) => { addTrip(d, v, st?.name ?? 'Store'); });
                  setLogged((x) => ({ ...x, [sid]: Math.round(v * 100) / 100 }));
                  setPaid('');
                }} />
              </View>
            </>
          )}
          {next && <Btn label={`Next: ${storeById(state.stores, next)?.name ?? 'next store'}`} onPress={() => { setSid(next); setPriceFor(null); setPaid(''); }} style={{ marginTop: 12 }} />}
          {!next && <Btn kind="lime" label="Finish" onPress={onClose} style={{ marginTop: 12 }} />}
        </Card>

        <Card>
          <Pressable onPress={() => setCompare(!compare)}>
            <Text style={{ fontWeight: '800', fontSize: 16 }}>Which pack is cheaper?</Text>
            <Text style={{ color: C.g, fontWeight: '700', marginTop: 2 }}>{compare ? 'Hide' : 'Compare two sizes'}</Text>
          </Pressable>
          {compare && <View style={{ marginTop: 8 }}><UnitCompare /></View>}
        </Card>
      </ScrollView>
    </View>
  );
}
