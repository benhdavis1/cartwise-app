import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { defaultState } from './defaults';
import { plan, type PlanResult } from './planner';
import type { AppState } from './types';

const KEY = 'cartwise.state.v1';

type Ctx = {
  state: AppState;
  ready: boolean;
  result: PlanResult | null;
  update: (fn: (s: AppState) => AppState | void) => void;
  reset: () => void;
};
const C = createContext<Ctx | null>(null);

export function StateProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(defaultState);
  const [ready, setReady] = useState(false);
  const saveT = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) {
          const saved = JSON.parse(raw) as AppState;
          const d = defaultState();
          const merged: AppState = { ...d, ...saved, settings: { ...d.settings, ...saved.settings }, reminder: { ...d.reminder, ...(saved.reminder ?? {}) }, fav: saved.fav ?? {}, extras: saved.extras ?? [], pantry: saved.pantry ?? {}, trips: saved.trips ?? [], priceLog: saved.priceLog ?? {} };
          // Phones set up before the weekly routine existed start their week today.
          if (merged.onboarded && !merged.weekStart) merged.weekStart = new Date().toISOString();
          setState(merged);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (!ready) return;
    if (saveT.current) clearTimeout(saveT.current);
    saveT.current = setTimeout(() => AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {}), 300);
  }, [state, ready]);

  const update = useCallback((fn: (s: AppState) => AppState | void) => {
    setState((prev) => {
      const draft: AppState = JSON.parse(JSON.stringify(prev));
      const out = fn(draft);
      return out ?? draft;
    });
  }, []);
  const reset = useCallback(() => setState(defaultState()), []);

  const result = useMemo(() => (state.onboarded && state.stores.length ? plan(state) : null), [state]);

  return <C.Provider value={{ state, ready, result, update, reset }}>{children}</C.Provider>;
}

export function useApp() {
  const c = useContext(C);
  if (!c) throw new Error('useApp outside StateProvider');
  return c;
}
