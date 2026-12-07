// Pick any US ZIP code or city, then find the grocery stores around it.
// Nothing here is tied to one area: the sample is only a fallback for trying the app.
import React, { useState } from 'react';
import { ActivityIndicator, Keyboard, Pressable, Text, TextInput, View } from 'react-native';
import { SAMPLE_PLACE, SAMPLE_STORES } from '../data/sample';
import { chainByKey } from '../data/chains';
import { hasLocation, whereAmI } from '../lib/device';
import { findStores, geocode, reverseGeocode } from '../lib/location';
import { useApp } from '../lib/state';
import type { Place, Store } from '../lib/types';
import { Btn, Note } from '../components/ui';
import { C } from '../components/theme';

type Phase = 'idle' | 'locating' | 'searching' | 'results' | 'finding' | 'error';

export function LocationPicker({ onDone, sample = true }: { onDone?: () => void; sample?: boolean }) {
  const { update } = useApp();
  const [q, setQ] = useState('');
  const [phase, setPhase] = useState<Phase>('idle');
  const [places, setPlaces] = useState<Place[]>([]);
  const [err, setErr] = useState('');

  const apply = (place: Place, stores: Store[]) => {
    update((s) => {
      // Keep prices the shopper typed for stores that are still in the list.
      const keep = new Set(stores.map((x) => x.id));
      for (const id of Object.keys(s.userPrices)) if (!keep.has(id)) delete s.userPrices[id];
      s.place = place;
      s.stores = stores;
      s.allowed = {};
      s.got = {};
      // Turn on a warehouse club only if the shopper already said they have one.
      if (!stores.some((x) => chainByKey(x.chain).member)) s.settings.costco = false;
    });
    onDone?.();
  };

  const search = async () => {
    Keyboard.dismiss();
    if (!q.trim()) return;
    setPhase('searching');
    setErr('');
    try {
      const found = await geocode(q);
      if (!found.length) {
        setErr('No US place matched that. Try a 5-digit ZIP code, or "City, ST".');
        setPhase('error');
        return;
      }
      setPlaces(found);
      setPhase('results');
    } catch {
      setErr('The place search did not answer. Check your connection and try again.');
      setPhase('error');
    }
  };

  const useHere = async () => {
    Keyboard.dismiss();
    setPhase('locating');
    setErr('');
    const here = await whereAmI();
    if (!here.ok) {
      setErr(
        here.why === 'denied'
          ? 'Cartwise wasn\'t allowed to see your location. You can allow it in the iPhone Settings app, or just type a ZIP code.'
          : here.why === 'off'
            ? 'Location Services are off on this phone. Turn them on in Settings, or type a ZIP code.'
            : here.why === 'missing'
              ? 'This copy of the app can\'t use your location yet. Type a ZIP code or city instead.'
              : 'Couldn\'t get a fix on your location. Try again, or type a ZIP code.',
      );
      setPhase('error');
      return;
    }
    const place = await reverseGeocode(here.lat, here.lng);
    await choose(place);
  };

  const choose = async (p: Place) => {
    setPhase('finding');
    setErr('');
    try {
      const stores = await findStores(p);
      if (!stores.length) {
        setErr('No grocery stores were listed within about 19 miles of there. Try a nearby town or ZIP.');
        setPhase('error');
        return;
      }
      apply(p, stores);
      setPhase('idle');
    } catch {
      setErr('The store search did not answer. It is a free public service and can be busy, so try again in a minute.');
      setPhase('error');
    }
  };

  const busy = phase === 'locating' || phase === 'searching' || phase === 'finding';

  return (
    <View>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="ZIP code or city, like 78704 or Boise, ID"
          placeholderTextColor={C.mute}
          returnKeyType="search"
          onSubmitEditing={search}
          autoCorrect={false}
          style={{ flex: 1, backgroundColor: C.card, borderRadius: 12, borderWidth: 1, borderColor: C.line, paddingHorizontal: 14, height: 48, fontSize: 16, color: C.ink }}
          accessibilityLabel="ZIP code or city"
        />
        <Btn label="Search" onPress={search} disabled={busy} />
      </View>
      {hasLocation() && (
        <Btn kind="ghost" small label="📍 Use my location" onPress={useHere} disabled={busy} style={{ alignSelf: 'flex-start', marginTop: 10 }} />
      )}

      {busy && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 }}>
          <ActivityIndicator color={C.g} />
          <Text style={{ color: C.mute }}>{phase === 'locating' ? 'Finding where you are…' : phase === 'searching' ? 'Looking up that place…' : 'Finding grocery stores nearby…'}</Text>
        </View>
      )}

      {phase === 'results' && (
        <View style={{ marginTop: 12 }}>
          <Note style={{ marginBottom: 6 }}>Pick the right one:</Note>
          {places.map((p, i) => (
            <Pressable
              key={i}
              onPress={() => choose(p)}
              style={({ pressed }) => ({ backgroundColor: pressed ? C.gl : C.card, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: C.line })}
            >
              <Text style={{ fontWeight: '600', fontSize: 15 }}>{p.label}</Text>
            </Pressable>
          ))}
        </View>
      )}

      {phase === 'error' && <Text style={{ color: C.warn, marginTop: 12, lineHeight: 20 }}>{err}</Text>}

      {sample && <View style={{ marginTop: 18, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 14 }}>
        <Note>Just looking around? Load a sample area with prices already checked for two of its stores.</Note>
        <Btn kind="ghost" small label="Try the sample area (Chicago)" onPress={() => apply(SAMPLE_PLACE, SAMPLE_STORES)} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      </View>}
      <Note style={{ marginTop: 14 }}>Store list © OpenStreetMap contributors.</Note>
    </View>
  );
}
