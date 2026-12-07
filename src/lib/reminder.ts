// The weekly routine: which day and time to be reminded, and whether a new week is due.
// Pure logic, so it can be tested without a phone.
import type { AppState } from './types';

// day uses the phone's numbering for repeating reminders: 1 = Sunday ... 7 = Saturday.
export type Reminder = { on: boolean; day: number; hour: number; minute: number };

export const DEFAULT_REMINDER: Reminder = { on: false, day: 1, hour: 17, minute: 0 };
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const reminderTitle = () => "Plan this week's list";
export const reminderBody = () => 'Tap to start a new week from your staples and meals.';

export function timeLabel(hour: number, minute: number) {
  const h = hour % 12 || 12;
  return `${h}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}
export const reminderLabel = (r: Reminder) => `${DAY_NAMES[(r.day - 1 + 7) % 7]}s at ${timeLabel(r.hour, r.minute)}`;

// The most recent moment (at or before now) that the weekly reminder would have gone off.
export function lastReminderTime(r: Reminder, now: Date): Date {
  const t = new Date(now);
  t.setHours(r.hour, r.minute, 0, 0);
  const back = (now.getDay() - (r.day - 1) + 7) % 7;
  t.setDate(t.getDate() - back);
  if (t.getTime() > now.getTime()) t.setDate(t.getDate() - 7);
  return t;
}

// A new week is due once the reminder time has passed since this week started, or, with no
// reminder set, a week after it started.
export function weekDue(s: Pick<AppState, 'weekStart' | 'reminder'>, now = new Date()): boolean {
  if (!s.weekStart) return false;
  const start = new Date(s.weekStart).getTime();
  if (!isFinite(start)) return false;
  const r = s.reminder;
  if (r?.on) return lastReminderTime(r, now).getTime() > start + 12 * 3600 * 1000;
  return now.getTime() - start >= 7 * 24 * 3600 * 1000;
}
