import fs from 'node:fs';

// Vietnam's 34 provinces and 3,321 wards (two-level administration), boundaries from
// github.com/thanglequoc/vietnamese-provinces-database (MIT). Each ward is
// [code, name, lat, lng] plus, only for inner-city Ho Chi Minh City, the former district it belonged to.
const provinces = JSON.parse(fs.readFileSync(new URL('../data/vnWards.json', import.meta.url), 'utf8'));

export const HCM_PROVINCE_CODE = '79';

const wardsByCode = new Map();
for (const province of provinces) {
  for (const [code, name, lat, lng, formerDistrict] of province.wards) {
    wardsByCode.set(code, {
      code, name, lat, lng, formerDistrict,
      provinceCode: province.code,
      provinceName: province.name,
      // Inner city = the 78 wards formed from the former urban districts and Thu Duc City
      innerCity: Boolean(formerDistrict),
    });
  }
}

export function findWard(code) {
  return wardsByCode.get(String(code || '')) || null;
}

const MAX_PIN_DISTANCE_KM = 30;

// Ho Chi Minh City ward boundaries, read on first use. Other provinces have no boundaries here: the answer is null.
let hcmShapes = null;
export function wardContains(ward, lat, lng) {
  if (ward.provinceCode !== HCM_PROVINCE_CODE) return null;
  hcmShapes ??= new Map(JSON.parse(fs.readFileSync(new URL('../data/hcmWardShapes.json', import.meta.url), 'utf8'))
    .features.map((feature) => [feature.properties.code, feature.geometry.coordinates]));
  const insideRing = (ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[i];
      const [x2, y2] = ring[j];
      if (y1 > lat !== y2 > lat && lng < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) inside = !inside;
    }
    return inside;
  };
  return hcmShapes.get(ward.code).some(([outer, ...holes]) => insideRing(outer) && !holes.some(insideRing));
}

export function distanceKm(lat1, lng1, lat2, lng2) {
  const rad = Math.PI / 180;
  const x = (lng2 - lng1) * rad * Math.cos(((lat1 + lat2) / 2) * rad);
  const y = (lat2 - lat1) * rad;
  return Math.sqrt(x * x + y * y) * 6371;
}

// Address, ward and pin sent by the checkout. Returns null when the ward is unknown.
export function resolveDelivery(delivery) {
  const ward = findWard(delivery?.wardCode);
  if (!ward) return null;
  const street = String(delivery.streetLine || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const note = String(delivery.note || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  const { lat, lng } = delivery;
  const pinned = Number.isFinite(lat) && Number.isFinite(lng) &&
    distanceKm(lat, lng, ward.lat, ward.lng) <= MAX_PIN_DISTANCE_KM;
  return {
    ward,
    street,
    address: [street, ward.name, ward.provinceName].filter(Boolean).join(', ') + (note ? ' (' + note + ')' : ''),
    location: pinned ? { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) } : null,
  };
}

// Accents, "đ" and the two spellings of "oà/òa" must not matter when matching typed text
function plain(text) {
  return String(text || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ').trim();
}

const innerWardsByLength = [...wardsByCode.values()].filter((ward) => ward.innerCity)
  .map((ward) => ({ ward, key: ' ' + plain(ward.name) + ' ' }))
  .sort((a, b) => b.key.length - a.key.length);

// Inner-city ward written in a free-text address ("12 Lê Lợi, Phường Bến Thành, Thành phố Hồ Chí Minh")
export function innerWardFromText(address) {
  const text = ' ' + plain(address) + ' ';
  if (!/ (ho chi minh|hcm|tphcm) /.test(text)) return null;
  return innerWardsByLength.find(({ key }) => text.includes(key))?.ward || null;
}
