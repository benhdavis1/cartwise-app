// Tiny navigation: five tabs, pages inside the More tab, and a full-screen coupon clipper.
// No router needed, so the app runs in Expo Go with only the native modules it already bundles.
import { createContext, useContext } from 'react';

export type Tab = 'home' | 'meals' | 'list' | 'stores' | 'you';
// Pages inside the More tab ('you'), so Home can link straight to one.
export type MorePage =
  | 'household' | 'food' | 'reminder' | 'spending' | 'savings' | 'deals' | 'compare' | 'prices' | 'past' | 'backup' | 'about';
// newWeekAsked: the shopper tapped the weekly reminder, so Home opens on the new-week card.
export type Nav = {
  tab: Tab; go: (t: Tab) => void; openClip: (storeId: string) => void;
  page: MorePage | null; openMore: (p: MorePage | null) => void;
  newWeekAsked: boolean; clearNewWeek: () => void;
};

const N = createContext<Nav | null>(null);
export const NavProvider = N.Provider;
export function useNav() {
  const n = useContext(N);
  if (!n) throw new Error('useNav outside NavProvider');
  return n;
}
