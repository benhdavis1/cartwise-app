import type { DietKey, Slot } from '../data/catalog';

export type Checked = Record<string, { p: number; u: number; lb: string }>;

export type Store = {
  id: string;
  name: string;
  address?: string;
  lat: number;
  lng: number;
  chain: string; // key into CHAINS, or 'other'
  checked?: Checked; // prices read for this exact store
  checkedSrc?: string;
  reference?: boolean; // uses the reference basket as checked prices
  minutes?: number; // drive time from home if known
};

export type Place = { label: string; lat: number; lng: number };

export type Settings = {
  budget: number;
  spend: 'best' | 'low';
  adults: number;
  kids: number;
  days: number;
  meals: Record<Slot, 0 | 1>;
  variety: number;
  diet: Partial<Record<DietKey, 0 | 1>>;
  maxStores: number;
  objective: 'cheapest' | 'balanced';
  timeValue: number;
  costco: boolean;
};

export type AppState = {
  onboarded: boolean;
  place: Place | null;
  stores: Store[];
  allowed: Record<string, boolean>;
  settings: Settings;
  avoid: Record<string, 1>;
  have: Record<string, 1>;
  got: Record<string, 1>;
  userPrices: Record<string, Record<string, number>>;
  locks: Record<string, string>;
  clipLog: Record<string, { at: string; clipped: number }>; // by chain key
  clipIntroSeen: boolean;
};

export type PriceKind = 'checked' | 'estimate' | 'yours';
export type Price = { p: number; u: number; kind: PriceKind; lb: string; src: string };
