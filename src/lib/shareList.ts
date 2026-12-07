// The shopping list as a plain text message: by store, then by aisle, with tick boxes, so it reads
// well in Messages and anyone can shop from it without the app.
import { IT } from '../data/catalog';
import { EXTRA_CATS, extraLabel, extrasCost } from './extras';
import type { PlanResult } from './planner';
import type { AppState } from './types';

const AISLES = ['Produce', 'Meat and fish', 'Dairy and eggs', 'Bakery', 'Pantry', 'Frozen'];
const m = (v: number) => '$' + v.toFixed(2);

export function listText(s: AppState, r: PlanResult): string {
  if (!r.ok) return '';
  const xc = extrasCost(s);
  const out: string[] = [`Grocery list, about ${m(r.total + xc.total)}`];
  const buy = r.lines.filter((l) => !l.have);
  for (const sid of r.rt.order) {
    const st = s.stores.find((x) => x.id === sid);
    const ls = buy.filter((l) => l.sid === sid);
    if (!st || !ls.length) continue;
    out.push('', `${st.name.toUpperCase()} (${m(r.byStore[sid] ?? 0)})${st.address ? `\n${st.address}` : ''}`);
    for (const a of AISLES) {
      const al = ls.filter((l) => IT[l.iid]?.c === a);
      if (!al.length) continue;
      out.push(a);
      for (const l of al) {
        const it = IT[l.iid];
        out.push(`${s.got[l.iid] ? '✓' : '☐'} ${l.pk > 1 ? `${l.pk} × ` : ''}${it.n} (${it.sz})${l.pr.sale != null ? ', on sale' : ''}`);
      }
    }
  }
  const xs = s.extras ?? [];
  if (xs.length) {
    out.push('', 'ANY STORE');
    for (const c of EXTRA_CATS) for (const x of xs.filter((e) => e.c === c)) out.push(`${x.got ? '✓' : '☐'} ${extraLabel(x)}`);
    for (const x of xs.filter((e) => !EXTRA_CATS.includes(e.c))) out.push(`${x.got ? '✓' : '☐'} ${extraLabel(x)}`);
  }
  const have = r.lines.filter((l) => l.have).map((l) => IT[l.iid]?.n.toLowerCase()).filter(Boolean);
  if (have.length) out.push('', `Already at home: ${have.join(', ')}.`);
  out.push('', 'Made with Cartwise');
  return out.join('\n');
}
