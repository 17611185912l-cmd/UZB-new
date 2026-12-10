import {
  CAMPUSES, REGIONS, DEFAULT_LOCATION, STORAGE_KEY, districtsForRegion,
  validCoordinates, manualLocation, deviceLocation, recommendation, filterCampuses,
  serializeSelection, deserializeSelection,
  locationCity, cityKey, shouldPromptCityChange, selectionInDetectedCity,
} from './campus-model.mjs?v=district-location';

const trigger = document.getElementById('campus-trigger');
const headerLabel = document.getElementById('campus-label');
const headerCampus = document.getElementById('campus-name');
const panel = document.getElementById('campus-panel');
const toast = document.getElementById('campus-toast');
const cityDialog = document.getElementById('city-change-dialog');
const prototypeTools = document.getElementById('prototype-tools');
const prototypeSidebar = prototypeTools.closest('.prototype-sidebar') ?? prototypeTools;
const background = [...document.querySelectorAll('.wechat-navigation, .home-scroll, .home-footer')];
let committed = { campusId: null, location: { ...DEFAULT_LOCATION }, ignoredCityKey: '' };
try { committed = deserializeSelection(localStorage.getItem(STORAGE_KEY)) || committed; } catch { /* Private mode is supported without persistence. */ }
let draft, open = false, view = 'main', tab = 'nearby', query = '', provinceFilter = '', cityFilter = '';
let locating = false, notice = '', requestId = 0, toastTimer;
let pendingCity = null, queuedLocation = null, latestDetected = null;
let watchId = null, monitorGeneration = 0, permissionStatus = null;
const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const regionOf = location => REGIONS.find(r => r.id === location?.regionId);
const selectedCampus = id => CAMPUSES.find(c => c.id === id);
const locationPath = location => [...new Set([location?.province, location?.city, location?.district].filter(Boolean))].join(' · ');
const needsDistrict = '暂未识别到区县，请手动选择所在区县后确认。';

function selectDistrict() {
  requestId++;
  locating = false;
  view = 'region';
  render();
  panel.querySelector('#cp-region-district').focus();
}

function showToast(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2500);
}

function updateHome() {
  const campus = selectedCampus(committed.campusId);
  const locationLabel = committed.location?.label || '';
  headerLabel.textContent = locationLabel || '选择区县';
  headerLabel.hidden = !headerLabel.textContent;
  headerCampus.textContent = campus?.name || '';
  headerCampus.hidden = !campus;
  trigger.setAttribute('aria-label', `当前位置：${locationPath(committed.location) || locationLabel || '请选择区县'}${campus ? '，当前学习中心：' + campus.name : ''}，切换位置或学习中心`);
  trigger.title = [locationPath(committed.location) || locationLabel, campus?.name].filter(Boolean).join(' · ') || '选择位置或学习中心';
  updatePrototypeTools();
}

function saveSelection() {
  try { localStorage.setItem(STORAGE_KEY, serializeSelection(committed)); return true; }
  catch { return false; }
}

function showCityChange(location) {
  pendingCity = location;
  const before = locationCity(committed.location), after = locationCity(location);
  cityDialog.querySelector('#city-change-copy').textContent = `检测到您已到${after}，是否切换至${after}，还是保留在${before}？`;
  const campus = selectedCampus(committed.campusId);
  cityDialog.querySelector('#city-change-campus-copy').textContent = campus && campus.city !== after
    ? '切换后将重新推荐学习中心，当前学习中心需重新选择。' : '切换后将按新位置更新附近学习中心。';
  cityDialog.querySelector('[data-city-action="keep"]').textContent = `保留在${before}`;
  cityDialog.querySelector('[data-city-action="switch"]').textContent = `切换至${after}`;
  background.forEach(n => { n.inert = true; });
  toast.hidden = true; cityDialog.hidden = false;
  prototypeTools.inert = true; updatePrototypeTools();
  cityDialog.querySelector('[data-city-action="keep"]').focus();
}

