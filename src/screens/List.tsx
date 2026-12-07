import React, { useState } from 'react';
import { Alert, Modal, Pressable, Share, Text, TextInput, View } from 'react-native';
import { IT, ITEMS } from '../data/catalog';
import { closeWeek } from '../lib/weeks';
import type { Line } from '../lib/planner';
import { useApp } from '../lib/state';
import { Btn, Card, H2, Note, Tag } from '../components/ui';
import { C, money } from '../components/theme';
import { Screen, StoreLine, storeById } from './parts';
import { PantryEdit } from './Pantry';
import { Fold } from './Setup';
import { TripForm } from './Spending';
import { ShopMode } from './Shop';
import { ratePrice, ratingText, recordPrice } from '../lib/prices';
import { packsLabel } from '../lib/pantry';
import { extraLabel, extrasCost } from '../lib/extras';
import { ExtrasEdit } from './Extras';

const CAT_ORDER = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Frozen'];

export function ListScreen() {
  const { state, result, update } = useApp();
  const [open, setOpen] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [addingStaple, setAddingStaple] = useState(false);
  const [shopping, setShopping] = useState(false);

  if (!result || !result.ok)
    return (
      <Screen sub="Shopping list">
        <Card><Note style={{ fontSize: 14 }}>{result && !result.ok ? result.msg : 'Set up a location first.'}</Note></Card>
      </Screen>
    );

  const buy = result.lines.filter((l) => !l.have);
  const have = result.lines.filter((l) => l.have);
  const extras = state.extras ?? [];
  const xc = extrasCost(state);
  const gotCount = buy.filter((l) => state.got[l.iid]).length + extras.filter((x) => x.got).length;
  const itemCount = buy.length + extras.length;

  const shareText = () => {
    const parts: string[] = [`Cartwise list, ${money(result.total + xc.total)}`];
    for (const sid of result.rt.order) {
      const st = storeById(state.stores, sid);
      const ls = buy.filter((l) => l.sid === sid);
      if (!st || !ls.length) continue;
      parts.push('', `${st.name} (${money(result.byStore[sid] ?? 0)})`);
      for (const l of ls) parts.push(`- ${l.pk > 1 ? l.pk + ' x ' : ''}${l.pr.lb}  ${money(l.cost)}`);
    }
    if (extras.length) {
      parts.push('', 'Also');
      for (const x of extras) parts.push(`- ${extraLabel(x)}${x.p != null ? `  ${money(x.p * x.qty)}` : ''}`);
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
              {l.staple && <Text style={{ fontSize: 11, fontWeight: '800', color: C.g }}>STAPLE</Text>}
              {l.pr.sale != null && <Text style={{ fontSize: 11, fontWeight: '800', color: C.warn }}>SALE</Text>}
              {l.pantry ? (
                <Note>Covered by your pantry this week</Note>
              ) : (
                <Note>{money(l.pr.p)} each{l.pr.sale != null ? ` (was ${money(l.pr.sale)})` : ''} · needs about {+l.need.toFixed(1)} {it.ul}{l.fromPantry ? ` more (${+l.fromPantry.toFixed(1)} from your pantry)` : ''}</Note>
              )}
            </View>
          </Pressable>
          <Text style={{ fontWeight: '800', fontSize: 15 }}>{l.pantry ? 'pantry' : l.have ? 'have' : money(l.cost)}</Text>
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
                    if (Number.isFinite(v) && v > 0) recordPrice(d, l.iid, storeById(d.stores, l.sid)?.name ?? '', (v / l.pr.u) * it.u);
                    if (Number.isFinite(v) && v > 0) d.userPrices[l.sid][l.iid] = Math.round(v * 100) / 100;
                    else delete d.userPrices[l.sid][l.iid];
                  });
                }} />
                {userP != null && <Btn small kind="ghost" label="Clear" onPress={() => { setDraft(''); update((d) => { delete d.userPrices[l.sid]?.[l.iid]; }); }} />}
              </View>
            )}
            {!l.have && (() => {
              const v = parseFloat(draft.replace(/[^0-9.]/g, ''));
              const rt = v > 0 ? ratePrice(state, l.iid, v, l.pr.u) : null;
              return rt ? <Text style={{ fontWeight: '700', color: rt.kind === 'low' ? C.g : rt.kind === 'high' ? C.warn : C.mute }}>{ratingText(rt)}</Text> : null;
            })()}
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
              {!l.pantry && <Btn small kind="ghost" label={l.have ? 'I need to buy it' : 'I already have it'} onPress={() => update((d) => { if (d.have[l.iid]) delete d.have[l.iid]; else d.have[l.iid] = 1; })} />}
              <Btn small kind="ghost" label="Never use this" onPress={() => { setOpen(null); update((d) => { d.avoid[l.iid] = 1; }); }} />
            </View>
          </View>
        )}
      </View>
    );
  };

  const avoided = Object.keys(state.avoid);
  const staples = Object.keys(state.staples ?? {}).filter((iid) => IT[iid]);
  const pantryIds = Object.keys(state.pantry ?? {}).filter((iid) => IT[iid]);

  return (
    <Screen sub="Shopping list">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
        <Text style={{ flex: 1, fontSize: 15 }}>
          <Text style={{ fontWeight: '800' }}>{money(result.total + xc.total)}</Text> · {gotCount} of {itemCount} in the cart
        </Text>
        {gotCount > 0 && <Btn small kind="ghost" label="Uncheck all" onPress={() => update((d) => { d.got = {}; for (const x of d.extras ?? []) delete x.got; })} />}
        <Btn small kind="ghost" label="Share" onPress={() => { Share.share({ message: shareText() }).catch(() => {}); }} />
      </View>
      <Btn kind="lime" label="Start shopping" onPress={() => setShopping(true)} style={{ marginTop: 8 }} />
      <Modal visible={shopping} animationType="slide" presentationStyle="fullScreen" onRequestClose={() => setShopping(false)}>
        {shopping && <ShopMode onClose={() => setShopping(false)} />}
      </Modal>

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

      <H2>Your own items</H2>
      <Card style={{ paddingBottom: 14 }}>
        <ExtrasEdit />
      </Card>

      <H2>At home</H2>
      <Fold title="Pantry" sub={pantryIds.length ? pantryIds.map((iid) => `${IT[iid].n} (${packsLabel(iid, state.pantry[iid])})`).join(', ') : "Nothing yet. Add what's at home and the list gets shorter."}>
        <PantryEdit />
      </Fold>

      <H2>Staples</H2>
      <Card>
        <Note>Things you buy every week, whatever the meals. They're added to the list and priced like everything else.</Note>
        {staples.length > 0 && (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
            {staples.map((iid) => (
              <Btn key={iid} small kind="ghost" label={`${state.staples[iid] > 1 ? state.staples[iid] + ' × ' : ''}${IT[iid]?.n ?? iid}  ✕`} onPress={() => update((d) => { delete d.staples[iid]; })} />
            ))}
          </View>
        )}
        <Btn small label={addingStaple ? 'Done adding' : 'Add staples'} kind={addingStaple ? 'ghost' : 'primary'} onPress={() => setAddingStaple(!addingStaple)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        {addingStaple && CAT_ORDER.map((cat) => {
          const opts = ITEMS.filter((it) => it.c === cat && !state.staples[it.id] && !state.avoid[it.id]);
          if (!opts.length) return null;
          return (
            <View key={cat} style={{ marginTop: 10 }}>
              <Text style={{ color: C.mute, fontWeight: '700', fontSize: 12 }}>{cat.toUpperCase()}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                {opts.map((it) => (
                  <Btn key={it.id} small kind="ghost" label={`+ ${it.n}`} onPress={() => update((d) => { d.staples[it.id] = 1; })} />
                ))}
              </View>
            </View>
          );
        })}
        {staples.length > 0 && <Note style={{ marginTop: 8 }}>Tap a staple to remove it.</Note>}
      </Card>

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
      <H2>Done shopping?</H2>
      <Card>
        <Text style={{ fontWeight: '700', marginBottom: 8 }}>Log what you paid</Text>
        <TripForm />
        <Note style={{ marginTop: 6, marginBottom: 12 }}>Your trips show on Home against the budget.</Note>
        <Note>Start next week to save this one, clear the check marks, keep your every-week items, move leftovers into your pantry and plan new meals with today's prices. Past weeks are under You.</Note>
        <Btn small label="Start next week" style={{ alignSelf: 'flex-start', marginTop: 10 }} onPress={() =>
          Alert.alert('Start next week?', `This week (${money(result.total)}) is saved under You, and the list starts fresh.`, [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Start next week', onPress: () => update((d) => { closeWeek(d, result); }) },
          ])
        } />
      </Card>
    </Screen>
  );
}
