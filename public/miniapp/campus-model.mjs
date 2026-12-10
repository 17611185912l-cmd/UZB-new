import { xianDistrictBoundaries } from './assets/xian-district-boundaries.mjs';

// All coordinates below are schematic DEMO points, never campus addresses.
export const CAMPUSES = Object.freeze([
  { id: 'xiaozhai', name: '小寨学习中心', province: '陕西省', city: '西安市', district: '雁塔区', lat: 34.224, lng: 108.947 },
  { id: 'lianhu', name: '莲湖学习中心', province: '陕西省', city: '西安市', district: '莲湖区', lat: 34.280, lng: 108.900 },
  { id: 'gaoxin', name: '高新学习中心', province: '陕西省', city: '西安市', district: '雁塔区', lat: 34.210, lng: 108.860 },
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

// District names for the cities already offered by the prototype.
const districtsByRegion = {
  xian: ['雁塔区', '新城区', '碑林区', '莲湖区', '灞桥区', '未央区', '阎良区', '临潼区', '长安区', '高陵区', '鄠邑区', '蓝田县', '周至县'],
  xianyang: ['秦都区', '杨陵区', '渭城区', '三原县', '泾阳县', '乾县', '礼泉县', '永寿县', '长武县', '旬邑县', '淳化县', '武功县', '兴平市', '彬州市'],
  baoji: ['金台区', '渭滨区', '陈仓区', '凤翔区', '岐山县', '扶风县', '眉县', '陇县', '千阳县', '麟游县', '凤县', '太白县'],
  weinan: ['临渭区', '华州区', '潼关县', '大荔县', '合阳县', '澄城县', '蒲城县', '白水县', '富平县', '韩城市', '华阴市'],
  chengdu: ['武侯区', '锦江区', '青羊区', '金牛区', '成华区', '龙泉驿区', '青白江区', '新都区', '温江区', '双流区', '郫都区', '金堂县', '大邑县', '蒲江县', '新津区', '都江堰市', '彭州市', '邛崃市', '崇州市', '简阳市'],
  mianyang: ['涪城区', '游仙区', '安州区', '三台县', '盐亭县', '梓潼县', '北川羌族自治县', '平武县', '江油市'],
  lanzhou: ['城关区', '七里河区', '西固区', '安宁区', '红古区', '永登县', '皋兰县', '榆中县'],
  zhengzhou: ['中原区', '二七区', '管城回族区', '金水区', '上街区', '惠济区', '中牟县', '巩义市', '荥阳市', '新密市', '新郑市', '登封市'],
  luoyang: ['洛龙区', '老城区', '西工区', '瀍河回族区', '涧西区', '孟津区', '新安县', '栾川县', '嵩县', '汝阳县', '宜阳县', '洛宁县', '伊川县', '偃师区'],
  beijing: ['东城区', '西城区', '朝阳区', '丰台区', '石景山区', '海淀区', '门头沟区', '房山区', '通州区', '顺义区', '昌平区', '大兴区', '怀柔区', '平谷区', '密云区', '延庆区'],
  shanghai: ['黄浦区', '徐汇区', '长宁区', '静安区', '普陀区', '虹口区', '杨浦区', '闵行区', '宝山区', '嘉定区', '浦东新区', '金山区', '松江区', '青浦区', '奉贤区', '崇明区'],
  guangzhou: ['越秀区', '荔湾区', '海珠区', '天河区', '白云区', '黄埔区', '番禺区', '花都区', '南沙区', '从化区', '增城区'],
  shenzhen: ['福田区', '罗湖区', '南山区', '宝安区', '龙岗区', '盐田区', '龙华区', '坪山区', '光明区'],
};

export function districtsForRegion(id) {
  return Object.hasOwn(districtsByRegion, id) ? districtsByRegion[id] : [];
}

export const DEFAULT_LOCATION = Object.freeze({
  kind: 'demo', label: '雁塔区', district: '雁塔区', regionId: 'xian', city: '西安市', province: '陕西省',
});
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

export function manualLocation(id, district = '') {
  const region = REGIONS.find(r => r.id === id);
  if (!region || (district && !districtsForRegion(id).includes(district))) return null;
  return { kind: 'manual', label: district || region.city, district, regionId: id,
    city: region.city, province: region.province };
}

function pointInRing(ring, lng, lat) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [aX, aY] = ring[i], [bX, bY] = ring[j];
    if ((aY > lat) !== (bY > lat) && lng < (bX - aX) * (lat - aY) / (bY - aY) + aX) inside = !inside;
  }
  return inside;
}

