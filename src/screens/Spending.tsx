// The budget tracker: log what each trip actually cost, and see it against the plan and budget.
import React, { useState } from 'react';
import { Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { addTrip, monthBudget, monthSpent, pastWeeks, removeTrip, thisWeekTrips, underBudget } from '../lib/budget';
import { useApp } from '../lib/state';
import { Btn, Card, Chip, Note } from '../components/ui';
import { C, money, money0 } from '../components/theme';
import { storeById } from './parts';
import { ScanReceiptButton } from './Receipt';

const short = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

// Amount and store for one trip. Stores in this week's plan come first.
export function TripForm({ onSaved }: { onSaved?: () => void }) {
  const { state, result, update } = useApp();
  const planStores = result && result.ok ? result.rt.order.map((id) => storeById(state.stores, id)?.name).filter(Boolean) as string[] : [];
  const names = [...new Set([...planStores, ...state.stores.filter((s) => state.allowed[s.id] !== false).map((s) => s.name)])].slice(0, 6);
  const [amt, setAmt] = useState('');
  const [store, setStore] = useState(names[0] ?? 'Store');
  const [err, setErr] = useState('');
  const save = () => {
    const v = parseFloat(amt.replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(v) || v <= 0) { setErr('Type what you paid, like 84.17.'); return; }
    Keyboard.dismiss();
    update((d) => { addTrip(d, v, store); });
    setAmt('');
    setErr('');
    onSaved?.();
  };
  return (
    <View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ fontWeight: '700', fontSize: 18 }}>$</Text>
        <TextInput
          value={amt}
          onChangeText={setAmt}
          keyboardType="decimal-pad"
          placeholder="What you paid"
          placeholderTextColor={C.mute}
          style={{ flex: 1, backgroundColor: C.bg, borderRadius: 12, paddingHorizontal: 12, height: 46, fontSize: 17 }}
          accessibilityLabel="Amount paid"
        />
        <Btn label="Save" onPress={save} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 10 }}>
        {[...names, 'Other'].map((n) => <Chip key={n} label={n} on={store === n} onPress={() => setStore(n)} />)}
      </View>
      {!!err && <Text style={{ color: C.warn, marginTop: 4 }}>{err}</Text>}
    </View>
  );
}

function Bar({ value, max, over }: { value: number; max: number; over: boolean }) {
  const w = max > 0 ? Math.min(1, value / max) : 0;
  return (
    <View style={{ height: 10, borderRadius: 5, backgroundColor: C.line, overflow: 'hidden', marginTop: 8 }}>
      <View style={{ width: `${Math.round(w * 100)}%`, height: 10, backgroundColor: over ? C.warn : C.g }} />
    </View>
  );
}

export function SpendingCard() {
  const { state, result, update } = useApp();
  const [logging, setLogging] = useState(false);
  const [more, setMore] = useState(false);
  const budget = state.settings.budget;
  const trips = thisWeekTrips(state);
  const spent = trips.reduce((a, t) => a + t.amount, 0);
  const planned = result && result.ok ? result.total : null;
  const month = monthSpent(state);
  const mBudget = monthBudget(budget);
  const past = pastWeeks(state).slice(0, 6);
  const under = underBudget(state);
  const now = new Date();
  const monthName = now.toLocaleDateString('en-US', { month: 'long' });

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Text style={{ fontWeight: '800', fontSize: 16, flex: 1 }}>What you've spent</Text>
        {!logging && (
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <ScanReceiptButton label="Scan receipt" />
            <Btn small label="Log a trip" onPress={() => setLogging(true)} />
          </View>
        )}
      </View>
      {trips.length ? (
        <>
          <Text style={{ marginTop: 6, fontSize: 15 }}>
            <Text style={{ fontWeight: '800' }}>{money(spent)}</Text> this week of your {money0(budget)} budget
            {planned != null ? ` (plan ${money(planned)})` : ''}.
          </Text>
          <Bar value={spent} max={budget} over={spent > budget} />
          <Note style={{ marginTop: 6 }}>{spent > budget ? `${money(spent - budget)} over budget.` : `${money(budget - spent)} left this week.`}</Note>
        </>
      ) : (
        <Note style={{ marginTop: 4 }}>After you shop, log what you paid. Cartwise tracks it against your budget and plan, week by week.</Note>
      )}

      {logging && (
        <View style={{ marginTop: 12 }}>
          <TripForm onSaved={() => setLogging(false)} />
          <Btn small kind="ghost" label="Cancel" onPress={() => setLogging(false)} style={{ alignSelf: 'flex-start', marginTop: 6 }} />
        </View>
      )}

      {trips.length > 0 && (
        <View style={{ marginTop: 8 }}>
          {trips.map((t) => (
            <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.line }}>
              <Text style={{ flex: 1 }}>{t.store} · {short(t.at)}</Text>
              <Text style={{ fontWeight: '700', marginRight: 10 }}>{money(t.amount)}</Text>
              <Pressable accessibilityLabel={`Remove ${t.store} trip`} hitSlop={8} onPress={() => update((d) => { removeTrip(d, t.id); })}>
                <Text style={{ color: C.mute, fontSize: 16 }}>✕</Text>
              </Pressable>
            </View>
          ))}
        </View>
      )}

      {(month > 0 || past.length > 0) && (
        <Pressable onPress={() => setMore(!more)} style={{ marginTop: 10 }}>
          <Text style={{ color: C.g, fontWeight: '700' }}>{more ? 'Hide history' : 'Month and past weeks'}</Text>
        </Pressable>
      )}
      {more && (
        <View style={{ marginTop: 8 }}>
          <Text style={{ fontWeight: '700' }}>{monthName}: {money(month)} of about {money0(mBudget)}</Text>
          <Bar value={month} max={mBudget} over={month > mBudget} />
          {past.map((w) => {
            const over = w.budget != null && w.spent > w.budget;
            return (
              <View key={w.at} style={{ flexDirection: 'row', paddingVertical: 6, borderTopWidth: 1, borderTopColor: C.line, marginTop: 6 }}>
                <Text style={{ flex: 1 }}>Week ending {short(w.at)}</Text>
                <Text style={{ fontWeight: '700', color: over ? C.warn : C.ink }}>{money(w.spent)}</Text>
                <Note style={{ marginLeft: 8, alignSelf: 'center' }}>plan {money(w.plan)}</Note>
              </View>
            );
          })}
          {under.weeks > 0 && (
            <Note style={{ marginTop: 8, fontSize: 13 }}>
              {under.amount >= 0 ? `${money(under.amount)} under budget` : `${money(-under.amount)} over budget`} across {under.weeks} logged week{under.weeks === 1 ? '' : 's'}.
            </Note>
          )}
        </View>
      )}
    </Card>
  );
}
