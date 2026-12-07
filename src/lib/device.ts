// Phone features that need an extra Expo package: "use my location" (expo-location) and the
// weekly reminder (expo-notifications). Both work in Expo Go on iPhone, but the packages have to
// be installed once on the computer that runs the app. Until then these load as "missing" and the
// app hides or explains the feature instead of crashing.
/* eslint-disable @typescript-eslint/no-require-imports */
import { reminderBody, reminderTitle, type Reminder } from './reminder';

let Loc: any = null;
try {
  Loc = require('expo-location');
} catch {
  Loc = null;
}
let N: any = null;
try {
  N = require('expo-notifications');
} catch {
  N = null;
}

export const hasLocation = () => !!Loc;
export const hasNotifications = () => !!N;

export type Here = { ok: true; lat: number; lng: number } | { ok: false; why: 'missing' | 'denied' | 'off' | 'error' };

// One fix of where the phone is, asked only when the shopper taps "Use my location".
export async function whereAmI(): Promise<Here> {
  if (!Loc) return { ok: false, why: 'missing' };
  try {
    const perm = await Loc.requestForegroundPermissionsAsync();
    if (perm?.status !== 'granted') return { ok: false, why: 'denied' };
    if (Loc.hasServicesEnabledAsync && !(await Loc.hasServicesEnabledAsync())) return { ok: false, why: 'off' };
    let pos = null;
    try {
      pos = await Promise.race([
        Loc.getCurrentPositionAsync({ accuracy: Loc.Accuracy?.Balanced ?? 3 }),
        new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 15000)),
      ]);
    } catch {
      pos = await Loc.getLastKnownPositionAsync?.();
    }
    const c = (pos as any)?.coords;
    if (!c) return { ok: false, why: 'error' };
    return { ok: true, lat: c.latitude, lng: c.longitude };
  } catch {
    return { ok: false, why: 'error' };
  }
}

let handlerSet = false;
function ensureHandler() {
  if (!N || handlerSet) return;
  handlerSet = true;
  try {
    N.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldShowAlert: true, shouldPlaySound: false, shouldSetBadge: false }),
    });
  } catch {
    /* older module: fine without */
  }
}
ensureHandler();

export type ReminderResult = { ok: true; id: string } | { ok: false; why: 'missing' | 'denied' | 'error' };

// Replaces any Cartwise reminder with one that repeats every week on the chosen day and time.
// It's a local notification: the phone schedules it, nothing goes through a server.
export async function scheduleWeekly(r: Reminder): Promise<ReminderResult> {
  if (!N) return { ok: false, why: 'missing' };
  try {
    const allowed = (p: any) => !!p?.granted || p?.ios?.status === 3; /* 3 = provisional (quiet) */
    let perm = await N.getPermissionsAsync();
    if (!allowed(perm)) perm = await N.requestPermissionsAsync();
    if (!allowed(perm)) return { ok: false, why: 'denied' };
    await cancelWeekly();
    const id = await N.scheduleNotificationAsync({
      content: { title: reminderTitle(), body: reminderBody(), data: { cartwise: 'new-week' } },
      trigger: { type: N.SchedulableTriggerInputTypes?.WEEKLY ?? 'weekly', weekday: r.day, hour: r.hour, minute: r.minute },
    });
    return { ok: true, id: String(id) };
  } catch {
    return { ok: false, why: 'error' };
  }
}

export async function cancelWeekly(): Promise<void> {
  if (!N) return;
  try {
    const all: any[] = (await N.getAllScheduledNotificationsAsync()) ?? [];
    for (const n of all) if (n?.content?.data?.cartwise === 'new-week') await N.cancelScheduledNotificationAsync(n.identifier);
  } catch {
    /* nothing scheduled */
  }
}

// Calls back when the shopper taps the weekly reminder, including the tap that opened the app.
export function onReminderTap(cb: () => void): () => void {
  if (!N) return () => {};
  const isOurs = (resp: any) => resp?.notification?.request?.content?.data?.cartwise === 'new-week';
  let sub: any = null;
  try {
    N.getLastNotificationResponseAsync?.().then((resp: any) => {
      if (isOurs(resp)) {
        cb();
        N.clearLastNotificationResponseAsync?.().catch?.(() => {});
      }
    }).catch(() => {});
    sub = N.addNotificationResponseReceivedListener((resp: any) => { if (isOurs(resp)) cb(); });
  } catch {
    sub = null;
  }
  return () => { try { sub?.remove?.(); } catch { /* gone */ } };
}
