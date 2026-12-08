// All coordinates below are schematic DEMO points, never campus addresses.
export const CAMPUSES = Object.freeze([
  { id: 'xiaozhai', name: '小寨学习中心', province: '陕西省', city: '西安市', district: '小寨', lat: 34.224, lng: 108.947 },
  { id: 'lianhu', name: '莲湖学习中心', province: '陕西省', city: '西安市', district: '莲湖', lat: 34.280, lng: 108.900 },
  { id: 'gaoxin', name: '高新学习中心', province: '陕西省', city: '西安市', district: '高新', lat: 34.210, lng: 108.860 },
]);

export const REGIONS = Object.freeze([
  { id: 'xian', province: '陕西省', city: '西安市', lat: 34.245, lng: 108.947 },
  { id: 'xianyang', province: '陕西省', city: '咸阳市', lat: 34.330, lng: 108.710 },
  { id: 'baoji', province: '陕西省', city: '宝鸡市', lat: 34.360, lng: 107.240 },
  { id: 'weinan', province: '陕西省', city: '渭南市', lat: 34.500, lng: 109.510 },
  { id: 'chengdu', province: '四川省', city: '成都市', lat: 30.570, lng: 104.070 },
  { id: 'mianyang', province: '四川省', city: '绵阳市', lat: 31.470, lng: 104.680 },
  { id: 'lanzhou', province: '甘肃省', city: '兰州市', lat: 36.060, lng: 103.830 },
  { id: 'zhengzhou', province: '河南省', city: '郑州市', lat: 34.750, lng: 113.630 },
  { id: 'luoyang', province: '河南省', city: '洛阳市', lat: 34.620, lng: 112.450 },
  { id: 'beijing', province: '北京市', city: '北京市', lat: 39.900, lng: 116.400 },
  { id: 'shanghai', province: '上海市', city: '上海市', lat: 31.230, lng: 121.470 },
  { id: 'guangzhou', province: '广东省', city: '广州市', lat: 23.130, lng: 113.260 },
  { id: 'shenzhen', province: '广东省', city: '深圳市', lat: 22.540, lng: 114.060 },
]);

export const DEFAULT_LOCATION = Object.freeze({ kind: 'demo', label: '西安市', regionId: 'xian', city: '西安市', province: '陕西省' });
export const STORAGE_KEY = 'youzuobiao-campus-demo-v1';

export function validCoordinates(location) {
  return Number.isFinite(location?.lat) && Number.isFinite(location?.lng)
    && Math.abs(location.lat) <= 90 && Math.abs(location.lng) <= 180;
}

