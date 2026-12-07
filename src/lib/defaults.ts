import { DEFAULT_REMINDER } from './reminder';
import type { AppState } from './types';

export function defaultState(): AppState {
  return {
    onboarded: false,
    place: null,
    stores: [],
    allowed: {},
    settings: {
      budget: 150, spend: 'best', adults: 2, kids: 0, days: 7,
      meals: { b: 1, l: 1, d: 1, s: 1 }, variety: 4, diet: {},
      maxStores: 2, objective: 'balanced', timeValue: 20, costco: false, leftNights: 0, lunchLeft: false,
    },
    avoid: {}, have: {}, got: {}, userPrices: {}, locks: {}, staples: {}, weeks: [], week: 0, priceLog: {}, trips: [], pantry: {}, fav: {}, extras: [], reminder: { ...DEFAULT_REMINDER }, clipLog: {}, clipIntroSeen: false,
  };
}
