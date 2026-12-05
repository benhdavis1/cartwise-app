// First run: where you shop, who you feed, what you spend, what you eat.
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DIETS, SLOTS } from '../data/catalog';
import { useApp } from '../lib/state';
import { Logo } from '../components/Logo';
import { Btn, Card, Chip, H1, H2, Note, Seg, Stepper } from '../components/ui';
import { C, money0 } from '../components/theme';
import { LocationPicker } from './LocationPicker';
import { BudgetPicker } from './parts';

export function Onboarding() {
  const { state, update } = useApp();
  const [step, setStep] = useState(0);
  const ins = useSafeAreaInsets();
  const st = state.settings;
  const set = (fn: (s: typeof st) => void) => update((d) => { fn(d.settings); });

  const Dots = () => (
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 18 }}>
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={{ height: 6, flex: 1, borderRadius: 3, backgroundColor: i <= step ? C.g : C.line }} />
      ))}
    </View>
  );

  return (
    <ScrollView style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingTop: ins.top + 16, paddingBottom: ins.bottom + 40 }} keyboardShouldPersistTaps="handled">
      {step > 0 && <Dots />}

      {step === 0 && (
        <View style={{ paddingTop: 40 }}>
          <Logo size={84} />
          <View style={{ height: 22 }} />
          <H1>Groceries that fit your budget</H1>
          <Text style={{ fontSize: 17, color: C.mute, marginTop: 12, lineHeight: 24 }}>
            Cartwise plans a week of meals for your household, picks the cheapest one or two stores near you, and builds the list. It can also clip your store's digital coupons for you.
          </Text>
          <Card style={{ marginTop: 26 }}>
            {[
              ['Works anywhere in the US', 'Type any ZIP code or city.'],
              ['Honest prices', 'Each price says if it was checked, estimated, or typed by you.'],
              ['Your accounts stay yours', 'You sign in to your store on its own page. Cartwise never sees your password.'],
            ].map(([a, b]) => (
              <View key={a} style={{ flexDirection: 'row', gap: 10, marginBottom: 10 }}>
                <Text style={{ color: C.g, fontWeight: '800', fontSize: 16 }}>✓</Text>
                <Text style={{ flex: 1, fontSize: 15, lineHeight: 21 }}>
                  <Text style={{ fontWeight: '700' }}>{a}. </Text>
                  {b}
                </Text>
              </View>
            ))}
          </Card>
          <Btn label="Get started" onPress={() => setStep(1)} style={{ marginTop: 8 }} />
        </View>
      )}

      {step === 1 && (
        <View>
          <H1>Where do you shop?</H1>
          <Note style={{ fontSize: 14, marginTop: 6, marginBottom: 16 }}>Enter a ZIP code or a city anywhere in the US. You can change it any time.</Note>
          {state.place && state.stores.length > 0 ? (
            <Card>
              <Text style={{ fontWeight: '700', fontSize: 16 }}>{state.place.label}</Text>
              <Note style={{ marginTop: 4 }}>{state.stores.length} grocery stores found nearby.</Note>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <Btn label="Next" onPress={() => setStep(2)} style={{ flex: 1 }} />
                <Btn kind="ghost" label="Change" onPress={() => update((d) => { d.place = null; d.stores = []; })} />
              </View>
            </Card>
          ) : (
            <LocationPicker onDone={() => setStep(2)} />
          )}
          <Btn kind="ghost" small label="Back" onPress={() => setStep(0)} style={{ alignSelf: 'flex-start', marginTop: 16 }} />
        </View>
      )}

      {step === 2 && (
        <View>
          <H1>Who are you feeding?</H1>
          <View style={{ height: 14 }} />
          <Stepper label="Adults" hint="13 and up" value={st.adults} min={0} max={10} onChange={(v) => set((s) => { s.adults = v; })} />
          <Stepper label="Kids" hint="under 13" value={st.kids} min={0} max={10} onChange={(v) => set((s) => { s.kids = v; })} />
          <Stepper label="Days to plan" value={st.days} min={1} max={14} onChange={(v) => set((s) => { s.days = v; })} />
          <H2>Weekly budget: {money0(st.budget)}</H2>
          <BudgetPicker />
          <H2>How should it use the budget?</H2>
          <Seg options={[['best', 'Best meals within budget'], ['low', 'Spend as little as possible']]} value={st.spend} onChange={(v) => set((s) => { s.spend = v; })} />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(1)} />
            <Btn label="Next" onPress={() => setStep(3)} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 3 && (
        <View>
          <H1>What do you eat?</H1>
          <H2>Meals to plan</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {SLOTS.map(([k, l]) => (
              <Chip key={k} label={l} on={!!st.meals[k]} onPress={() => set((s) => { s.meals[k] = s.meals[k] ? 0 : 1; })} />
            ))}
          </View>
          <H2>Diet</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {DIETS.map(([k, l]) => (
              <Chip key={k} label={l} on={!!st.diet[k]} onPress={() => set((s) => { s.diet[k] = s.diet[k] ? 0 : 1; })} />
            ))}
          </View>
          <H2>Stores per trip</H2>
          <Seg options={[[1, 'One store'], [2, 'Up to two'], [3, 'Up to three']]} value={st.maxStores} onChange={(v) => set((s) => { s.maxStores = v; })} />
          <Note style={{ marginTop: 8 }}>More stops can save money but cost driving time. Cartwise weighs both.</Note>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(2)} />
            <Btn kind="lime" label="Build my plan" onPress={() => update((d) => { d.onboarded = true; })} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}