function receiveDetectedLocation(location) {
  if (!validCoordinates(location)) return;
  latestDetected = location;
  if (open) { queuedLocation = location; return; }
  if (location.accuracy > 1000) return;
  // An unresolved city cannot prove a city change. Keep the selected place
  // until the production address provider can return city-level evidence.
  if (!cityKey(location) && cityKey(committed.location)) return;
  if (pendingCity) {
    if (shouldPromptCityChange(committed.location, location, committed.ignoredCityKey)) {
      pendingCity = location;
      if (cityDialog.querySelector('[data-city-action="switch"]').textContent !== `切换至${locationCity(location)}`) showCityChange(location);
      return;
    }
    dismissCityDialog();
  }
  if (shouldPromptCityChange(committed.location, location, committed.ignoredCityKey)) {
    showCityChange(location); return;
  }
  if (cityKey(location) && cityKey(location) === cityKey(committed.location)) {
    committed.ignoredCityKey = '';
    if (['device', 'demo-device'].includes(committed.location?.kind)) {
      committed.location = { ...location }; updateHome();
    }
    saveSelection();
  } else if (!cityKey(committed.location) && ['device', 'demo-device'].includes(committed.location?.kind)) {
    committed.location = { ...location }; updateHome(); saveSelection();
  }
}

function dismissCityDialog() {
  pendingCity = null; cityDialog.hidden = true;
  prototypeTools.inert = false; updatePrototypeTools();
  background.forEach(n => { n.inert = false; });
  trigger.focus();
}

function keepCurrentCity() {
  if (!pendingCity) return;
  committed.ignoredCityKey = cityKey(pendingCity);
  saveSelection(); dismissCityDialog();
}

cityDialog.addEventListener('click', event => {
  const action = event.target.closest('[data-city-action]')?.dataset.cityAction;
  if (action === 'keep') keepCurrentCity();
  if (action === 'switch' && pendingCity) {
    committed = selectionInDetectedCity(committed, pendingCity);
    saveSelection(); updateHome(); dismissCityDialog(); openPicker();
  }
});

// Resolve district boundaries locally. A production address provider can supply wider coverage.
function resolveDevicePosition(position) { return deviceLocation(position.coords); }

function stopMonitoring() {
  monitorGeneration++;
  if (watchId !== null) navigator.geolocation?.clearWatch?.(watchId);
  watchId = null;
}

