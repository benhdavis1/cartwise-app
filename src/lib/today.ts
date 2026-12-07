// Which day of the plan is today. Day 1 is the day the week was started, counted in calendar
// days on the phone's clock, so starting at 9 PM still makes the next morning Day 2.
const DAY_MS = 86400000;
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const midnight = (t: Date) => new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime();

// 0-based plan day for `now`, or null when there's no start date or the plan has run out.
export function planDay(weekStart: string | undefined, days: number, now = new Date()): number | null {
  if (!weekStart) return null;
  const start = new Date(weekStart);
  if (Number.isNaN(start.getTime())) return null;
  const i = Math.round((midnight(now) - midnight(start)) / DAY_MS);
  return i >= 0 && i < days ? i : null;
}

// The real date of plan day i, like "Mon, Dec 7". Empty when the start date is unknown.
export function dayDate(weekStart: string | undefined, i: number): string {
  if (!weekStart) return '';
  const s = new Date(weekStart);
  if (Number.isNaN(s.getTime())) return '';
  const d = new Date(s.getFullYear(), s.getMonth(), s.getDate() + i);
  return `${WD[d.getDay()]}, ${MON[d.getMonth()]} ${d.getDate()}`;
}
