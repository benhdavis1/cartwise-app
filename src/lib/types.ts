import type { DietKey, Slot } from '../data/catalog';
import type { Reminder } from './reminder';

export type Checked = Record<string, { p: number; u: number; lb: string }>;
// A price read from a store's live price feed (Kroger API). p is what you'd pay today (sale price
// when there is one), reg the regular price, u our units in their package, lb their product name.
export type LivePrice = { p: number; reg: number; u: number; lb: string; pid: string };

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
  live?: Record<string, LivePrice>; // live prices for this exact store
  liveAt?: string; // ISO time the live prices were read
  krogerLoc?: string; // Kroger API location id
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
  leftNights?: number; // dinners a week that are the night before's leftovers (0-3)
  lunchLeft?: boolean; // lunch is last night's dinner, packed
  share?: boolean; // send prices you scan or type to the shared list (on unless turned off)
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
  staples: Record<string, number>; // item id -> packs bought every week, whatever the meals
  weeks: Week[]; // past weeks, newest first
  week: number; // how many weeks have been started; rotates the meal order
  priceLog: Record<string, { p: number; at: string; store: string }[]>; // shelf prices you typed, per item, newest first
  trips: Trip[]; // what was actually paid, newest first
  pantry: Record<string, number>; // item id -> units at home (in the item's own unit, like eggs or cups)
  fav: Record<string, 1>; // favorite recipe ids: planned more often when the budget allows
  extras: Extra[]; // your own items, beyond the groceries Cartwise plans with
  reminder: Reminder; // weekly "plan this week's list" reminder
  weekStart?: string; // ISO time the current week was started
  tour?: 1; // the shopper has seen Home's short how-it-works card
  lifetime?: { saved: Saved; weeks: number; since: string }; // running savings total, all closed weeks
  clipLog: Record<string, { at: string; clipped: number }>; // by chain key (unused since auto-clip was dropped)
  clipIntroSeen: boolean;
  aisles?: Record<string, string[]>; // store id -> aisle order you walk, set in shopping mode
  shared?: Record<string, Record<string, SharedPrice>>; // store id -> item -> price other shoppers saw there
  sharedAt?: string; // ISO time shared prices were last fetched
  mine?: Record<string, 1>; // stores you call yours; the plan adds others only when they save real money
};

// A price other Cartwise shoppers reported (receipts and shelf prices), once at least two agree.
// pu is the price for one of the item's units; scope says if it was seen at this exact store
// or at the same chain nearby.
export type SharedPrice = { pu: number; n: number; at: string; scope: 'store' | 'area' };

// A finished week, saved when the shopper starts the next one.
export type Week = {
  at: string; // ISO time the week was closed
  total: number;
  stores: string[]; // store names in trip order
  got: string[]; // item ids checked off
  meals: Record<string, string>; // day + slot -> recipe id, to plan the same meals again
  spent?: number; // total of the trips logged that week, if any
  budget?: number; // the weekly budget at the time
  saved?: Saved; // what the plan saved that week (see lib/savings)
};

// Money saved, by where it came from.
export type Saved = { sale: number; pantry: number; stores: number };

// An item you added yourself. p is your price for one (optional), every means it comes back each week.
export type Extra = { id: string; n: string; c: string; qty: number; p?: number; every?: 1; got?: 1 };

// One shopping trip the shopper logged: where and how much they actually paid.
export type Trip = { id: string; at: string; store: string; amount: number };

export type PriceKind = 'checked' | 'estimate' | 'yours';
export type Price = { p: number; u: number; kind: PriceKind; lb: string; src: string; sale?: number /* regular price when on sale */ };
