// The More tab: one plain menu, each row opening its own page. Everything that used to crowd
// Home and the old You tab lives here, grouped by what the shopper is trying to do.
import React from 'react';
import { Alert, Switch, Text, View } from 'react-native';
import { DIETS, IT, RC, SLOTS } from '../data/catalog';
import { useNav, type MorePage } from '../lib/nav';
import { useApp } from '../lib/state';
import { repeatWeek, suggestedStaples } from '../lib/weeks';
import { reminderLabel } from '../lib/reminder';
import { cancelWeekly } from '../lib/device';
import { priceBook } from '../lib/priceBook';
import { Btn, Card, Chip, H2, Note, Seg, Stepper } from '../components/ui';
import { C, money, money0 } from '../components/theme';
import { BudgetPicker, Screen } from './parts';
import { DislikesPick, Fold, FavoritesPick, LocationEdit, ReminderPick, StaplesPick } from './Setup';
import { PantryEdit } from './Pantry';
import { BackupEdit } from './Backup';
import { PriceBookView, priceBookSub } from './PriceBook';
import { SpendingCard } from './Spending';
import { SavingsCard } from './Savings';
import { ScanReceiptButton } from './Receipt';
import { CompareView, DealsView } from './PlanMore';
import { MenuRow, PageTop } from './Menu';

const TITLES: Record<MorePage, string> = {
  household: 'Household and budget',
  food: 'Food and meals',
  reminder: 'Weekly reminder',
  spending: 'What you spent',
  savings: 'What Cartwise saved',
  deals: 'Deals and coupons',
  compare: 'Cheaper ways to shop',
  prices: 'Prices',
  past: 'Past weeks',
  backup: 'Back up or start over',
  about: 'About Cartwise',
};

function Household() {
  const { state, update } = useApp();
  const st = state.settings;
  const set = (fn: (s: typeof st) => void) => update((d) => { fn(d.settings); });
  return (
    <>
      <Card>
        <Note>SHOPPING NEAR</Note>
        <View style={{ marginTop: 2 }}><LocationEdit /></View>
      </Card>
      <H2>Weekly budget: {money0(st.budget)}</H2>
      <BudgetPicker />
      <View style={{ height: 8 }} />
      <Seg options={[['best', 'Best meals within budget'], ['low', 'Spend as little as possible']]} value={st.spend} onChange={(v) => set((s) => { s.spend = v; })} />
      <H2>Who you're feeding</H2>
      <Stepper label="Adults" hint="13 and up" value={st.adults} min={0} max={10} onChange={(v) => set((s) => { s.adults = v; })} />
      <Stepper label="Kids" hint="under 13" value={st.kids} min={0} max={10} onChange={(v) => set((s) => { s.kids = v; })} />
      <Stepper label="Days to plan" value={st.days} min={1} max={14} onChange={(v) => set((s) => { s.days = v; })} />
      <H2>Trips</H2>
      <Seg options={[['balanced', 'Keep driving short'], ['cheapest', 'Cheapest, any drive']]} value={st.objective} onChange={(v) => set((s) => { s.objective = v; })} />
      {st.objective === 'balanced' && (
        <>
          <View style={{ height: 10 }} />
          <Stepper label={`My time is worth ${money0(st.timeValue)}/hr`} value={st.timeValue / 5} min={0} max={20} onChange={(v) => set((s) => { s.timeValue = v * 5; })} />
          <Note>An extra stop has to save more than the driving and shopping time costs you.</Note>
        </>
      )}
    </>
  );
}

