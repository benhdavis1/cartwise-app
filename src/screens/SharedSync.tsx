// Runs in the background while the app is open: sends prices you scanned or typed to the shared
// list, and fetches what other shoppers saw at your stores (every few hours, or when your stores
// change). Shows nothing. Off when "Share prices" is turned off in You.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef } from 'react';
import { fetchShared, newPhoneId, sendPrices, shareable } from '../lib/shared';
import { useApp } from '../lib/state';

const PHONE = 'cartwise.phone.v1';
const SENT = 'cartwise.sent.v1';
const EVERY = 6 * 3600e3;

async function phoneId() {
  const have = await AsyncStorage.getItem(PHONE).catch(() => null);
  if (have) return have;
  const id = newPhoneId();
  await AsyncStorage.setItem(PHONE, id).catch(() => {});
  return id;
}

export function SharedSync() {
  const { state, update, ready } = useApp();
  const on = state.settings.share !== false;
  const busy = useRef(false);
  const storesKey = state.stores.filter((s) => shareable(s) && state.allowed[s.id] !== false).map((s) => s.id).join();
  const lastKey = useRef<string | null>(null);

  // Send new prices a few seconds after they change.
  useEffect(() => {
    if (!ready || !on) return;
    const t = setTimeout(async () => {
      if (busy.current) return;
      busy.current = true;
      try {
        const sent = JSON.parse((await AsyncStorage.getItem(SENT).catch(() => null)) ?? '{}');
        const next = await sendPrices(state, await phoneId(), sent);
        await AsyncStorage.setItem(SENT, JSON.stringify(next)).catch(() => {});
      } finally {
        busy.current = false;
      }
    }, 4000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, on, state.userPrices, storesKey]);

  // Fetch shared prices when the stores change or every few hours.
  useEffect(() => {
    if (!ready) return;
    if (!on) {
      if (state.shared) update((d) => { delete d.shared; delete d.sharedAt; });
      return;
    }
    const stale = !state.sharedAt || Date.now() - Date.parse(state.sharedAt) > EVERY;
    if (!storesKey || (!stale && lastKey.current === storesKey) || (!stale && lastKey.current === null)) {
      lastKey.current = storesKey;
      return;
    }
    lastKey.current = storesKey;
    fetchShared(state).then((sh) => {
      if (sh) update((d) => { d.shared = sh; d.sharedAt = new Date().toISOString(); });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, on, storesKey]);

  return null;
}
