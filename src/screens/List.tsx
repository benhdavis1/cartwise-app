import React, { useState } from 'react';
import { Pressable, Share, Text, TextInput, View } from 'react-native';
import { IT } from '../data/catalog';
import type { Line } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, H2, Note, Tag } from '../components/ui';
import { C, money } from '../components/theme';
import { Screen, StoreLine, storeById } from './parts';

const CAT_ORDER = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Frozen'];

export function ListScreen() {
  const { state, result, update } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState('');

  if (!result || !result.ok)
    return (
      <Screen sub="Shopping list">
        <Card><Note style={{ fontSize: 14 }}>{result && !result.ok ? result.msg : 'Set up a location first.'}</Note></Card>
      </Screen>
    );

  const buy = result.lines.filter((l) => !l.have);
  const have = result.lines.filter((l) => l.have);
  const gotCount = buy.filter((l) => state.got[l.iid]).length;

  const shareText = () => {
    const parts: string[] = [`Cartwise list, ${money(result.total)}`];
    for (const sid of result.rt.order) {
      const st = storeById(state.stores, sid);
      const ls = buy.filter((l) => l.sid === sid);
      if (!st || !ls.length) continue;
      parts.push('', `${st.name} (${money(result.byStore[sid] ?? 0)})`);
      for (const l of ls) parts.push(`- ${l.pk > 1 ? l.pk + ' x ' : ''}${l.pr.lb}  ${money(l.cost)}`);
    }
    return parts.join('\n');
  };

  const row = (l: Line) => {
    const key = l.sid + l.iid;
    const it = IT[l.iid];
    const got = !!state.got[l.iid];
    const isOpen = open === key;
    const userP = state.userPrices[l.sid]?.[l.iid];
    return (
      <View key={key} style={{ borderTopWidth: 1, borderTopColor: C.line, paddingVertical: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          {!l.have && (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: got }}
              accessibilityLabel={`Got ${it.n}`}
              onPress={() => update((d) => { if (d.got[l.iid]) delete d.got[l.iid]; else d.got[l.iid] = 1; })}
              hitSlop={8}
              style={{ width: 26, height: 26, borderRadius: 8, borderWidth: 2, borderColor: got ? C.g : '#b9c2bd', backgroundColor: got ? C.g : 'transparent', alignItems: 'center', justifyContent: 'center' }}
            >
              {got ? <Text style={{ color: '#fff', fontWeight: '800' }}>✓</Text> : null}
            </Pressable>
          )}
          <Pressable style={{ flex: 1 }} onPress={() => { setOpen(isOpen ? null : key); setDraft(userP != null ? String(userP) : ''); }}>
            <Text style={{ fontWeight: '600', fontSize: 15, textDecorationLine: got ? 'line-through' : 'none', color: got ? C.mute : C.ink }}>
              {l.pk > 1 ? `${l.pk} × ` : ''}{l.pr.lb}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 }}>
              <Tag kind={l.pr.kind} />
              {l.pr.sale != null && <Text style={{ fontSize: 11, fontWeight: '800', color: C.warn }}>SALE</Text>}
              <Note>{money(l.pr.p)} each{l.pr.sale != null ? ` (was ${money(l.pr.sale)})` : ''} · needs about {+l.need.toFixed(1)} {it.ul}</Note>
            </View>
          </Pressable>
          <Text style={{ fontWeight: '800', fontSize: 15 }}>{l.have ? 'have' : money(l.cost)}</Text>
        </View>
        {isOpen && (
          <View style={{ marginTop: 10, marginLeft: l.have ? 0 : 38, gap: 8 }}>
            <Note style={{ fontSize: 12.5 }}>{l.pr.src}.</Note>
            {!l.have && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontWeight: '600' }}>Shelf price $</Text>
                <TextInput
                  value={draft}
                  onChangeText={setDraft}
                  keyboardType="decimal-pad"
                  placeholder={l.pr.p.toFixed(2)}
                  placeholderTextColor={C.mute}
                  style={{ backgroundColor: C.bg, borderRadius: 10, paddingHorizontal: 10, height: 38, width: 90, fontSize: 15 }}
                  accessibilityLabel={`Your price for ${it.n}`}
                />
                <Btn small label="Save" onPress={() => {
                  const v = parseFloat(draft.replace(/[^0-9.]/g, ''));
                  update((d) => {
                    d.userPrices[l.sid] = d.userPrices[l.sid] ?? {};
                    if (Number.isFinite(v) && v > 0) d.userPrices[l.sid][l.iid] = Math.round(v * 100) / 100;
                    else delete d.userPrices[l.sid][l.iid];
                  });
                }} />
                {userP != null && <Btn small kind="ghost" label="Clear" onPress={() => { setDraft(''); update((d) => { delete d.userPrices[l.sid]?.[l.iid]; }); }} />}
              </View>
            )}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              <Btn small kind="ghost" label={l.have ? 'I need to buy it' : 'I already have it'} onPress={() => update((d) => { if (d.have[l.iid]) delete d.have[l.iid]; else d.have[l.iid] = 1; })} />
              <Btn small kind="ghost" label="Never use this" onPress={() => { setOpen(null); update((d) => { d.avoid[l.iid] = 1; }); }} />
            </View>
          </View>
        )}
      </View>
    );
  };

  const avoided = Object.keys(state.avoid);

  return (
    <Screen sub="Shopping list">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <Text style={{ flex: 1, fontSize: 15 }}>
          <Text style={{ fontWeight: '800' }}>{money(result.total)}</Text> · {gotCount} of {buy.length} in the cart
        </Text>
        {gotCount > 0 && <Btn small kind="ghost" label="Uncheck all" onPress={() => update((d) => { d.got = {}; })} />}
        <Btn small label="Share" onPress={() => { Share.share({ message: shareText() }).catch(() => {}); }} />
      </View>

      {result.rt.order.map((sid) => {
        const st = storeById(state.stores, sid);
        const ls = buy.filter((l) => l.sid === sid);
        if (!st || !ls.length) return null;
        return (
          <View key={sid}>
            <H2>{st.name}</H2>
            <Card style={{ paddingVertical: 4 }}>
              <StoreLine st={st} sub={st.address} right={<Text style={{ fontWeight: '800' }}>{money(result.byStore[sid] ?? 0)}</Text>} />
              {CAT_ORDER.flatMap((cat) => {
                const cl = ls.filter((l) => IT[l.iid].c === cat);
                if (!cl.length) return [];
                return [
                  <Text key={cat} style={{ color: C.mute, fontWeight: '700', fontSize: 12, marginTop: 10 }}>{cat.toUpperCase()}</Text>,
                  ...cl.map(row),
                ];
              })}
            </Card>
          </View>
        );
      })}

      {have.length > 0 && (
        <>
          <H2>Already at home</H2>
          <Card style={{ paddingVertical: 4 }}>{have.map(row)}</Card>
        </>
      )}

      {avoided.length > 0 && (
        <>
          <H2>Never use</H2>
          <Card>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {avoided.map((iid) => (
                <Btn key={iid} small kind="ghost" label={`${IT[iid]?.n ?? iid}  ✕`} onPress={() => update((d) => { delete d.avoid[iid]; })} />
              ))}
            </View>
            <Note style={{ marginTop: 8 }}>Tap one to allow it again.</Note>
          </Card>
        </>
      )}
    </Screen>
  );
}