function Food() {
  const { state, update } = useApp();
  const st = state.settings;
  const set = (fn: (s: typeof st) => void) => update((d) => { fn(d.settings); });
  const sugg = suggestedStaples(state);
  const names = (ids: string[], from: Record<string, { n: string }>) => ids.map((id) => from[id]?.n).filter(Boolean).join(', ');
  return (
    <>
      {sugg.length > 0 && (
        <Card style={{ backgroundColor: C.gl }}>
          <Text style={{ fontWeight: '700' }}>You buy these almost every week</Text>
          <Note style={{ marginTop: 4 }}>{sugg.map((iid) => IT[iid]?.n ?? iid).join(', ')}. Put them on the list every week?</Note>
          <Btn small label="Yes, every week" onPress={() => update((d) => { for (const iid of sugg) d.staples[iid] = 1; })} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
        </Card>
      )}
      <H2>Meals to plan</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {SLOTS.map(([k, l]) => <Chip key={k} label={l} on={!!st.meals[k]} onPress={() => set((s) => { s.meals[k] = s.meals[k] ? 0 : 1; })} />)}
      </View>
      <Stepper label="Different recipes per meal" hint="more variety can cost more" value={st.variety} min={1} max={7} onChange={(v) => set((s) => { s.variety = v; })} />
      <H2>Diet</H2>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
        {DIETS.map(([k, l]) => <Chip key={k} label={l} on={!!st.diet[k]} onPress={() => set((s) => { s.diet[k] = s.diet[k] ? 0 : 1; })} />)}
      </View>
      <Fold title="Meals you love" sub={names(Object.keys(state.fav ?? {}), RC) || 'None picked yet.'}>
        <FavoritesPick />
      </Fold>
      <Fold title="Bought every week" sub={names(Object.keys(state.staples ?? {}), IT) || 'Nothing yet. Milk, eggs, coffee…'}>
        <StaplesPick />
      </Fold>
      <Fold title="Food already at home" sub={names(Object.keys(state.pantry ?? {}), IT) || "Nothing yet. What's at home comes off the list."}>
        <PantryEdit />
      </Fold>
      <Fold title="Foods you skip" sub={names(Object.keys(state.avoid ?? {}), IT) || 'None.'}>
        <DislikesPick />
      </Fold>
    </>
  );
}

function Prices() {
  const { state, update } = useApp();
  return (
    <>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700' }}>Scan a receipt</Text>
          <Note style={{ marginTop: 2 }}>The quickest way to give Cartwise real prices for your stores.</Note>
        </View>
        <ScanReceiptButton label="Scan" kind="primary" />
      </Card>
      <Fold title="Price book" sub={priceBookSub(priceBook(state).length)}>
        <PriceBookView />
      </Fold>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700' }}>Share prices with other shoppers</Text>
          <Note style={{ marginTop: 2 }}>
            Prices you scan or type go to one shared list per store, with no name or account, and you get theirs back. A price counts once two shoppers agree.
          </Note>
        </View>
        <Switch value={state.settings.share !== false} onValueChange={(v) => update((d) => { d.settings.share = v; })} trackColor={{ true: C.g }} accessibilityLabel="Share prices with other shoppers" />
      </Card>
      <Note>Live Kroger and Mariano's prices are on the Stores tab.</Note>
    </>
  );
}

function Past() {
  const { state, update } = useApp();
  const weeks = state.weeks ?? [];
  if (!weeks.length) return <Card><Note>Nothing yet. A week is saved here when you tap Start next week on the List.</Note></Card>;
  return (
    <>
      <Card style={{ paddingVertical: 6 }}>
        {weeks.map((w, i) => (
          <View key={w.at} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i ? 1 : 0, borderTopColor: C.line }}>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600' }}>Week ending {new Date(w.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · plan {money(w.total)}</Text>
              <Note style={{ fontSize: 12.5 }}>{w.spent != null ? `Spent ${money(w.spent)} · ` : ''}{w.stores.join(', ')}</Note>
            </View>
            <Btn small kind="ghost" label="Same meals" onPress={() => update((d) => { repeatWeek(d, w); })} />
          </View>
        ))}
      </Card>
      <Note>Same meals plans that week's meals again, priced with today's prices.</Note>
    </>
  );
}

