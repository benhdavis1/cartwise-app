// Scan a receipt: the iPhone's Live Text reads the photo (free, on the phone), Cartwise reads
// the text, you check the matches, and the prices become yours for that store.
import React, { useState } from 'react';
import { Keyboard, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { IT, ITEMS } from '../data/catalog';
import { applyReceipt, packPrice, parseReceipt, storesForReceipt, type ReceiptLine } from '../lib/receipt';
import { useApp } from '../lib/state';
import { Btn, Card, Chip, Note } from '../components/ui';
import { C, money } from '../components/theme';
import { storeById } from './parts';

type Row = { l: ReceiptLine; iid: string | null; price: string };

const field = { backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, height: 40, fontSize: 15, color: C.ink };
const num = (s: string) => parseFloat(s.replace(/[^0-9.]/g, ''));

export function ScanReceiptButton({ label = 'Scan a receipt', small = true, kind = 'ghost' }: { label?: string; small?: boolean; kind?: 'primary' | 'ghost' | 'lime' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn small={small} kind={kind} label={label} onPress={() => setOpen(true)} />
      <Modal visible={open} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setOpen(false)}>
        {open && <ReceiptScan onClose={() => setOpen(false)} />}
      </Modal>
    </>
  );
}

function ItemPicker({ onPick }: { onPick: (iid: string | null) => void }) {
  const [q, setQ] = useState('');
  const found = ITEMS.filter((it) => !q || it.n.toLowerCase().includes(q.toLowerCase())).slice(0, 10);
  return (
    <View style={{ marginTop: 8 }}>
      <TextInput value={q} onChangeText={setQ} placeholder="Find the Cartwise item" placeholderTextColor={C.mute} autoFocus style={field} accessibilityLabel="Find the Cartwise item" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
        {found.map((it) => <Chip key={it.id} label={it.n} on={false} onPress={() => onPick(it.id)} />)}
        <Chip label="Not a Cartwise item" on={false} onPress={() => onPick(null)} />
      </View>
    </View>
  );
}

