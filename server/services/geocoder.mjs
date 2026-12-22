import { distanceKm, wardContains } from './deliveryZones.mjs';

// Address search on OpenStreetMap data through Nominatim: free, no API key.
// Its usage policy allows 1 request per second for the whole site, asks for an identifying User-Agent and
// caching, and forbids autocomplete, so the checkout searches once per finished address, never per keystroke.
// https://operations.osmfoundation.org/policies/nominatim/
const BASE_URL = (process.env.FITMATE_GEOCODER_URL || 'https://nominatim.openstreetmap.org').replace(/\/+$/, '');
const USER_AGENT = process.env.FITMATE_GEOCODER_USER_AGENT || 'ecommerce-checkout-map/1.0';
const MIN_INTERVAL_MS = process.env.FITMATE_GEOCODER_URL ? 0 : 1100;
const MAX_WAITING = 5;
const CACHE_SIZE = 500;

const cache = new Map();
let queue = Promise.resolve();
let waiting = 0;
let lastCallAt = 0;

async function call(path, params) {
  const url = BASE_URL + path + '?' + new URLSearchParams({ format: 'jsonv2', 'accept-language': 'vi', ...params });
  if (cache.has(url)) return cache.get(url);
  if (waiting >= MAX_WAITING) throw new Error('geocoder busy');
  waiting += 1;
  const run = queue.then(async () => {
    const wait = lastCallAt + MIN_INTERVAL_MS - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastCallAt = Date.now();
    const res = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(6000) });
    if (!res.ok) throw new Error('geocoder answered ' + res.status);
    return res.json();
  }).finally(() => { waiting -= 1; });
  queue = run.catch(() => {});
  const data = await run;
  if (cache.size >= CACHE_SIZE) cache.delete(cache.keys().next().value);
  cache.set(url, data);
  return data;
}

function streetOf(address = {}) {
  const road = address.road || address.pedestrian || address.residential || '';
  return [address.house_number, road].filter(Boolean).join(' ');
}

// Looks for the street inside the chosen ward; a house number missing from the map falls back to the street
export async function searchStreet(street, ward) {
  const span = 0.045;
  const viewbox = [ward.lng - span, ward.lat + span, ward.lng + span, ward.lat - span].map((n) => n.toFixed(4)).join(',');
  const roadOnly = street.replace(/^[^,]*?\d[\w/.-]*\s+(?=\p{L})/u, '').split(',')[0].trim();
  const attempts = [...new Set([street, roadOnly])].filter((text) => text.length >= 3);
  for (const text of attempts) {
    const found = await call('/search', { q: text, viewbox, bounded: '1', countrycodes: 'vn', limit: '20', dedupe: '0', addressdetails: '1' });
    if (!Array.isArray(found)) continue;
    // Long streets cross many wards and house numbers repeat, so prefer results in the chosen ward, then the nearest
    const best = found.map((place) => {
      const lat = Number(place.lat);
      const lng = Number(place.lon);
      const inWard = wardContains(ward, lat, lng);
      return { lat, lng, inWard, house: Boolean(place.address?.house_number), km: distanceKm(lat, lng, ward.lat, ward.lng) };
    }).sort((a, b) => Number(b.inWard) - Number(a.inWard) || Number(b.house) - Number(a.house) || a.km - b.km)[0];
    if (best && (best.inWard || best.inWard === null || best.km <= 2)) {
      return { lat: best.lat, lng: best.lng, exact: best.house && best.inWard !== false };
    }
  }
  return null;
}

export async function streetAt(lat, lng) {
  const found = await call('/reverse', { lat: lat.toFixed(5), lon: lng.toFixed(5), zoom: '18', addressdetails: '1' });
  return streetOf(found?.address);
}