function Backup() {
  const { reset } = useApp();
  return (
    <>
      <Fold title="Back up and restore" sub="Keep a copy of your setup, prices and history" start>
        <BackupEdit />
      </Fold>
      <H2>Start over</H2>
      <Note>Clears your location, stores, prices, settings and reminder on this phone, and starts setup again.</Note>
      <Btn
        kind="ghost"
        label="Start over"
        style={{ marginTop: 12 }}
        onPress={() =>
          Alert.alert('Start over?', 'This clears your location, stores, prices, settings and weekly reminder on this phone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Start over', style: 'destructive', onPress: () => { cancelWeekly(); reset(); } },
          ])
        }
      />
    </>
  );
}

function About() {
  const { update } = useApp();
  return (
    <>
      <Note style={{ fontSize: 14, lineHeight: 21 }}>
        Cartwise test build. It plans a week of meals within your budget, picks the stores, and builds the list.
        {'\n\n'}Prices come, best first, from: prices you typed or scanned, live Kroger prices, prices other shoppers agree on, prices read on marianos.com on Dec 4, 2026, and last, an estimate from each chain's usual price level. Totals that lean on estimates say "about".
        {'\n\n'}Your household, stores, meals and reminder are saved on this phone only. Shared prices (if on) send only a store, its item prices and a random ID made by the app.
      </Note>
      <Btn small kind="ghost" label="Show How Cartwise works on Home" style={{ alignSelf: 'flex-start', marginTop: 16 }} onPress={() => update((d) => { delete d.tour; })} />
    </>
  );
}

const PAGES: Record<MorePage, () => React.ReactElement> = {
  household: Household,
  food: Food,
  reminder: () => <Card><ReminderPick /></Card>,
  spending: () => <SpendingCard />,
  savings: () => <SavingsCard />,
  deals: DealsView,
  compare: CompareView,
  prices: Prices,
  past: Past,
  backup: Backup,
  about: About,
};

export function More() {
  const { state, result } = useApp();
  const { page, openMore } = useNav();

  if (page) {
    const Body = PAGES[page];
    return (
      <Screen key={page} sub="More">
        <PageTop title={TITLES[page]} onBack={() => openMore(null)} />
        <Body />
      </Screen>
    );
  }

  const st = state.settings;
  const people = st.adults + st.kids;
  const row = (p: MorePage, sub: string, first?: boolean) => <MenuRow key={p} first={first} title={TITLES[p]} sub={sub} onPress={() => openMore(p)} />;
  const ok = result && result.ok ? result : null;

  return (
    <Screen key="menu" sub="More">
      <H2 style={{ marginTop: 0 }}>Your setup</H2>
      <Card style={{ paddingVertical: 2 }}>
        {row('household', `${money0(st.budget)} a week · ${people} ${people === 1 ? 'person' : 'people'} · ${state.place?.label ?? 'no location'}`, true)}
        {row('food', 'Meals, diet, favorites, staples, food at home')}
        {row('reminder', state.reminder?.on ? reminderLabel(state.reminder) : 'Off')}
      </Card>

      <H2>Save money</H2>
      <Card style={{ paddingVertical: 2 }}>
        {row('deals', 'Sales in your plan and store coupons', true)}
        {ok && ok.splits.length > 1 ? row('compare', 'One store or two, side by side') : null}
        {row('prices', 'Scan a receipt, price book, shared prices')}
      </Card>

      <H2>After you shop</H2>
      <Card style={{ paddingVertical: 2 }}>
        {row('spending', 'Log a trip or scan a receipt against your budget', true)}
        {row('savings', 'From sales, food at home and splitting stores')}
        {row('past', (state.weeks ?? []).length ? `${state.weeks.length} saved` : 'None yet')}
      </Card>

      <H2>Other</H2>
      <Card style={{ paddingVertical: 2 }}>
        {row('backup', 'Keep a copy of your data, or reset the app', true)}
        {row('about', 'Where prices come from, privacy')}
      </Card>
    </Screen>
  );
}
