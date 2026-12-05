// Find a place and its grocery stores anywhere in the US.
// Uses OpenStreetMap: Nominatim to turn a ZIP or city into a point, Overpass to list supermarkets
// near it. Both are free and need no key, but their usage policies allow light use only
// (about one request a second, an identifying app name). Fine for testing; a launch needs a paid
// geocoder/places provider or a self-hosted copy. Store data (c) OpenStreetMap contributors.
import { chainFor } from '../data/chains';
import { miles } from './planner';
import type { Place, Store } from './types';

const UA = 'Cartwise/0.1 (test build)';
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

export async function geocode(query: string): Promise<Place[]> {
  const q = query.trim();
  if (!q) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&countrycodes=us&addressdetails=1&limit=5&q=${encodeURIComponent(q)}`;
  const rows: any[] = await getJson(url);
  return rows.map((r) => ({ label: shortLabel(r), lat: +r.lat, lng: +r.lon }));
}

function shortLabel(r: any): string {
  const a = r.address ?? {};
  const town = a.city || a.town || a.village || a.hamlet || a.suburb || a.county;
  const parts = [a.postcode && /^\d{5}/.test(r.name ?? '') ? a.postcode : null, town, a.state].filter(Boolean);
  return parts.length ? parts.join(', ') : String(r.display_name).split(',').slice(0, 3).join(',');
}

export function storesQuery(lat: number, lng: number, radiusM: number) {
  return `[out:json][timeout:25];(nwr["shop"="supermarket"](around:${radiusM},${lat},${lng});nwr["shop"="wholesale"]["name"~"Costco|Sam's Club",i](around:${radiusM},${lat},${lng}););out center tags;`;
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
  for (const radius of [6000, 15000]) {
    const body = 'data=' + encodeURIComponent(storesQuery(place.lat, place.lng, radius));
    for (const ep of OVERPASS) {
      try {
        const json = await getJson(ep, { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }, 30000);
        const stores = parseOverpass(json, place);
        if (stores.length >= 4 || radius === 15000) return stores;
        break; // too few: widen the radius
      } catch (e) {
        lastErr = e; // try the next server
      }
    }
  }
  if (lastErr) throw lastErr;
  return [];
}