export function distanceKm(a, b) {
  if (!validCoordinates(a) || !validCoordinates(b)) return null;
  const radians = n => n * Math.PI / 180;
  const dLat = radians(b.lat - a.lat), dLng = radians(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(radians(a.lat)) * Math.cos(radians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function manualLocation(id) {
  const r = REGIONS.find(r => r.id === id);
  return r ? { kind: 'manual', label: r.city, regionId: id, city: r.city, province: r.province, lat: r.lat, lng: r.lng } : null;
}

// Address fields must come from an address provider, never from the chosen campus.
// The browser's Geolocation API supplies coordinates only; absent address data is explicit.
export function deviceLocation(coords, address = null, { demo = false } = {}) {
  const text = value => typeof value === 'string' ? value.trim() : '';
  const label = [address?.poi, address?.street, address?.district, address?.city].map(text).find(Boolean) || '当前位置';
  const region = REGIONS.find(r => r.id === address?.regionId || (r.city === address?.city && (!address?.province || r.province === address.province)));
  return { kind: demo ? 'demo-device' : 'device', label,
    ...(region ? { regionId: region.id } : {}),
    ...(region?.city || text(address?.city) ? { city: region?.city || text(address.city) } : {}),
    ...(region?.province || text(address?.province) ? { province: region?.province || text(address.province) } : {}),
    lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
}

export function locationCity(location) {
  return REGIONS.find(r => r.id === location?.regionId)?.city || location?.city || '';
}

export function cityKey(location) {
  const city = locationCity(location);
  return city ? `${REGIONS.find(r => r.id === location?.regionId)?.province || location?.province || ''}/${city}` : '';
}

export function shouldPromptCityChange(current, detected, ignoredCityKey = '') {
  const before = cityKey(current), after = cityKey(detected);
  // Only a resolved city is evidence of crossing a city boundary. Coordinates
  // alone, a landmark change or a low-accuracy sample must never trigger this.
  return !!before && !!after && before !== after && after !== ignoredCityKey
    && validCoordinates(detected) && !(detected.accuracy > 1000);
}

export function selectionInDetectedCity(selection, detected) {
  const campus = CAMPUSES.find(c => c.id === selection.campusId);
  return { campusId: campus?.city === locationCity(detected) ? campus.id : null,
    location: { ...detected }, ignoredCityKey: '' };
}

export function rankCampuses(location) {
  return CAMPUSES.map((campus, index) => ({ ...campus, distance: distanceKm(location, campus), originalIndex: index }))
    .sort((a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || a.originalIndex - b.originalIndex);
}

export function recommendation(location) {
  const ranked = rankCampuses(location);
  if (location?.kind === 'demo') return { ranked, local: ranked, hasPosition: true, empty: false };
  if (location?.kind === 'manual') {
    const region = REGIONS.find(r => r.id === location.regionId);
    const local = ranked.filter(c => c.city === region?.city);
    return { ranked, local, hasPosition: true, empty: !local.length };
  }
  if (validCoordinates(location)) {
    const local = ranked.filter(c => c.distance <= 50);
    return { ranked, local, hasPosition: true, empty: !local.length };
  }
  return { ranked, local: [], hasPosition: false, empty: false };
}

export function filterCampuses(campuses, { query = '', province = '', city = '' } = {}) {
  const q = query.trim().replace(/\s+/g, '').toLocaleLowerCase();
  return campuses.filter(c => (!province || c.province === province) && (!city || c.city === city)
    && (!q || `${c.name}${c.province}${c.city}${c.district}`.toLocaleLowerCase().includes(q)));
}

// Keep the selected place visible across reloads; device coordinates stay in memory.
export function serializeSelection({ campusId, location, ignoredCityKey = '' }) {
  const campus = CAMPUSES.some(c => c.id === campusId) ? campusId : null;
  const safe = !location ? null : { kind: location.kind, label: location.label,
    ...(location.regionId ? { regionId: location.regionId } : {}),
    ...(locationCity(location) ? { city: locationCity(location) } : {}),
    ...(location.province ? { province: location.province } : {}) };
  return JSON.stringify({ version: 2, campusId: campus, location: safe, ignoredCityKey });
}

export function deserializeSelection(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (![1, 2].includes(parsed?.version)) return null;
    const saved = parsed.location;
    let location = null;
    if (saved?.kind === 'manual') location = manualLocation(saved.regionId);
    if (saved?.kind === 'demo') location = { ...DEFAULT_LOCATION };
    // V1 discarded the place name. Migrate that marker to the documented demo
    // reference, without deriving a user's location from their selected campus.
    if (saved?.kind === 'last') location = { ...DEFAULT_LOCATION };
    if (['device', 'demo-device'].includes(saved?.kind) && typeof saved.label === 'string' && saved.label.trim()) {
      const clean = value => typeof value === 'string' ? value.trim().slice(0, 80) : '';
      const region = REGIONS.find(r => r.id === saved.regionId);
      location = { kind: saved.kind, label: clean(saved.label),
        ...(region ? { regionId: region.id } : {}),
        ...(region?.city || clean(saved.city) ? { city: region?.city || clean(saved.city) } : {}),
        ...(region?.province || clean(saved.province) ? { province: region?.province || clean(saved.province) } : {}) };
      if (saved.kind === 'demo-device' && region) Object.assign(location, { lat: region.lat, lng: region.lng });
    }
    return { campusId: CAMPUSES.some(c => c.id === parsed.campusId) ? parsed.campusId : null, location,
      ignoredCityKey: typeof parsed.ignoredCityKey === 'string' ? parsed.ignoredCityKey.slice(0, 160) : '' };
  } catch { return null; }
}
