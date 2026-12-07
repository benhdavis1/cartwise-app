// First run: where you shop, who you feed, what you spend, which stores, what you eat and love,
// what you buy every week, and when to be reminded. Everything here can be changed later under You.
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, Text, View, type ScrollViewInstance } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DIETS, SLOTS } from '../data/catalog';
import { useApp } from '../lib/state';
import { Logo } from '../components/Logo';
import { Btn, Card, Chip, H1, H2, Note, Seg, Stepper } from '../components/ui';
import { C, money0 } from '../components/theme';
import { LocationPicker } from './LocationPicker';
import { DislikesPick, FavoritesPick, ReminderPick, StaplesPick, StoresPick } from './Setup';
import { BudgetPicker } from './parts';

const LAST = 7; // steps after the welcome screen

export function Onboarding() {
  const { state, update } = useApp();
  const [step, setStep] = useState(0);
  const sv = useRef<ScrollViewInstance>(null);
  useEffect(() => { sv.current?.scrollTo({ y: 0, animated: false }); }, [step]);
  const ins = useSafeAreaInsets();
  const st = state.settings;
  const set = (fn: (s: typeof st) => void) => update((d) => { fn(d.settings); });

  const Dots = () => (
    <View style={{ flexDirection: 'row', gap: 6, marginBottom: 18 }}>
      {Array.from({ length: LAST }, (_, i) => i + 1).map((i) => (
        <View key={i} style={{ height: 6, flex: 1, borderRadius: 3, backgroundColor: i <= step ? C.g : C.line }} />
      ))}
    </View>
  );

  return (
    <ScrollView ref={sv} style={{ flex: 1, backgroundColor: C.bg }} contentContainerStyle={{ padding: 20, paddingTop: ins.top + 16, paddingBottom: ins.bottom + 40 }} keyboardShouldPersistTaps="handled">
      {step > 0 && <Dots />}

      {step === 0 && (
        <View style={{ paddingTop: 40 }}>
          <Logo size={84} />
          <View style={{ height: 22 }} />
          <H1>Groceries that fit your budget</H1>
          <Text style={{ fontSize: 17, color: C.mute, marginTop: 12, lineHeight: 24 }}>
            Cartwise plans a week of meals for your household, picks the cheapest one or two stores near you, builds the list, and reminds you each week to plan the next one.
          </Text>
          <Card style={{ marginTop: 26 }}>
            {[
              ['Works anywhere in the US', 'Use your location, or type any ZIP code or city.'],
              ['Honest prices', 'Each price says if it was checked, estimated, or typed by you.'],
              ['Saved on your phone', 'Your household, stores and meals stay on this phone. Change any of it later under You.'],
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
          <Note style={{ fontSize: 14, marginTop: 6, marginBottom: 16 }}>Use your location, or enter a ZIP code or city anywhere in the US. You can change it any time.</Note>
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
          <H1>Which stores do you like?</H1>
          <View style={{ height: 12 }} />
          <StoresPick />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(2)} />
            <Btn label="Next" onPress={() => setStep(4)} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 4 && (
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
          <H2>Foods you skip</H2>
          <DislikesPick />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(3)} />
            <Btn label="Next" onPress={() => setStep(5)} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 5 && (
        <View>
          <H1>Meals you love</H1>
          <View style={{ height: 12 }} />
          <FavoritesPick />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(4)} />
            <Btn label="Next" onPress={() => setStep(6)} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 6 && (
        <View>
          <H1>What do you buy every week?</H1>
          <View style={{ height: 12 }} />
          <StaplesPick />
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(5)} />
            <Btn label="Next" onPress={() => setStep(7)} style={{ flex: 1 }} />
          </View>
        </View>
      )}

      {step === 7 && (
        <View>
          <H1>When do you plan groceries?</H1>
          <View style={{ height: 12 }} />
          <ReminderPick />
          <Note style={{ marginTop: 14 }}>You can skip this and set it later under You.</Note>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24 }}>
            <Btn kind="ghost" label="Back" onPress={() => setStep(6)} />
            <Btn kind="lime" label="Build my plan" onPress={() => update((d) => { d.onboarded = true; d.weekStart = new Date().toISOString(); })} style={{ flex: 1 }} />
          </View>
        </View>
      )}
    </ScrollView>
  );
}
