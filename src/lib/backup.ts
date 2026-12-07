// Back up and restore. Everything Cartwise knows lives only on this phone, so a backup is the
// whole state as text the shopper can save (Notes, email to themselves) and paste back later,
// on this phone or a new one.
import { defaultState } from './defaults';
import type { AppState } from './types';

const HEAD = 'Cartwise backup v1';

// Fill in anything an older save is missing, so old saves and old backups keep working.
export function withDefaults(saved: Partial<AppState>, now = new Date()): AppState {
  const d = defaultState();
  const m: AppState = {
    ...d, ...saved,
    settings: { ...d.settings, ...(saved.settings ?? {}) },
    reminder: { ...d.reminder, ...(saved.reminder ?? {}) },
    fav: saved.fav ?? {}, extras: saved.extras ?? [], pantry: saved.pantry ?? {}, trips: saved.trips ?? [], priceLog: saved.priceLog ?? {},
  };
  // Phones set up before the weekly routine existed start their week today.
  if (m.onboarded && !m.weekStart) m.weekStart = now.toISOString();
  return m;
}

export function toBackup(s: AppState, now = new Date()): string {
  const when = now.toISOString().slice(0, 10);
  return `${HEAD} (${when}). To restore: Cartwise > You > Back up and restore > paste all of this.\n${JSON.stringify(s)}`;
}

export type Restored = { ok: true; state: AppState } | { ok: false; why: string };

// Reads a pasted backup. Takes the text between the first { and the last }, so extra words
// around it (a note title, an email signature) don't matter.
export function fromBackup(text: string): Restored {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return { ok: false, why: "That doesn't look like a Cartwise backup. Paste the whole thing, starting with \"Cartwise backup\"." };
  let raw: unknown;
  try { raw = JSON.parse(text.slice(a, b + 1)); } catch { return { ok: false, why: 'Part of the backup is missing. Copy all of it and paste again.' }; }
  const o = raw as Partial<AppState>;
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.settings !== 'object' || !Array.isArray(o.stores))
    return { ok: false, why: "That doesn't look like a Cartwise backup." };
  return { ok: true, state: withDefaults(o) };
}

// A short line about what's in a backup, to show before restoring it.
export function backupSummary(s: AppState): string {
  const parts = [
    s.place?.label ?? 'no location',
    `${s.stores.length} store${s.stores.length === 1 ? '' : 's'}`,
    `${s.weeks?.length ?? 0} past week${(s.weeks?.length ?? 0) === 1 ? '' : 's'}`,
    `${s.trips?.length ?? 0} trip${(s.trips?.length ?? 0) === 1 ? '' : 's'}`,
  ];
  return parts.join(', ');
}
