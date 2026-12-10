import { requirements, scopeNote, requirementsFile, guideFile, requirementMarkup, escapeHtml } from './prototype-requirements.mjs?v=feature-row';

const workspace = document.querySelector('.prototype-workspace');
const screen = workspace.querySelector('main.home-page');
const byId = id => document.getElementById(id);
const isShown = id => !byId(id).hidden;
const guideUrl = page => `./prototype-guide.html${page ? `?page=${page}` : ''}`;
const guidePanel = byId('prototype-guide-panel');
const currentTrigger = byId('prototype-guide-trigger');
const listTrigger = byId('prototype-requirements-trigger');
const changesTrigger = byId('prototype-changes-trigger');
const heading = byId('prototype-guide-title');
const currentBody = byId('prototype-guide-current');
const listBody = byId('prototype-guide-list');
const downloads = guidePanel.querySelector('.prototype-guide-downloads');
const guideTabs = [
  { name: 'current', trigger: currentTrigger, body: currentBody },
  { name: 'list', trigger: listTrigger, body: listBody },
];
if (changesTrigger) guideTabs.push({ name: 'changes', trigger: changesTrigger, body: byId('prototype-guide-changes') });
const rows = byId('prototype-requirements-rows');
const detail = byId('prototype-requirement-detail');
const detailBack = byId('prototype-requirement-back');
const query = byId('prototype-requirements-search');
const moduleFilter = byId('prototype-requirements-filter');
const pageLabel = byId('prototype-requirements-page');
const prev = byId('prototype-requirements-prev');
const next = byId('prototype-requirements-next');
const list = byId('prototype-requirements-results');
const modules = [...new Set(requirements.map(item => item.module))];
const pageSize = 7;
let openTab = null;
let currentKey;
let page = 1;
let selected;
let lastAction;

for (const name of modules) moduleFilter.add(new Option(name, name));
byId('prototype-guide-download').href = './' + encodeURIComponent(guideFile);
byId('prototype-requirements-download').href = './' + encodeURIComponent(requirementsFile);

const notifications = {
  system: '系统通知', service: '服务通知', transaction: '交易通知', order: '订单通知',
};
const profilePages = [
  ['profile-view', 'profile'], ['profile-settings', 'settings'], ['profile-teacher-entry', 'onboarding'],
  ['profile-orders', 'orders'], ['profile-favorites', 'favorites'], ['profile-about', 'about'],
  ['profile-privacy', 'privacy'], ['profile-terms', 'terms'],
];
const dialogPages = {
  选择需求单: 'im-record', 选择订单: 'im-record', 选择老师: 'im-record', 老师详情: 'im-record',
  发送图片: 'im-image', 图片预览: 'im-image', 添加芦顾问微信: 'im-wechat', 二维码操作: 'im-wechat',
};

function getScene() {
  if (screen.dataset.guidePage === 'math') {
    const expanded = screen.querySelector('[data-filter][aria-expanded="true"]');
    const label = { center: '学习中心', type: '教师类型', grade: '年级' }[expanded?.dataset.filter];
    return label ? ['math-filter', `数学 · ${label}筛选`] : ['math', '数学'];
  }

  if (isShown('city-change-dialog')) return ['city', '位置变更', byId('city-change-dialog')];
  if (isShown('campus-panel')) {
    return byId('cp-region-form') ? ['region', '手动选择地区'] : ['campus', '定位与学习中心'];
  }

  const title = byId('home-tab-title').textContent;
  switch (screen.dataset.activeView) {
    case 'home':
      return ['home', '首页'];
    case 'lessons':
      if (byId('lesson-review-dialog').open) return ['review-dialog', '课程评价', byId('lesson-review-dialog')];
      if (isShown('lesson-review-detail')) return ['review', byId('lesson-review-result').hidden ? '课程详情 · 待评价' : '课程详情 · 已评价'];
      if (isShown('lesson-feedback')) return ['feedback', '课程详情 · 填写反馈'];
      if (isShown('lesson-completed-detail')) return ['completed', '课程详情 · 已完成'];
      if (isShown('lesson-records')) {
        const records = byId('lesson-records');
        const status = records.querySelector('[data-record-status][aria-pressed="true"]').textContent;
        return [records.dataset.recordRole === 'teacher' ? 'teacher-records' : 'parent-records', `${title} · ${status}`];
      }
      return isShown('teaching-center') ? ['teaching', '授课中心'] : ['study', '学习中心'];
    case 'messages':
      if (screen.dataset.messagePage === 'chat') {
        const dialog = byId('message-dialog');
        if (dialog.open) {
          const dialogTitle = byId('message-dialog-title').textContent;
          return [dialogPages[dialogTitle] ?? 'im', dialogTitle, dialog];
        }
        return isShown('chat-panel') ? ['im-tools', '私信 · 更多功能'] : ['im', '私信'];
      }
      if (screen.dataset.messagePage === 'notifications') {
        const category = byId('notification-view').dataset.notificationCategory;
        return [category, notifications[category]];
      }
      return ['messages', '消息'];
    case 'profile': {
      const phone = byId('profile-phone-dialog');
      if (phone.open) {
        const phoneTitle = byId('profile-phone-title').textContent;
        return [phoneTitle === '首次登录' ? 'phone-register' : 'phone', phoneTitle, phone];
      }
      if (isShown('profile-maker-center')) {
        return isShown('profile-maker-transfer') ? ['maker-transfer', '创客中心 · 转跟进成员'] : ['maker-team', '创客中心 · 团队成员'];
      }
      if (isShown('profile-maker-income')) {
        return isShown('profile-income-withdrawals') ? ['withdrawals', `${title} · 提现记录`] : ['commission', `${title} · 分润明细`];
      }
      const profile = profilePages.find(([id]) => isShown(id));
      return [profile?.[1] ?? 'profile', title];
    }
    default:
      return ['home', '首页'];
  }
}

