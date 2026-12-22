import provincesUrl from '../../server/data/vnWards.json?url';
import shapesUrl from '../../server/data/hcmWardShapes.json?url';

export { shapesUrl as hcmWardShapesUrl };

export const HCM_PROVINCE_CODE = '79';

export interface DeliveryWard {
  code: string;
  name: string;
  lat: number;
  lng: number;
  /** Only the 78 inner-city wards of Ho Chi Minh City have this: the district they belonged to before the merger. */
  formerDistrict?: string;
}

export interface DeliveryProvince {
  code: string;
  name: string;
  wards: DeliveryWard[];
}

export interface DeliveryPin {
  lat: number;
  lng: number;
  /** False while the pin only marks the street or area, so it is not sent to the courier as the exact spot. */
  confirmed: boolean;
}

export interface DeliveryAddress {
  provinceCode: string;
  wardCode: string;
  streetLine: string;
  pin: DeliveryPin | null;
}

type Ring = [number, number][];
interface WardShape {
  properties: { code: string; inner: boolean };
  geometry: { coordinates: Ring[][] };
}

function loadOnce<T>(load: () => Promise<T>) {
  let pending: Promise<T> | null = null;
  return () => {
    pending ??= load().catch((error) => {
      pending = null;
      throw error;
    });
    return pending;
  };
}

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('Không tải được dữ liệu địa chỉ.');
  return res.json();
}

export const loadProvinces = loadOnce(async () => {
  const raw: { code: string; name: string; wards: [string, string, number, number, string?][] }[] =
    await fetchJson(provincesUrl);
  return raw.map((province): DeliveryProvince => ({
    code: province.code,
    name: province.name,
    wards: province.wards
      .map(([code, name, lat, lng, formerDistrict]) => ({ code, name, lat, lng, formerDistrict }))
      .sort((a, b) => a.name.localeCompare(b.name, 'vi')),
  }));
});

const loadShapes = loadOnce(async () => (await fetchJson(shapesUrl)).features as WardShape[]);

function insideRing(lng: number, lat: number, ring: Ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[i];
    const [x2, y2] = ring[j];
    if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
  }
  return inside;
}

/** Ho Chi Minh City ward that contains the point, or null outside the city. */
export async function hcmWardCodeAt(lat: number, lng: number): Promise<string | null> {
  const shapes = await loadShapes();
  const hit = shapes.find(({ geometry }) =>
    geometry.coordinates.some(([outer, ...holes]) =>
      insideRing(lng, lat, outer) && !holes.some((hole) => insideRing(lng, lat, hole))));
  return hit?.properties.code ?? null;
}

export function plainText(text: string) {
  return text.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

/** Reads an address saved as text. Wards renamed by the 2025 merger are not found and must be chosen again. */
export function parseAddressText(text: string, provinces: DeliveryProvince[]): DeliveryAddress {
  const plain = ` ${plainText(text)} `.replace(/ (tp ?hcm|hcm) /, ' ho chi minh ');
  // The province is written last ("10 Xa lộ Hà Nội, …, TP.HCM"), and longer ward names win ("Tân Sơn Nhất" over "Tân Sơn")
  const province = provinces
    .map((entry) => ({ entry, at: plain.lastIndexOf(` ${plainText(entry.name).replace(/^(tinh|thanh pho) /, '')} `) }))
    .filter(({ at }) => at >= 0).sort((a, b) => b.at - a.at)[0]?.entry;
  const ward = province?.wards.filter((entry) => plain.includes(` ${plainText(entry.name)} `))
    .sort((a, b) => b.name.length - a.name.length)[0];
  return {
    provinceCode: province?.code || HCM_PROVINCE_CODE,
    wardCode: ward?.code || '',
    streetLine: text.split(',')[0].trim(),
    pin: null,
  };
}

/** Google's documented link format; it needs no API key. */
export function googleMapsLink({ lat, lng }: { lat: number; lng: number }) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}
