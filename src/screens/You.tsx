import React from 'react';
import { Alert, View } from 'react-native';
import { DIETS, SLOTS } from '../data/catalog';
import { useApp } from '../lib/state';
import { Btn, Chip, H2, Note, Seg, Stepper } from '../components/ui';
import { money0 } from '../components/theme';
import { BudgetPicker, Screen } from './parts';

export function You() {
  const { state, update, reset } = useApp();
  const st = state.settings;
  const set = (fn: (s: typeof st) => void) => update((d) => { fn(d.settings); });

  return (
    <Screen sub="Household and settings">
      <H2 style={{ marginTop: 0 }}>Household</H2>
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
      <Seg options={[[1, 'One store'], [2, 'Up to two'], [3, 'Up to three']]} value={st.maxStores} onChange={(v) => set((s) => { s.maxStores = v; })} />
      <View style={{ height: 10 }} />
      <Seg options={[['balanced', 'Weigh my time'], ['cheapest', 'Cheapest, any drive']]} value={st.objective} onChange={(v) => set((s) => { s.objective = v; })} />
      {st.objective === 'balanced' && (
        <>
          <View style={{ height: 10 }} />
          <Stepper label={`My time is worth ${money0(st.timeValue)}/hr`} value={st.timeValue / 5} min={0} max={20} onChange={(v) => set((s) => { s.timeValue = v * 5; })} />
          <Note>An extra stop has to save more than the driving and shopping time costs you.</Note>
        </>
      )}

      <H2>About</H2>
      <Note style={{ fontSize: 13 }}>
        Cartwise test build. Reference prices were read on marianos.com on Dec 4, 2026. Other stores use checked prices where Cartwise has them, your own prices, or an estimate from the chain's price level. Everything is saved on this phone only.
      </Note>
      <Btn
        kind="ghost"
        label="Start over"
        style={{ marginTop: 16 }}
        onPress={() =>
          Alert.alert('Start over?', 'This clears your location, stores, prices and settings on this phone.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Start over', style: 'destructive', onPress: reset },
          ])
        }
      />
    </Screen>
  );
}