function updateGuide() {
  const [key, label, dialog] = getScene();
  currentTrigger.href = guideUrl(key);
  // A native business dialog makes the exterior sidebar inert while open.
  // Provide a link to the exact active scene from within the dialog.
  if (dialog) {
    const container = dialog.querySelector('form, .message-dialog-body, .city-change-card') ?? dialog;
    let link = container.querySelector('.prototype-guide-popup-link');
    if (!link) {
      link = document.createElement('a');
      link.className = 'prototype-guide-popup-link';
      link.textContent = '查看当前弹窗说明';
      link.target = '_blank';
      link.rel = 'noopener';
      container.append(link);
    }
    const url = guideUrl(key) + '&details=1';
    if (link.getAttribute('href') !== url) link.setAttribute('href', url);
  }
  if (openTab !== 'current') return;
  heading.textContent = `${label} · 页面说明`;
  if (currentKey === key) return;

  const matched = requirements.filter(item => item.pages.includes(key));
  const extended = ['home', 'campus', 'math', 'messages', 'system', 'service', 'transaction', 'order', 'profile', 'settings', 'maker-team', 'maker-transfer', 'commission', 'withdrawals'].includes(key);
  currentBody.innerHTML = matched.map(item => requirementMarkup(item, { metadata: false, anchor: false })).join('') +
    (extended ? `<p><a href="${guideUrl(key)}" target="_blank" rel="noopener">查看本页完整说明与示例</a></p>` : '');
  currentBody.scrollTop = 0;
  currentKey = key;
}

function renderList() {
  const terms = query.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const filtered = requirements.filter(item => {
    if (moduleFilter.value && moduleFilter.value !== item.module) return false;
    const searchable = [item.id, item.title, item.module, item.status, item.entry, ...item.rules].join(' ').toLowerCase();
    return terms.every(term => searchable.includes(term));
  });
  const maxPage = Math.max(1, Math.ceil(filtered.length / pageSize));
  page = Math.min(maxPage, Math.max(1, page));
  const start = (page - 1) * pageSize;
  const shown = filtered.slice(start, start + pageSize);
  rows.innerHTML = shown.map(item => `
    <li><button type="button" data-requirement="${item.id}">
      <span class="requirement-meta">${item.id} · ${item.module} · ${item.status}</span>
      <strong>${escapeHtml(item.title)}</strong>
    </button></li>`).join('');
  byId('prototype-requirements-empty').hidden = filtered.length > 0;
  pageLabel.textContent = `共 ${filtered.length} 条 · 第 ${page} / ${maxPage} 页`;
  prev.disabled = page === 1;
  next.disabled = page === maxPage;
}

function openDetail(item) {
  selected = item;
  list.hidden = true;
  detail.hidden = false;
  detail.querySelector('div').innerHTML = requirementMarkup(item, { anchor: false }) +
    `<p><a href="${guideUrl()}#req-${item.id}" target="_blank" rel="noopener">在完整说明中查看</a></p>`;
  listBody.scrollTop = 0;
  detailBack.focus({ preventScroll: true });
}

function closeDetail() {
  detail.hidden = true;
  list.hidden = false;
  rows.querySelector(`[data-requirement="${selected.id}"]`)?.focus();
  selected = null;
}

function openPanel(event, tab) {
  event.preventDefault();
  if (openTab === tab) {
    closePanel();
    return;
  }
  openTab = tab;
  lastAction = event.currentTarget;
  guidePanel.hidden = false;
  for (const item of guideTabs) {
    const active = item.name === tab;
    item.trigger.setAttribute('aria-expanded', String(active));
    item.body.hidden = !active;
  }
  downloads.hidden = tab === 'changes';
  heading.textContent = lastAction.textContent;
  if (tab === 'current') updateGuide();
  if (tab === 'list') renderList();
  heading.focus({ preventScroll: true });
  if (matchMedia('(max-width: 900px)').matches) guidePanel.scrollIntoView({ block: 'start' });
}

function closePanel() {
  guidePanel.hidden = true;
  for (const { trigger } of guideTabs) trigger.setAttribute('aria-expanded', 'false');
  openTab = null;
  lastAction?.focus();
}

for (const { name, trigger } of guideTabs) {
  trigger.addEventListener('click', event => openPanel(event, name));
}
byId('prototype-guide-close').addEventListener('click', closePanel);
byId('prototype-requirements-note').textContent = scopeNote;
query.addEventListener('input', () => { page = 1; renderList(); });
moduleFilter.addEventListener('change', () => { page = 1; renderList(); });
prev.addEventListener('click', () => { page--; renderList(); });
next.addEventListener('click', () => { page++; renderList(); });
rows.addEventListener('click', event => {
  const id = event.target.closest('[data-requirement]')?.dataset.requirement;
  if (id) openDetail(requirements.find(item => item.id === id));
});
detailBack.addEventListener('click', closeDetail);
guidePanel.addEventListener('keydown', event => {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    closePanel();
  }
});

updateGuide();
new MutationObserver(updateGuide).observe(screen, {
  attributes: true, childList: true, subtree: true,
  attributeFilter: ['data-active-view', 'data-lesson-records', 'data-record-role', 'data-message-page',
    'data-notification-category', 'aria-pressed', 'aria-expanded', 'hidden', 'open'],
});