function startMonitoring() {
  if (document.hidden || watchId !== null || !navigator.geolocation?.watchPosition) return;
  const generation = ++monitorGeneration;
  try {
    watchId = navigator.geolocation.watchPosition(position => {
      if (generation === monitorGeneration) receiveDetectedLocation(resolveDevicePosition(position));
    }, error => {
      if (generation === monitorGeneration && error.code === 1) stopMonitoring();
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  } catch { stopMonitoring(); }
}

async function checkGrantedPermission() {
  if (!window.isSecureContext || !navigator.permissions?.query || document.hidden) return;
  try {
    permissionStatus ||= await navigator.permissions.query({ name: 'geolocation' });
    permissionStatus.onchange = () => permissionStatus.state === 'granted' ? startMonitoring() : stopMonitoring();
    if (permissionStatus.state === 'granted') startMonitoring();
  } catch { /* Environments without Permissions API still allow explicit location. */ }
}
document.addEventListener('visibilitychange', () => document.hidden ? stopMonitoring() : checkGrantedPermission());
window.addEventListener('pagehide', stopMonitoring);
window.addEventListener('pageshow', checkGrantedPermission);

function openPicker() {
  if (pendingCity) return;
  draft = { campusId: committed.campusId, location: committed.location ? { ...committed.location } : null };
  open = true; view = 'main'; tab = 'nearby'; query = ''; provinceFilter = ''; cityFilter = ''; notice = ''; locating = false;
  requestId++;
  toast.hidden = true;
  background.forEach(n => { n.inert = true; });
  panel.hidden = false;
  trigger.setAttribute('aria-expanded', 'true');
  render();
  panel.querySelector('[data-action="close"]').focus();
}

function closePicker() {
  open = false; requestId++; locating = false;
  panel.hidden = true;
  background.forEach(n => { n.inert = false; });
  trigger.setAttribute('aria-expanded', 'false');
  trigger.focus();
  updatePrototypeTools();
  if (queuedLocation) {
    const location = queuedLocation; queuedLocation = null;
    receiveDetectedLocation(location);
  }
}

function commit(campusId) {
  if (campusId && !selectedCampus(campusId)) return;
  if (!draft.location?.district) {
    notice = needsDistrict;
    selectDistrict();
    return;
  }
  committed = { campusId, location: draft.location ? { ...draft.location } : null,
    ignoredCityKey: latestDetected && cityKey(latestDetected) !== cityKey(draft.location) ? cityKey(latestDetected) : '' };
  queuedLocation = null;
  const saved = saveSelection();
  updateHome();
  closePicker();
  showToast(`${campusId ? '已切换至' + selectedCampus(campusId).name : '已使用' + draft.location.label + '，暂不选学习中心'}${saved ? '' : '（仅本次有效）'}`);
}

function toolbar(title, region = false) {
  return `<div class="cp-toolbar"><button type="button" data-action="${region ? 'back' : 'close'}">返回</button><h1 id="campus-panel-title">${title}</h1>${region ? '<button type="button" class="cp-close" data-action="close">取消</button>' : ''}</div>`;
}

function render() {
  if (!open) return;
  updatePrototypeTools();
  // Keep the external prototype tools accessible while the phone's own
  // background is inert. City-change confirmation remains a modal dialog.
  panel.setAttribute('aria-modal', 'false');
  if (view === 'region') { renderRegion(); return; }
  const current = selectedCampus(committed.campusId);
  panel.innerHTML = `${toolbar('选择学习中心')}
    <div class="cp-body">
      <section class="cp-position" aria-label="位置设置">
        <p class="cp-eyebrow">${current ? '已选学习中心：' + escape(current.name) : '尚未选择学习中心'} · 确认后更新首页</p>
        <div class="cp-position-heading"><h2>${escape(draft.location?.label || '请选择区县')}</h2></div>
        ${draft.location?.province && draft.location?.city ? `<p>${escape(locationPath({ province: draft.location.province, city: draft.location.city }))}</p>` : ''}
        <div class="cp-position-actions"><button type="button" class="cp-primary" data-action="locate" ${locating ? 'disabled' : ''}>${locating ? '正在定位…' : '允许并定位'}</button><button type="button" class="cp-secondary" data-action="region">手动选地区</button></div>
        ${locating ? '<button type="button" class="cp-text-button" data-action="cancel-location">取消本次定位</button>' : ''}
      </section>
      <div id="cp-notice" role="status" aria-live="polite">${notice ? `<div class="cp-notice ${notice.startsWith('定位成功') ? 'cp-info' : ''}"><p>${escape(notice)}</p><button type="button" data-action="region">手动选择地区</button></div>` : ''}</div>
      <div class="cp-tabs" role="tablist" aria-label="学习中心范围">
        <button type="button" role="tab" data-tab="nearby" aria-selected="${tab === 'nearby'}" aria-controls="cp-results">附近推荐</button>
        <button type="button" role="tab" data-tab="all" aria-selected="${tab === 'all'}" aria-controls="cp-results">全部学习中心（${CAMPUSES.length}）</button>
      </div>
      <label class="cp-search"><input id="cp-search" type="search" placeholder="搜索学习中心名称、城市或区县" aria-label="搜索学习中心名称、城市或区县" value="${escape(query)}" /></label>
      <div class="cp-filters" id="cp-filters" ${tab !== 'all' ? 'hidden' : ''}>
        <label><select id="cp-province-filter" aria-label="筛选省份"><option value="">全部省份</option>${[...new Set(REGIONS.map(r => r.province))].map(p => `<option ${p === provinceFilter ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
        <label><select id="cp-city-filter" aria-label="筛选城市">${cityFilterOptions()}</select></label>
      </div>
      <div id="cp-results" role="tabpanel" aria-label="学习中心列表"></div>
    </div>
    <div class="cp-bottom">
      <button type="button" id="cp-confirm" class="cp-primary" data-action="confirm">确认选择</button>
      <button type="button" class="cp-text-button" data-action="position-only" ${draft.location?.district && !locating ? '' : 'hidden'}>仅使用此区县</button>
    </div>`;
  renderList();
}

function cityFilterOptions() {
  const list = REGIONS.filter(r => !provinceFilter || r.province === provinceFilter);
  return '<option value="">全部城市</option>' + list.map(r => `<option value="${r.city}" ${r.city === cityFilter ? 'selected' : ''}>${r.city}</option>`).join('');
}

function distanceText(campus) {
  if (campus.distance == null) return '距离暂不可用';
  if (campus.distance < 0.1) return '不足 100 米';
  const value = campus.distance < 1 ? `${Math.round(campus.distance * 1000)} 米` : `${campus.distance < 10 ? campus.distance.toFixed(1) : Math.round(campus.distance)} 公里`;
  return `约 ${value}`;
}

function card(campus, nearestId) {
  const region = regionOf(draft.location);
  const cross = region && region.province !== campus.province ? '跨省' : region && region.city !== campus.city ? '异地' : '';
  return `<label class="cp-card"><input type="radio" name="campus-choice" value="${campus.id}" ${draft.campusId === campus.id ? 'checked' : ''} /><span class="cp-card-main"><span class="cp-card-title"><strong>${campus.name}</strong>${campus.id === nearestId ? `<span class="cp-badge">${validCoordinates(draft.location) || draft.location?.kind === 'demo' ? '最近推荐' : '同区推荐'}</span>` : ''}${cross ? `<span class="cp-badge">${cross}</span>` : ''}</span><p>${campus.province} · ${campus.city} · ${campus.district}</p><p class="cp-distance">${distanceText(campus)}</p></span></label>`;
}

function renderList() {
  const result = panel.querySelector('#cp-results');
  if (!result) return;
  const rec = recommendation(draft.location);
  const first = rec.ranked[0];
  const sameDistrict = draft.location?.district && first?.city === locationCity(draft.location)
    && first.district === draft.location.district;
  const nearestId = rec.hasPosition || sameDistrict ? first?.id : null;
  let campuses = tab === 'nearby' && !rec.empty && rec.local.length ? rec.local : rec.ranked;
  campuses = filterCampuses(campuses, { query, province: tab === 'all' ? provinceFilter : '', city: tab === 'all' ? cityFilter : '' });
  let introduction = '';
  if (tab === 'nearby' && rec.empty) {
    const emptyHeading = rec.hasPosition ? '附近 50 公里内暂无学习中心' : locationCity(draft.location) + '暂无学习中心';
    introduction = `<div class="cp-no-local"><strong>${escape(emptyHeading)}</strong><p>最近的学习中心位于陕西省西安市。您可选择下方邻近城市的学习中心。</p></div><h2 class="cp-list-heading">其他城市的最近学习中心</h2>`;
  } else if (!rec.hasPosition && !draft.location?.district) {
    introduction = '<div class="cp-notice cp-info"><p>尚未确认区县，暂按默认顺序展示。请定位或手动选地区。</p></div>';
  }
  const sortText = draft.location?.kind === 'demo' ? '按参考位置推荐' : rec.hasPosition ? '按距离由近到远' : draft.location?.district ? '优先展示同区县及同城中心' : '默认展示 · 未进行距离排序';
  result.innerHTML = `${introduction}<p class="cp-list-meta">${sortText} · ${campuses.length} 个结果</p>${campuses.length ? `<div role="radiogroup" aria-label="选择学习中心">${campuses.map(c => card(c, nearestId)).join('')}</div>` : '<div class="cp-empty"><h2>没有找到符合条件的学习中心</h2><p>可更换地区、搜索词或清空筛选。</p><button type="button" class="cp-secondary" data-action="clear-filters">清空搜索与筛选</button></div>'}`;
  updateConfirmation();
}

function updateConfirmation() {
  const campus = selectedCampus(draft.campusId);
  panel.querySelector('#cp-confirm').disabled = !campus || locating;
  updatePrototypeTools();
}

function regionCityOptions(province, selectedId) {
  return REGIONS.filter(r => r.province === province)
    .map(r => `<option value="${r.id}" ${r.id === selectedId ? 'selected' : ''}>${r.city}</option>`).join('');
}

function districtOptions(regionId, selected) {
  return '<option value="">请选择区县</option>' + districtsForRegion(regionId)
    .map(district => `<option ${district === selected ? 'selected' : ''}>${district}</option>`).join('');
}

function renderRegion() {
  const region = regionOf(draft.location);
  const province = region?.province || '陕西省';
  const cityId = region?.id || REGIONS.find(r => r.province === province).id;
  panel.innerHTML = `${toolbar('手动选择地区', true)}
    <div class="cp-body"><div class="cp-position">
      <h2 class="cp-list-heading">选择您所在的地区</h2>
      <p>请选择省、市和区县。${notice === needsDistrict ? ' 暂未识别到所在区县。' : ''}</p>
      <form id="cp-region-form" class="cp-region-form">
        <label>省 / 直辖市<select id="cp-region-province" aria-label="选择省份">${[...new Set(REGIONS.map(r => r.province))].map(p => `<option ${p === province ? 'selected' : ''}>${p}</option>`).join('')}</select></label>
        <label>城市<select id="cp-region-city" aria-label="选择城市">${regionCityOptions(province, cityId)}</select></label>
        <label>区县<select id="cp-region-district" aria-label="选择区县" required>${districtOptions(cityId, draft.location?.district)}</select></label>
        <button type="submit" class="cp-primary">使用该地区查找学习中心</button>
      </form>
    </div></div>`;
}

export function geolocationErrorMessage(code) {
  if (code === 1) return '您未允许位置权限。可以手动选择地区；如需重试，请先在浏览器或系统设置中允许位置权限。';
  if (code === 3) return '定位超时，请重试或手动选择地区。';
  return '暂时无法获取位置，请检查系统定位设置，或手动选择地区。';
}

function beginLocation() {
  if (locating) return;
  if (!window.isSecureContext || !navigator.geolocation) {
    notice = '当前环境不支持定位，请手动选择地区。'; render(); return;
  }
  const token = ++requestId;
  locating = true; notice = ''; render();
  const fail = message => {
    if (!open || token !== requestId) return;
    locating = false; notice = message; render(); panel.querySelector('[data-action="region"]').focus();
  };
  try {
    navigator.geolocation.getCurrentPosition(position => {
      if (!open || token !== requestId) return;
      let location;
      try { location = resolveDevicePosition(position); }
      catch { fail('暂时无法获取位置名称，请重试或手动选择地区。'); return; }
      if (!open || token !== requestId) return;
      if (!validCoordinates(location)) { fail('定位返回的信息不可用，请手动选择地区。'); return; }
      startMonitoring();
      locating = false; draft.location = location; draft.campusId = null; tab = 'nearby'; query = ''; provinceFilter = ''; cityFilter = '';
      notice = location.district ? '定位成功，已识别到' + location.district + '。' : needsDistrict;
      render();
      if (!location.district) panel.querySelector('[data-action="region"]').focus();
    }, error => fail(geolocationErrorMessage(error.code)), { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 });
  } catch { fail('定位启动失败，请重试或手动选择地区。'); }
}

function updatePrototypeTools() {
  const selection = open ? draft : committed;
  const location = selection?.location;
  const unavailable = Boolean(pendingCity) || locating;
  const positionOnly = prototypeTools.querySelector('#cp-position-only');
  positionOnly.textContent = location?.district ? `仅使用${location.label}，暂不选学习中心` : '请先定位或手动选择区县';
  positionOnly.disabled = !location?.district || unavailable;
  prototypeTools.querySelector('[data-prototype-action="demo-location"]').disabled = unavailable;
  prototypeTools.querySelector('[type="submit"]').disabled = unavailable;
}

function initializePrototypeTools() {
  prototypeTools.querySelector('[name="detected-city"]').innerHTML = REGIONS.map(r =>
    `<option value="${r.id}" ${r.id === 'chengdu' ? 'selected' : ''}>${r.city}</option>`).join('');
  prototypeTools.addEventListener('click', event => {
    const button = event.target.closest('[data-prototype-action]');
    if (!button || button.disabled || pendingCity) return;
    if (!open) openPicker();
    if (button.dataset.prototypeAction === 'position-only') { commit(null); return; }
    requestId++; locating = false;
    draft.location = deviceLocation({ latitude: 34.224, longitude: 108.947, accuracy: 30 },
      { regionId: 'xian', district: '雁塔区' }, { demo: true });
    draft.campusId = null; view = 'main'; tab = 'nearby'; query = ''; provinceFilter = ''; cityFilter = ''; notice = '';
    render();
  });
  prototypeTools.querySelector('#cp-demo-location-form').addEventListener('submit', event => {
    event.preventDefault();
    if (pendingCity || locating) return;
    const region = REGIONS.find(r => r.id === event.target.elements['detected-city'].value);
    if (!region) return;
    const location = deviceLocation({ latitude: region.lat, longitude: region.lng, accuracy: 30 },
      { regionId: region.id, district: districtsForRegion(region.id)[0] }, { demo: true });
    queuedLocation = null;
    if (open) closePicker();
    receiveDetectedLocation(location);
    if (!pendingCity) prototypeTools.querySelector('#prototype-status').textContent =
      cityKey(location) === cityKey(committed.location) ? '仍在同一城市，无需切换。' : '已保留当前城市。';
  });
}

trigger.addEventListener('click', openPicker);
panel.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled) return;
  if (button.dataset.tab) {
    tab = button.dataset.tab;
    panel.querySelectorAll('[data-tab]').forEach(n => n.setAttribute('aria-selected', String(n.dataset.tab === tab)));
    panel.querySelector('#cp-filters').hidden = tab !== 'all';
    renderList(); return;
  }
  switch (button.dataset.action) {
    case 'close': closePicker(); break;
    case 'back': view = 'main'; render(); panel.querySelector('[data-action="region"]').focus(); break;
    case 'region': selectDistrict(); break;
    case 'locate': beginLocation(); break;
    case 'cancel-location': requestId++; locating = false; notice = '已取消本次定位；可手动选择地区。'; render(); break;
    case 'confirm': commit(draft.campusId); break;
    case 'position-only': commit(null); break;
    case 'clear-filters': query = ''; provinceFilter = ''; cityFilter = ''; render(); panel.querySelector('#cp-search').focus(); break;
  }
});

panel.addEventListener('input', event => {
  if (event.target.id === 'cp-search') { query = event.target.value; renderList(); }
});
panel.addEventListener('change', event => {
  const input = event.target;
  if (input.name === 'campus-choice') { draft.campusId = input.value; updateConfirmation(); }
  if (input.id === 'cp-region-province' || input.id === 'cp-region-city') {
    const city = panel.querySelector('#cp-region-city');
    if (input.id === 'cp-region-province') city.innerHTML = regionCityOptions(input.value);
    panel.querySelector('#cp-region-district').innerHTML = districtOptions(city.value);
  }
  if (input.id === 'cp-province-filter') {
    provinceFilter = input.value; cityFilter = '';
    panel.querySelector('#cp-city-filter').innerHTML = cityFilterOptions(); renderList();
  }
  if (input.id === 'cp-city-filter') { cityFilter = input.value; renderList(); }
});
panel.addEventListener('submit', event => {
  if (event.target.id !== 'cp-region-form') return;
  event.preventDefault();
  const district = panel.querySelector('#cp-region-district').value;
  const next = district && manualLocation(panel.querySelector('#cp-region-city').value, district);
  if (!next) return;
  draft.location = next; draft.campusId = null;
  view = 'main'; tab = 'nearby'; query = ''; provinceFilter = ''; cityFilter = ''; notice = '';
  render(); panel.querySelector('[data-action="close"]').focus();
});
document.addEventListener('keydown', event => {
  if (pendingCity) {
    if (event.key === 'Escape') { event.preventDefault(); keepCurrentCity(); return; }
    if (event.key === 'Tab') {
      const buttons = [...cityDialog.querySelectorAll('button, a[href]')];
      if (event.shiftKey && document.activeElement === buttons[0]) { event.preventDefault(); buttons.at(-1).focus(); }
      else if (!event.shiftKey && document.activeElement === buttons.at(-1)) { event.preventDefault(); buttons[0].focus(); }
    }
    return;
  }
  if (!open) return;
  if (event.key === 'Escape') {
    event.preventDefault();
    if (view === 'region') { view = 'main'; render(); panel.querySelector('[data-action="region"]').focus(); }
    else closePicker();
    return;
  }
  if (event.key !== 'Tab') return;
  const selector = 'a[href], button:not(:disabled), input, select, summary';
  const focusable = [...panel.querySelectorAll(selector), ...prototypeSidebar.querySelectorAll(selector)]
    .filter(node => node.getClientRects().length && (node.matches('summary') || !node.closest('details:not([open])')));
  const inScope = panel.contains(document.activeElement) || prototypeSidebar.contains(document.activeElement);
  const first = focusable[0], last = focusable[focusable.length - 1];
  if (!first) return;
  if (event.shiftKey && (document.activeElement === first || !inScope)) { event.preventDefault(); last.focus(); }
  else if (!event.shiftKey && (document.activeElement === last || !inScope)) { event.preventDefault(); first.focus(); }
});
initializePrototypeTools();
updateHome();
checkGrantedPermission();
