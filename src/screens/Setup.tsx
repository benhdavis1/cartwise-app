// Pieces of the household setup, shared by first-time setup and the More tab, so everything a
// shopper sets up on day one can be changed later in the same way.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { ITEMS, RECIPES, SLOTS } from '../data/catalog';
import { chainByKey } from '../data/chains';
import { cancelWeekly, hasNotifications, scheduleWeekly } from '../lib/device';
import { eligible, miles } from '../lib/planner';
import { DAY_SHORT, reminderLabel, timeLabel, type Reminder } from '../lib/reminder';
import { useApp } from '../lib/state';
import { Btn, Card, Chip, Note, Seg } from '../components/ui';
import { C } from '../components/theme';
import { LocationPicker } from './LocationPicker';

export const CAT_ORDER = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Frozen'];

const Label = ({ children }: { children: React.ReactNode }) => (
  <Text style={{ color: C.mute, fontWeight: '700', fontSize: 12, marginTop: 12, marginBottom: 6 }}>{children}</Text>
);

// A section that opens and closes, so the More pages stay short.
export function Fold({ title, sub, children, start = false }: { title: string; sub?: string; children: React.ReactNode; start?: boolean }) {
  const [open, setOpen] = useState(start);
  return (
    <Card>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 16 }}>{title}</Text>
          {sub ? <Note style={{ marginTop: 2 }} numberOfLines={2}>{sub}</Note> : null}
        </View>
        <Text style={{ color: C.g, fontWeight: '700' }}>{open ? 'Done' : 'Edit'}</Text>
      </Pressable>
      {open && <View style={{ marginTop: 8 }}>{children}</View>}
    </Card>
  );
}