export function ReceiptScan({ onClose }: { onClose: () => void }) {
  const { state, update } = useApp();
  const ins = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [rows, setRows] = useState<Row[] | null>(null);
  const [sid, setSid] = useState('');
  const [total, setTotal] = useState('');
  const [picking, setPicking] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const [chain, setChain] = useState<ReturnType<typeof parseReceipt>['chain']>(null);

  const read = () => {
    Keyboard.dismiss();
    const r = parseReceipt(text);
    if (!r.lines.length) { setErr("Cartwise couldn't find prices in that text. Try copying the whole receipt again."); return; }
    setErr('');
    setRows(r.lines.map((l) => ({ l, iid: l.iid, price: String(packPrice(l) ?? l.price) })));
    setTotal(r.total != null ? r.total.toFixed(2) : '');
    setChain(r.chain);
    setSid(storesForReceipt(state, r.chain)[0] ?? '');
  };

  const save = () => {
    if (!rows || !sid) return;
    const lines: ReceiptLine[] = rows.filter((r) => r.iid).map((r) => ({ ...r.l, iid: r.iid, price: num(r.price), qty: 1, perLb: undefined }));
    const t = num(total);
    const name = storeById(state.stores, sid)?.name ?? 'the store';
    const saved = new Set(lines.filter((l) => l.price > 0 && l.price <= 500).map((l) => l.iid)).size;
    update((d) => { applyReceipt(d, sid, lines, Number.isFinite(t) && t > 0 ? t : null); });
    const parts = [`Saved ${saved} price${saved === 1 ? '' : 's'} for ${name}`];
    if (Number.isFinite(t) && t > 0) parts.push(`logged ${money(t)} to your budget`);
    setDone(parts.join(' and ') + '.');
  };

  const matched = rows ? rows.filter((r) => r.iid).length : 0;
  const stores = storesForReceipt(state, chain);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: ins.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 10 }}>
        <Text style={{ flex: 1, fontSize: 22, fontWeight: '800' }}>Scan a receipt</Text>
        <Btn small kind="ghost" label="Close" onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ins.bottom + 40 }} keyboardShouldPersistTaps="handled">
        {done ? (
          <Card>
            <Text style={{ fontWeight: '800', fontSize: 17, color: C.g }}>{done}</Text>
            <Note style={{ marginTop: 6 }}>Cartwise plans with these prices at this store from now on. They're in your Price book under More, Prices.</Note>
            <Btn label="Done" onPress={onClose} style={{ marginTop: 12 }} />
          </Card>
        ) : !rows ? (
          <Card>
            <Text style={{ fontWeight: '800', fontSize: 16 }}>Get the receipt's words</Text>
            <Note style={{ marginTop: 6 }}>1. Take a photo of the receipt with your Camera.</Note>
            <Note style={{ marginTop: 2 }}>2. Open the photo in Photos. Press and hold on the words, tap Select All, then Copy.</Note>
            <Note style={{ marginTop: 2 }}>3. Come back, press and hold the box below, and tap Paste.</Note>
            <TextInput
              value={text}
              onChangeText={(t) => { setText(t); setErr(''); }}
              multiline
              placeholder="Paste the receipt here"
              placeholderTextColor={C.mute}
              accessibilityLabel="Receipt text"
              style={{ backgroundColor: C.bg, borderRadius: 12, padding: 12, minHeight: 160, fontSize: 14, marginTop: 12, textAlignVertical: 'top', color: C.ink }}
            />
            {!!err && <Text style={{ color: C.warn, marginTop: 6 }}>{err}</Text>}
            <Btn label="Read receipt" disabled={!text.trim()} onPress={read} style={{ marginTop: 12 }} />
            <Note style={{ marginTop: 10, fontSize: 12.5 }}>Your iPhone reads the photo, and the words stay on your phone.</Note>
          </Card>
        ) : (
          <>
            <Card>
              <Text style={{ fontWeight: '800', fontSize: 16 }}>Which store?</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 }}>
                {stores.slice(0, 6).map((id) => <Chip key={id} label={storeById(state.stores, id)?.name ?? id} on={id === sid} onPress={() => setSid(id)} />)}
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
                <Text style={{ fontWeight: '700', flex: 1 }}>Total paid</Text>
                <Text style={{ fontWeight: '700' }}>$</Text>
                <TextInput value={total} onChangeText={setTotal} keyboardType="decimal-pad" placeholder="total" placeholderTextColor={C.mute} accessibilityLabel="Total paid" style={[field, { width: 100 }]} />
              </View>
            </Card>

            <Card>
              <Text style={{ fontWeight: '800', fontSize: 16 }}>{matched} of {rows.length} lines matched</Text>
              <Note style={{ marginTop: 2 }}>Check each match. Prices are for one Cartwise-size pack; fix any that came from a different size.</Note>
              {rows.map((r, i) => (
                <View key={i} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10, marginTop: 6 }}>
                  <Note style={{ fontSize: 12.5 }} numberOfLines={1}>{r.l.name}{r.l.qty > 1 ? ` · ${r.l.qty} @ ${money(r.l.price / r.l.qty)}` : ''}{r.l.perLb ? ` · ${r.l.lb} lb @ ${money(r.l.perLb)}/lb` : ''}</Note>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
                    <Pressable style={{ flex: 1 }} onPress={() => setPicking(picking === i ? null : i)} accessibilityRole="button">
                      {r.iid ? (
                        <Text style={{ fontWeight: '700' }}>{IT[r.iid].n} <Text style={{ fontWeight: '400', color: C.mute }}>{IT[r.iid].sz}</Text></Text>
                      ) : (
                        <Text style={{ color: C.mute }}>Skipped · tap to pick an item</Text>
                      )}
                      <Text style={{ color: C.g, fontWeight: '600', fontSize: 13 }}>{picking === i ? 'Cancel' : 'Change'}</Text>
                    </Pressable>
                    {r.iid && (
                      <>
                        <Text style={{ fontWeight: '700' }}>$</Text>
                        <TextInput value={r.price} onChangeText={(t) => setRows(rows.map((x, j) => (j === i ? { ...x, price: t } : x)))} keyboardType="decimal-pad"
                          accessibilityLabel={`Price for ${IT[r.iid].n}`} style={[field, { width: 78 }]} />
                      </>
                    )}
                  </View>
                  {picking === i && (
                    <ItemPicker onPick={(iid) => {
                      setRows(rows.map((x, j) => (j === i ? { ...x, iid, price: iid ? String(packPrice({ ...x.l, iid }) ?? x.l.price) : x.price } : x)));
                      setPicking(null);
                    }} />
                  )}
                </View>
              ))}
            </Card>

            <Btn label={matched ? `Save ${matched} price${matched === 1 ? '' : 's'}${num(total) > 0 ? ' and log the trip' : ''}` : num(total) > 0 ? 'Log the trip' : 'Nothing to save'}
              disabled={!sid || (!matched && !(num(total) > 0))} onPress={save} />
            <Btn kind="ghost" label="Start over" onPress={() => { setRows(null); setPicking(null); }} style={{ marginTop: 10 }} />
          </>
        )}
      </ScrollView>
    </View>
  );
}
