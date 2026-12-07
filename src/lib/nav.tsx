// Tiny navigation: five tabs plus a full-screen coupon clipper. No router needed,
// so the app runs in Expo Go with only the native modules it already bundles.
import { createContext, useContext } from 'react';

export type Tab = 'home' | 'meals' | 'list' | 'stores' | 'you';
// newWeekAsked: the shopper tapped the weekly reminder, so Home opens on the new-week card.
export type Nav = { tab: Tab; go: (t: Tab) => void; openClip: (storeId: string) => void; newWeekAsked: boolean; clearNewWeek: () => void };

const N = createContext<Nav | null>(null);
export const NavProvider = N.Provider;
export function useNav() {
  const n = useContext(N);
  if (!n) throw new Error('useNav outside NavProvider');
  return n;
}