export function LocationEdit({ onDone }: { onDone?: () => void }) {
  const { state } = useApp();
  const [changing, setChanging] = useState(!state.place);
  return (
    <View>
      <Text style={{ fontWeight: '800', fontSize: 17 }}>{state.place?.label ?? 'No location yet'}</Text>
      {state.place && <Note style={{ marginTop: 2 }}>{state.stores.length} grocery stores nearby. Changing it finds new stores and keeps everything else.</Note>}
      {!changing && <Btn small kind="ghost" label="Change location" onPress={() => setChanging(true)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
      {changing && (
        <View style={{ marginTop: 12 }}>
          <LocationPicker sample={false} onDone={() => { setChanging(false); onDone?.(); }} />
          {state.place && <Btn small kind="ghost" label="Cancel" onPress={() => setChanging(false)} style={{ alignSelf: 'flex-start', marginTop: 10 }} />}
        </View>
      )}
    </View>
  );
}

// Which nearby stores the shopper is happy to use, and how many per trip.
export function StoresPick() {
  const { state, update } = useApp();
  const st = state.settings;
  const shown = state.stores.filter((s) => !chainByKey(s.chain).member || st.costco);
  return (
    <View>
      <Note>Tap to turn a store off if you'd never shop there. Cartwise picks the cheapest of the ones that are on.</Note>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
        {shown.map((s) => {
          const mi = state.place ? miles(state.place, s) : null;
          return (
            <Chip
              key={s.id}
              label={`${s.name}${mi != null ? ` · ${mi.toFixed(1)} mi` : ''}`}
              on={state.allowed[s.id] !== false}
              onPress={() => update((d) => { d.allowed[s.id] = d.allowed[s.id] === false; })}
            />
          );
        })}
      </View>
      <Label>STORES PER TRIP</Label>
      <Seg options={[[1, 'One store'], [2, 'Up to two'], [3, 'Up to three']]} value={st.maxStores} onChange={(v) => update((d) => { d.settings.maxStores = v; })} />
      <Note style={{ marginTop: 8 }}>More stops can save money but cost driving time. Cartwise weighs both.</Note>
    </View>
  );
}

// Foods the household doesn't eat. Recipes that need them are skipped; optional extras are left off.
export function DislikesPick() {
  const { state, update } = useApp();
  return (
    <View>
      <Note>Tap anything you don't eat or don't like.</Note>
      {CAT_ORDER.map((cat) => (
        <View key={cat}>
          <Label>{cat.toUpperCase()}</Label>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {ITEMS.filter((it) => it.c === cat).map((it) => (
              <Chip key={it.id} label={it.n} on={!!state.avoid[it.id]} onPress={() => update((d) => { if (d.avoid[it.id]) delete d.avoid[it.id]; else { d.avoid[it.id] = 1; delete d.staples[it.id]; } })} />
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

// Meals the household loves. They're planned more often whenever the budget allows.
export function FavoritesPick() {
  const { state, update } = useApp();
  const slots = SLOTS.filter(([k]) => state.settings.meals[k]);
  return (
    <View>
      <Note>Tap the meals you love. Cartwise plans them more often when they fit the budget. Only meals that fit your diet are shown.</Note>
      {slots.map(([k, l]) => {
        const opts = RECIPES.filter((r) => r.s === k && eligible(r, state));
        if (!opts.length) return null;
        return (
          <View key={k}>
            <Label>{l.toUpperCase()}</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {opts.map((r) => (
                <Chip key={r.id} label={r.n} on={!!state.fav?.[r.id]} onPress={() => update((d) => { d.fav = d.fav ?? {}; if (d.fav[r.id]) delete d.fav[r.id]; else d.fav[r.id] = 1; })} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

// Things bought every week whatever the meals.
export function StaplesPick() {
  const { state, update } = useApp();
  return (
    <View>
      <Note>Tap what you buy every week, whatever the meals, like milk or coffee. They go on every week's list.</Note>
      {CAT_ORDER.map((cat) => {
        const opts = ITEMS.filter((it) => it.c === cat && !state.avoid[it.id]);
        if (!opts.length) return null;
        return (
          <View key={cat}>
            <Label>{cat.toUpperCase()}</Label>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {opts.map((it) => (
                <Chip key={it.id} label={it.n} on={!!state.staples[it.id]} onPress={() => update((d) => { if (d.staples[it.id]) delete d.staples[it.id]; else d.staples[it.id] = 1; })} />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const STEP = 30; // minutes

// The weekly "plan this week's list" reminder: day, time, on or off.
export function ReminderPick() {
  const { state, update } = useApp();
  const r = state.reminder;
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const phone = hasNotifications();

  const apply = async (next: Reminder) => {
    update((d) => { d.reminder = next; });
    if (!phone) {
      setMsg(next.on ? "Set. Cartwise will show a new-week card on your day. Phone notifications need a one-time update on your computer first." : '');
      return;
    }
    setBusy(true);
    if (!next.on) {
      await cancelWeekly();
      setMsg('');
    } else {
      const res = await scheduleWeekly(next);
      if (res.ok) setMsg(`Reminder set for ${reminderLabel(next)}.`);
      else if (res.why === 'denied')
        setMsg('Notifications are off for Expo Go, so the phone can\'t remind you. Turn them on in the iPhone Settings app under Expo Go, then set this again. The new-week card still shows in the app.');
      else setMsg('The phone reminder couldn\'t be set. The new-week card still shows in the app on your day.');
    }
    setBusy(false);
  };

  const mins = r.hour * 60 + r.minute;
  const setMins = (m: number) => {
    const v = ((m % 1440) + 1440) % 1440;
    apply({ ...r, hour: Math.floor(v / 60), minute: v % 60 });
  };

  return (
    <View>
      <Note>Pick when you plan groceries. Cartwise reminds you then, and one tap starts the new week from your staples and favorite meals.</Note>
      <Label>DAY</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {DAY_SHORT.map((d, i) => <Chip key={d} label={d} on={r.day === i + 1} onPress={() => apply({ ...r, day: i + 1 })} />)}
      </View>
      <Label>TIME</Label>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.bg, borderRadius: 14, padding: 8, alignSelf: 'flex-start' }}>
        <Pressable accessibilityLabel="Earlier" onPress={() => setMins(mins - STEP)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20, fontWeight: '600' }}>−</Text>
        </Pressable>
        <Text style={{ fontSize: 18, fontWeight: '800', minWidth: 90, textAlign: 'center' }}>{timeLabel(r.hour, r.minute)}</Text>
        <Pressable accessibilityLabel="Later" onPress={() => setMins(mins + STEP)} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.line, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ fontSize: 20, fontWeight: '600' }}>+</Text>
        </Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 14 }}>
        {r.on ? (
          <Btn small kind="ghost" label="Turn reminder off" disabled={busy} onPress={() => apply({ ...r, on: false })} />
        ) : (
          <Btn small label={`Remind me ${reminderLabel(r)}`} disabled={busy} onPress={() => apply({ ...r, on: true })} />
        )}
      </View>
      {!!msg && <Note style={{ marginTop: 8, fontSize: 13 }}>{msg}</Note>}
      {!msg && r.on && <Note style={{ marginTop: 8, fontSize: 13 }}>On: {reminderLabel(r)}{phone ? '' : ' (in the app; phone notifications need a one-time update on your computer)'}.</Note>}
    </View>
  );
}
