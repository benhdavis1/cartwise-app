// Store layout: the order you walk a store's aisles, saved per store, so shopping mode lists
// things in the order you'll reach them. Stores you haven't set use the usual order.
import type { AppState } from './types';

export const AISLES = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Frozen'];

export function aisleOrder(s: Pick<AppState, 'aisles'>, sid: string): string[] {
  const saved = (s.aisles?.[sid] ?? []).filter((c) => AISLES.includes(c));
  return [...new Set([...saved, ...AISLES])];
}

// Move one aisle earlier (-1) or later (+1) in that store's walk.
export function moveAisle(d: AppState, sid: string, cat: string, dir: -1 | 1): void {
  const o = aisleOrder(d, sid);
  const i = o.indexOf(cat), j = i + dir;
  if (i < 0 || j < 0 || j >= o.length) return;
  [o[i], o[j]] = [o[j], o[i]];
  d.aisles = d.aisles ?? {};
  d.aisles[sid] = o;
}

export function resetAisles(d: AppState, sid: string): void {
  if (d.aisles) delete d.aisles[sid];
}

export const hasLayout = (s: Pick<AppState, 'aisles'>, sid: string) => !!s.aisles?.[sid]?.length;
