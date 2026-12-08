import React from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { DIETS, SLOTS } from '../data/catalog';
import { useApp } from '../lib/state';
import { repeatWeek, suggestedStaples } from '../lib/weeks';
import { IT } from '../data/catalog';
import { Btn, Card, Chip, H2, Note, Seg, Stepper } from '../components/ui';
import { C, money, money0 } from '../components/theme';
import { BudgetPicker, Screen } from './parts';
import { DislikesPick, Fold, FavoritesPick, LocationEdit, ReminderPick, StaplesPick, StoresPick } from './Setup';
import { reminderLabel } from '../lib/reminder';
import { cancelWeekly } from '../lib/device';
import { PantryEdit } from './Pantry';
import { BackupEdit } from './Backup';
import { PriceBookView, priceBookSub } from './PriceBook';
import { priceBook } from '../lib/priceBook';
import { RC } from '../data/catalog';

export function You() {
  const { state, update, reset } = useApp();
  const st = state.settings;
  const set = (fn: (s: typeof st) => void) => update((d) => { fn(d.settings); });
  const sugg = suggestedStaples(state);
  const weeks = state.weeks ?? [];
  const favNames = Object.keys(state.fav ?? {}).map((id) => RC[id]?.n).filter(Boolean) as string[];
  const stapleNames = Object.keys(state.staples ?? {}).map((id) => IT[id]?.n).filter(Boolean) as string[];
  const pantryNames = Object.keys(state.pantry ?? {}).map((id) => IT[id]?.n).filter(Boolean) as string[];
  const skipNames = Object.keys(state.avoid ?? {}).map((id) => IT[id]?.n).filter(Boolean) as string[];

  return (
    <Screen sub="Household and settings">
      {sugg.length > 0 && (
        <Card style={{ marginBottom: 14 }}>
          <Text style={{ fontWeight: '700' }}>You buy these almost every week</Text>
          <Note style={{ marginTop: 4 }}>{sugg.map((iid) => IT[iid]?.n ?? iid).join(', ')}. Make them staples so they're always on the list?</Note>
          <Btn small label="Make them staples" onPress={() => update((d) => { for (const iid of sugg) d.staples[iid] = 1; })} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </Card>
      )}

      <Card>
        <Note>SHOPPING NEAR</Note>
        <View style={{ marginTop: 2 }}><LocationEdit /></View>
      </Card>

      <Fold title="Weekly reminder" sub={state.reminder?.on ? reminderLabel(state.reminder) : 'Off. Pick the day you plan groceries.'}>
        <ReminderPick />
      </Fold>
      <Fold title="Stores you like" sub={`${state.stores.filter((s) => state.allowed[s.id] !== false).length} of ${state.stores.length} on · ${st.maxStores === 1 ? 'one store' : `up to ${st.maxStores}`} per trip`}>
        <StoresPick />
      </Fold>
      <Fold title="Meals you love" sub={favNames.length ? favNames.join(', ') : 'None picked yet.'}>
        <FavoritesPick />
      </Fold>
      <Fold title="Every-week staples" sub={stapleNames.length ? stapleNames.join(', ') : 'None yet.'}>
        <StaplesPick />
      </Fold>
      <Fold title="Pantry" sub={pantryNames.length ? pantryNames.join(', ') : "Nothing yet. What's at home comes off the list."}>
        <PantryEdit />
      </Fold>
      <Fold title="Foods you skip" sub={skipNames.length ? skipNames.join(', ') : 'None.'}>
        <DislikesPick />
      </Fold>

      <H2>Household</H2>
      <Stepper label="Adults" hint="13 and up" value={st.adults} min={0} max={10} onChange={(v) => set((s) => { s.adults = v; })} />
      <Stepper label="Kids" hint="under 13" value={st.kids} min={0} max={10} onChange={(v) => set((s) => { s.kids = v; })} />
      <Stepper label="Days to plan" value={st.days} min={1} max={14} onChange={(v) => set((s) => { s.days = v; })} />

      <H2>Budget: {money0(st.budget)}</H2>
      <BudgetPicker />
      <View style={{ height: 8 }} />
      <Seg options={[['best', 'Best meals within budget'], ['low', 'Spend as little as possible']]} value={st.spend} onChange={(v) => set((s) => { s.spend = v; })} />

      <H2>Meals</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {SLOTS.map(([k, l]) => <Chip key={k} label={l} on={!!st.meals[k]} onPress={() => set((s) => { s.meals[k] = s.meals[k] ? 0 : 1; })} />)}
      </View>
      <Stepper label="Different recipes per meal" hint="more variety can cost more" value={st.variety} min={1} max={7} onChange={(v) => set((s) => { s.variety = v; })} />

      <H2>Diet</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {DIETS.map(([k, l]) => <Chip key={k} label={l} on={!!st.diet[k]} onPress={() => set((s) => { s.diet[k] = s.diet[k] ? 0 : 1; })} />)}
      </View>

      <H2>Trip</H2>
      <Seg options={[['balanced', 'Weigh my time'], ['cheapest', 'Cheapest, any drive']]} value={st.objective} onChange={(v) => set((s) => { s.objective = v; })} />
      {st.objective === 'balanced' && (
        <>
          <View style={{ height: 10 }} />
          <Stepper label={`My time is worth ${money0(st.timeValue)}/hr`} value={st.timeValue / 5} min={0} max={20} onChange={(v) => set((s) => { s.timeValue = v * 5; })} />
          <Note>An extra stop has to save more than the driving and shopping time costs you.</Note>
        </>
      )}

      {weeks.length > 0 && (
        <>
          <H2>Past weeks</H2>
          <Card style={{ paddingVertical: 6 }}>
            {weeks.map((w, i) => (
              <View key={w.at} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: '#e5e9e7' }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: '600' }}>Week ending {new Date(w.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · plan {money(w.total)}</Text>
                  <Note style={{ fontSize: 12.5 }}>{w.spent != null ? `Spent ${money(w.spent)} · ` : ''}{w.stores.join(', ')} · {w.got.length} items checked off</Note>
                </View>
                <Btn small kind="ghost" label="Same meals" onPress={() => update((d) => { repeatWeek(d, w); })} />
              </View>
            ))}
          </Card>
          <Note>Same meals plans that week's meals again, priced with today's prices.</Note>
        </>
      )}

      <H2>Prices</H2>
      <Fold title="Price book" sub={priceBookSub(priceBook(state).length)}>
        <PriceBookView />
      </Fold>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700' }}>Share prices with other shoppers</Text>
          <Note style={{ marginTop: 2 }}>
            Prices you scan or type go to one shared list for each store, with no name or account, and you get theirs back. A price counts once two shoppers agree.
          </Note>
        </View>
        <Switch value={st.share !== false} onValueChange={(v) => update((d) => { d.settings.share = v; })} trackColor={{ true: C.g }} accessibilityLabel="Share prices with other shoppers" />
      </Card>

      <H2>Back up</H2>
      <Fold title="Back up and restore" sub="Keep a copy of your setup, prices and history">
        <BackupEdit />
      </Fold>

      <H2>About</H2>
      <Note style={{ fontSize: 13 }}>
        Cartwise test build. Reference prices were read on marianos.com on Dec 4, 2026. Other stores use checked prices where Cartwise has them, your own prices, or an estimate from the chain's price level. Your household, stores, meals and reminder are saved on this phone only. Shared prices (if on) send only a store, its item prices and a random ID made by the app.
      </Note>
      <Btn
        kind="ghost"
        label="Start over"
        style={{ marginTop: 16 }}
        onPress={() =>
          Alert.alert('Start over?', 'This clears your location, stores, prices, settings and weekly reminder on this phone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Start over', style: 'destructive', onPress: () => { cancelWeekly(); reset(); } },
          ])
        }
      />
    </Screen>
  );
}
