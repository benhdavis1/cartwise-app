// Find a place and its grocery stores anywhere in the US.
// Uses OpenStreetMap: Nominatim to turn a ZIP or city into a point, Overpass to list supermarkets
// near it. Both are free and need no key, but their usage policies allow light use only
// (about one request a second, an identifying app name). Fine for testing; a launch needs a paid
// geocoder/places provider or a self-hosted copy. Store data (c) OpenStreetMap contributors.
import { chainFor } from '../data/chains';
import { miles } from './planner';
import type { Place, Store } from './types';

const UA = 'Cartwise/0.1 (test build)';
export const RADII = [6000, 15000, 30000];
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

async function getJson(url: string, init?: RequestInit, ms = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const res = await fetch(url, { ...init, signal: ctl.signal, headers: { 'User-Agent': UA, Accept: 'application/json', ...(init?.headers ?? {}) } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

// A US ZIP code goes in as a postal-code search (a free-text "60614" can match house numbers
// or places abroad); anything else as free text. Results are US only and de-duplicated.
export const isZip = (q: string) => /^\d{5}(-\d{4})?$/.test(q.trim());

export function geocodeUrl(query: string, zipMode = isZip(query)) {
  const q = query.trim();
  const base = 'https://nominatim.openstreetmap.org/search?format=json&countrycodes=us&addressdetails=1&limit=6';
  return zipMode ? `${base}&postalcode=${encodeURIComponent(q.slice(0, 5))}` : `${base}&q=${encodeURIComponent(q)}`;
}

export function parsePlaces(rows: any[], zip?: string): Place[] {
  const out: Place[] = [];
  const seen = new Set<string>();
  for (const r of rows ?? []) {
    const lat = +r.lat, lng = +r.lon;
    if (!isFinite(lat) || !isFinite(lng)) continue;
    const label = shortLabel(r, zip);
    if (seen.has(label)) continue;
    seen.add(label);
    out.push({ label, lat, lng });
  }
  return out.slice(0, 5);
}

export async function geocode(query: string): Promise<Place[]> {
  const q = query.trim();
  if (!q) return [];
  if (isZip(q)) {
    const zip = q.slice(0, 5);
    const byZip = parsePlaces(await getJson(geocodeUrl(q, true)), zip);
    if (byZip.length) return byZip;
    return parsePlaces(await getJson(geocodeUrl(zip, false)), zip);
  }
  return parsePlaces(await getJson(geocodeUrl(q, false)));
}

// Turns a phone's GPS point into a short place name, like "Austin, TX 78704".
export async function reverseGeocode(lat: number, lng: number): Promise<Place> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&zoom=14&lat=${lat.toFixed(5)}&lon=${lng.toFixed(5)}`;
  try {
    const r = await getJson(url, undefined, 12000);
    return { label: shortLabel(r, r?.address?.postcode) || 'My location', lat, lng };
  } catch {
    return { label: 'My location', lat, lng };
  }
}

export function stateCode(a: any): string | undefined {
  const iso: string | undefined = a?.['ISO3166-2-lvl4'];
  if (iso && /^US-[A-Z]{2}$/.test(iso)) return iso.slice(3);
  return a?.state;
}

export function shortLabel(r: any, zip?: string): string {
  const a = r?.address ?? {};
  const town = a.city || a.town || a.village || a.hamlet || a.suburb || a.municipality || a.county;
  const pc = zip || (a.postcode && /^\d{5}/.test(String(r?.name ?? '')) ? a.postcode : null);
  const place = [town, stateCode(a)].filter(Boolean).join(', ');
  const label = [place, pc ? String(pc).slice(0, 5) : null].filter(Boolean).join(' ');
  return label || String(r?.display_name ?? '').split(',').slice(0, 3).join(',').trim();
}

export function storesQuery(lat: number, lng: number, radiusM: number) {
  const a = `(around:${radiusM},${lat},${lng})`;
  // Supermarkets, warehouse clubs, and big-box stores with a grocery aisle (often the only
  // grocery in a small town).
  return `[out:json][timeout:25];(nwr["shop"="supermarket"]${a};nwr["shop"="wholesale"]["name"~"Costco|Sam's Club",i]${a};nwr["shop"~"department_store|general|variety_store"]["name"~"^(Walmart|Target|Meijer|Fred Meyer)",i]${a};);out center tags;`;
}

// Turns an Overpass answer into Cartwise stores, nearest first.
export function parseOverpass(json: any, home: { lat: number; lng: number }, limit = 15): Store[] {
  const seen = new Set<string>();
  const out: (Store & { mi: number })[] = [];
  for (const el of json?.elements ?? []) {
    const t = el.tags ?? {};
    const name: string | undefined = t.name || t.brand;
    const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon;
    if (!name || lat == null || lng == null) continue;
    const key = `${name.toLowerCase()}@${(+lat).toFixed(3)},${(+lng).toFixed(3)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const chain = chainFor(name, t.brand);
    const street = [t['addr:housenumber'], t['addr:street']].filter(Boolean).join(' ');
    const address = [street, t['addr:city'], t['addr:state']].filter(Boolean).join(', ') || undefined;
    out.push({ id: `osm-${el.type}-${el.id}`, name, address, lat: +lat, lng: +lng, chain: chain.key, mi: miles(home, { lat: +lat, lng: +lng }) });
  }
  return out.sort((a, b) => a.mi - b.mi).slice(0, limit).map(({ mi, ...s }) => { void mi; return s; });
}

export async function findStores(place: Place): Promise<Store[]> {
  let lastErr: unknown = null;
  // Widen until there are a few to compare: about 4, 9, then 19 miles (rural areas).
  for (const radius of RADII) {
    const body = 'data=' + encodeURIComponent(storesQuery(place.lat, place.lng, radius));
    for (const ep of OVERPASS) {
      try {
        const json = await getJson(ep, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 30000);
        const stores = parseOverpass(json, place);
        if (stores.length >= 4 || radius === RADII[RADII.length - 1]) return stores;
        break; // too few: widen the radius
      } catch (e) {
        lastErr = e; // try the next server
      }
    }
  }
  if (lastErr) throw lastErr;
  return [];
}
