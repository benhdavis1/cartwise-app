// Home's savings report: this week, this month and since you started.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { savedTotal, savingsReport } from '../lib/savings';
import type { Saved } from '../lib/types';
import { useApp } from '../lib/state';
import { Card, Note } from '../components/ui';
import { C, money } from '../components/theme';

const parts = (x: Saved) => [
  x.sale > 0 ? `${money(x.sale)} from sales` : '',
  x.pantry > 0 ? `${money(x.pantry)} from food at home` : '',
  x.stores > 0 ? `${money(x.stores)} from splitting stores` : '',
].filter(Boolean).join(' · ');

const sinceLabel = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '');

export function SavingsCard() {
  const { state, result } = useApp();
  const [more, setMore] = useState(false);
  if (!result || !result.ok) return null;
  const rp = savingsReport(state, result);
  const wk = savedTotal(rp.week), mo = savedTotal(rp.month), ev = savedTotal(rp.ever);
  const col = (label: string, v: number, sub: string) => (
    <View style={{ flex: 1 }}>
      <Text style={{ color: C.mute, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      <Text style={{ fontSize: 20, fontWeight: '800', color: v > 0 ? C.g : C.ink, marginTop: 2 }}>{money(v)}</Text>
      {sub ? <Note style={{ fontSize: 12 }}>{sub}</Note> : null}
    </View>
  );
  return (
    <Card>
      <Text style={{ color: C.mute, fontSize: 12, fontWeight: '800' }}>WHAT CARTWISE SAVED</Text>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
        {col('This week', wk, '')}
        {col('This month', mo, '')}
        {col('Since you started', ev, `${rp.weeks} week${rp.weeks === 1 ? '' : 's'}${rp.since ? `, from ${sinceLabel(rp.since)}` : ''}`)}
      </View>
      <Note style={{ marginTop: 8 }}>
        {wk > 0 ? `This week: ${parts(rp.week)}.` : 'Nothing saved on this week\'s plan yet. Sales, food you already have and splitting stores show up here.'}
      </Note>
      {rp.under.weeks > 0 && (
        <Text style={{ marginTop: 6, fontWeight: '700', color: rp.under.amount >= 0 ? C.g : C.warn }}>
          {rp.under.amount >= 0 ? `${money(rp.under.amount)} under budget` : `${money(-rp.under.amount)} over budget`} in {rp.under.weeks} finished week{rp.under.weeks === 1 ? '' : 's'} this month.
        </Text>
      )}
      <Pressable onPress={() => setMore(!more)} hitSlop={6}>
        <Text style={{ color: C.g, fontWeight: '700', marginTop: 8 }}>{more ? 'Hide' : 'How this is counted'}</Text>
      </Pressable>
      {more && (
        <Note style={{ marginTop: 4 }}>
          Sales: the regular price minus the sale price for each pack on the list. Food at home: what the pantry food the meals use would cost to buy again. Splitting stores: the plan against the same list at the single cheapest store. Where prices aren't checked for your store they're estimates, so these are too. Weeks count once you tap Start next week.
        </Note>
      )}
    </Card>
  );
}