function withinAccuracyOfBoundary(ring, lng, lat, accuracy) {
  const mPerDegree = 111195;
  const mPerLongitude = mPerDegree * Math.cos(lat * Math.PI / 180);
  for (let i = 1; i < ring.length; i++) {
    const [aLng, aLat] = ring[i - 1], [bLng, bLat] = ring[i];
    const x = (aLng - lng) * mPerLongitude, y = (aLat - lat) * mPerDegree;
    const dx = (bLng - aLng) * mPerLongitude, dy = (bLat - aLat) * mPerDegree;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared ? Math.max(0, Math.min(1, -(x * dx + y * dy) / lengthSquared)) : 0;
    if (Math.hypot(x + t * dx, y + t * dy) <= accuracy) return true;
  }
  return false;
}

export function districtForCoordinates({ latitude, longitude, accuracy } = {}) {
  if (!validCoordinates({ lat: latitude, lng: longitude }) ||
      !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1000) return '';
  let match = '';
  for (const [name, polygons] of xianDistrictBoundaries) {
    const polygon = polygons.find(([outer, ...holes]) => pointInRing(outer, longitude, latitude) &&
      !holes.some(ring => pointInRing(ring, longitude, latitude)));
    if (!polygon) continue;
    if (match || polygon.some(ring => withinAccuracyOfBoundary(ring, longitude, latitude, accuracy))) return '';
    match = name;
  }
  return match;
}

function cleanText(value) {
  return typeof value === 'string' ? value.trim().slice(0, 80) : '';
}

// Browser coordinates resolve locally wherever the prototype has boundaries.
export function deviceLocation(coords, address, { demo = false } = {}) {
  const district = address ? cleanText(address.district) : districtForCoordinates(coords);
  const region = address
    ? REGIONS.find(r => r.id === address.regionId || (r.city === address.city && (!address.province || r.province === address.province)))
    : district ? REGIONS.find(r => r.id === 'xian') : null;
  const city = region?.city || cleanText(address?.city);
  const province = region?.province || cleanText(address?.province);
  return { kind: demo ? 'demo-device' : 'device', label: district || city || '当前位置', district,
    ...(region ? { regionId: region.id } : {}), city, province,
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
    if (location.district) local.sort((a, b) => Number(b.district === location.district) - Number(a.district === location.district));
    return { ranked: [...local, ...ranked.filter(c => c.city !== region?.city)], local, hasPosition: false, empty: !local.length };
  }
  if (validCoordinates(location)) {
    const local = ranked.filter(c => c.distance <= 50);
    return { ranked, local, hasPosition: true, empty: !local.length };
  }
  const city = locationCity(location);
  const local = city ? ranked.filter(c => c.city === city) : [];
  return { ranked, local, hasPosition: false, empty: Boolean(city && !local.length) };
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
    ...(location.district ? { district: location.district } : {}),
    ...(locationCity(location) ? { city: locationCity(location) } : {}),
    ...(location.province ? { province: location.province } : {}) };
  return JSON.stringify({ version: 3, campusId: campus, location: safe, ignoredCityKey });
}

export function deserializeSelection(raw) {
  try {
    const parsed = JSON.parse(raw);
    if (![1, 2, 3].includes(parsed?.version)) return null;
    const saved = parsed.location;
    let location = null;
    if (saved?.kind === 'manual') location = manualLocation(saved.regionId, saved.district || '') ?? manualLocation(saved.regionId);
    if (saved?.kind === 'demo') location = { ...DEFAULT_LOCATION };
    // V1 discarded the place name. Migrate that marker to the documented demo
    // reference, without deriving a user's location from their selected campus.
    if (saved?.kind === 'last') location = { ...DEFAULT_LOCATION };
    if (['device', 'demo-device'].includes(saved?.kind)) {
      const region = REGIONS.find(r => r.id === saved.regionId);
      const city = region?.city || cleanText(saved.city);
      const province = region?.province || cleanText(saved.province);
      const district = cleanText(saved.district) ||
        (saved.kind === 'demo-device' && saved.regionId === 'xian' && saved.label === '玺岸广场' ? '雁塔区' : '');
      location = { kind: saved.kind, label: district || city || '当前位置', district, city, province,
        ...(region ? { regionId: region.id } : {}) };
    }
    return { campusId: CAMPUSES.some(c => c.id === parsed.campusId) ? parsed.campusId : null, location,
      ignoredCityKey: typeof parsed.ignoredCityKey === 'string' ? parsed.ignoredCityKey.slice(0, 160) : '' };
  } catch { return null; }
}
