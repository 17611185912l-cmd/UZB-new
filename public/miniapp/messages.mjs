import { shareRecords, initialNotifications, teacherCards } from './messages-data.mjs?v=all-notice-types';

const categories = [
  { key: 'system', title: '系统通知', icon: 'bell' },
  { key: 'service', title: '服务通知', icon: 'service' },
  { key: 'transaction', title: '交易通知', icon: 'transaction' },
  { key: 'order', title: '订单通知', icon: 'order' },
];
const shareLabels = { demand: '需求单', order: '订单', teacher: '老师' };
const teacherFilters = [
  { key: 'subject', label: '科目', values: teacher => teacher.subjects },
  { key: 'district', label: '区域', values: teacher => [teacher.district] },
  { key: 'type', label: '老师类型', values: teacher => [teacher.type] },
  { key: 'mode', label: '授课方式', values: teacher => teacher.modes },
];
const teachers = teacherCards.map((teacher, index) => ({
  ...teacher,
  id: 'teacher-' + index,
  title: teacher.name,
  status: teacher.degree,
  summary: teacher.school + ' · ' + teacher.years,
  fields: [
    ['授课科目', teacher.subjects.join('、')],
    ['授课方式', teacher.modes.join('、')],
    ['所在区域', '西安' + teacher.district],
  ],
}));
const records = { ...shareRecords, teacher: teachers };

const byId = id => document.getElementById(id);
const screen = document.querySelector('.home-page--updated');
const title = screen.querySelector('.home-tab-title');
const overview = byId('message-overview');
const categoryList = byId('notification-categories');
const notificationView = byId('notification-view');
const notificationItems = byId('notification-items');
const privateConversation = byId('private-conversation');
const chat = byId('message-chat');
const log = byId('chat-log');
const composer = byId('chat-composer');
const draft = byId('chat-draft');
const chatPanel = byId('chat-panel');
const moreTools = composer.querySelector('[data-chat-panel="more"]');
const imageInput = byId('chat-image-input');
const back = byId('message-back');
const home = byId('message-home');
const dialog = byId('message-dialog');
const toast = byId('message-toast');
const messageTab = screen.querySelector('[data-home-tab="messages"]');

const accountMessages = new Map();
let activeAccount;
let notices;
let messages;
let category = null;
let page = 'overview';
let imageRequest = 0;
let toastTimer;

const escape = value => String(value).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[c]);
const icon = name => `<svg aria-hidden="true"><use href="./assets/messages/icons.svg#${name}"></use></svg>`;
const avatar = (name, className, alt = '') => `<img class="${className}" src="./assets/messages/${name}" alt="${escape(alt)}" />`;

function showNotice(text) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 2200);
}

function suffixForUnread(count) {
  return count ? '，' + count + '条未读' : '';
}

function renderCategories() {
  let total = 0;
  categoryList.innerHTML = categories.map(item => {
    const entries = notices[item.key];
    const latest = entries[0];
    const unread = entries.filter(entry => entry.unread).length;
    total += unread;
    return `<button class="message-overview-row" type="button" data-notification="${item.key}" aria-label="查看${item.title}${suffixForUnread(unread)}">
      <span class="message-category-icon">${icon(item.icon)}${unread ? '<i class="message-unread-dot" aria-hidden="true"></i>' : ''}</span>
      <span class="message-row-copy">
        <span class="message-row-heading"><strong>${item.title}</strong></span>
        <span class="message-row-summary">${escape(latest?.text.split('\n')[0] ?? '暂无通知')}</span>
      </span>
    </button>`;
  }).join('');
  const badge = byId('message-tab-badge');
  badge.textContent = total;
  badge.hidden = total === 0;
  if (total) messageTab.setAttribute('aria-description', `${total}条未读通知`);
  else messageTab.removeAttribute('aria-description');
}

function renderNotifications() {
  notificationView.dataset.notificationCategory = category.key;
  const entries = notices[category.key];
  byId('notification-actions').hidden = entries.length === 0;
  byId('notification-status').textContent = entries.length ? '没有更多了' : '暂无通知';
  notificationItems.hidden = entries.length === 0;
  notificationItems.innerHTML = entries.map(item => `<li class="notification-card" aria-label="${item.unread ? '未读' : '已读'}通知">
    <div class="notification-heading">
      <span class="message-category-icon">${icon('bell')}${item.unread ? '<i class="message-unread-dot" aria-hidden="true"></i>' : ''}</span>
      <strong>${escape(item.title)}</strong>
    </div>
    <p>${escape(item.text)}</p>
    <div class="notification-detail">${escape(item.target)}</div>
  </li>`).join('');
}

function updateTitle(text) {
  title.textContent = text;
  document.title = text + ' · 优坐标';
}

function showPage(next, focus = true) {
  page = next;
  screen.dataset.messagePage = next;
  overview.hidden = next !== 'overview';
  notificationView.hidden = next !== 'notifications';
  chat.hidden = next !== 'chat';
  back.hidden = next === 'overview';
  home.hidden = next !== 'chat';
  if (focus || screen.dataset.activeView === 'messages') {
    updateTitle(next === 'chat' ? '芦顾问' : next === 'notifications' ? category.title : '消息');
  }
  if (next === 'chat') {
    updateDraft(draft.value);
    renderHistory();
  }
  if (focus) {
    if (next === 'overview') {
      (category ? categoryList.querySelector(`[data-notification="${category.key}"]`) : privateConversation).focus({ preventScroll: true });
    } else {
      back.focus({ preventScroll: true });
    }
  }
}

function closeChatTools() {
  imageRequest++;
  setChatPanel(false);
  if (dialog.open) dialog.close();
  toast.hidden = true;
}

categoryList.addEventListener('click', event => {
  const key = event.target.closest('[data-notification]')?.dataset.notification;
  if (!key) return;
  category = categories.find(item => item.key === key);
  renderNotifications();
  showPage('notifications');
  notificationView.querySelector('.message-scroll').scrollTop = 0;
});

byId('notification-read-all').addEventListener('click', () => {
  for (const item of notices[category.key]) item.unread = false;
  renderNotifications();
  renderCategories();
  showNotice('已将本类通知全部标为已读');
});

privateConversation.addEventListener('click', () => {
  category = null;
  closeChatTools();
  showPage('chat');
});
back.addEventListener('click', () => {
  closeChatTools();
  showPage('overview');
});
home.addEventListener('click', () => screen.querySelector('[data-home-tab="home"]').click());
screen.addEventListener('home-tab-change', event => {
  closeChatTools();
  category = null;
  showPage('overview', false);
  if (event.detail === 'messages') overview.scrollTop = 0;
});

function updateDraft(value) {
  if (draft.value !== value) draft.value = value;
  byId('chat-send').hidden = !value.trim();
  draft.style.height = '';
  if (draft.getClientRects().length) {
    const style = getComputedStyle(draft);
    draft.style.height = Math.min(draft.scrollHeight + 2, parseFloat(style.maxHeight)) + 'px';
  }
}

function scrollToLatest() {
  if (page === 'chat' && screen.dataset.activeView === 'messages') log.scrollTop = log.scrollHeight;
}

function recordMarkup(kind, record, withAction = false) {
  const isTeacher = kind === 'teacher';
  const fields = isTeacher ? record.fields : record.fields.filter(([label]) => label !== '辅导科目');
  const subject = record.fields.find(([label]) => label === '辅导科目')?.[1];
  const heading = kind === 'order' && subject ? subject + '辅导' : record.title;
  const recordHeader = isTeacher
    ? `<span class="message-record-person">${avatar(record.portrait, 'chat-avatar')}<span><strong>${record.title}</strong><small>${record.summary}</small></span></span>`
    : `<strong>${heading}</strong>`;
  return `<span class="message-record">
    <span class="message-record-heading"><span>${isTeacher ? '老师名片' : shareLabels[kind]}</span><em>${record.status}</em></span>
    ${recordHeader}
    <span class="message-record-facts">${fields.map(([label, value]) => `<span>${escape(label)}</span><span>${escape(value)}</span>`).join('')}</span>
    ${isTeacher ? '' : `<small>${shareLabels[kind]}编号 ${record.id}</small>`}
    ${withAction ? `<span class="message-record-detail">查看${shareLabels[kind]}详情${icon('next')}</span>` : ''}
  </span>`;
}

function historyMarkup(message, index) {
  const { attachment } = message;
  const showTime = index === 0 || messages[index - 1].time !== message.time;
  let content;
  if (attachment?.kind === 'image') {
    content = `<button class="chat-attachment" data-chat-message="${index}" aria-label="查看图片：${escape(attachment.name)}"><img alt="${escape(attachment.name)}" src="${escape(attachment.url)}" /></button>`;
  } else if (attachment) {
    content = `<button class="chat-attachment" data-chat-message="${index}" aria-label="查看${shareLabels[attachment.kind]}：${attachment.record.title}">${recordMarkup(attachment.kind, attachment.record, true)}</button>`;
  } else {
    content = `<p class="chat-bubble">${escape(message.text)}</p>`;
  }
  return `${showTime ? `<div class="chat-time"><time datetime="${message.time}">${message.time}</time></div>` : ''}
    <div class="chat-message">
      ${avatar('chat-self-avatar.png', 'chat-avatar', '我')}
      ${content}
    </div>`;
}

function renderHistory() {
  log.innerHTML = messages.map(historyMarkup).join('');
  for (const image of log.querySelectorAll('.chat-attachment > img')) {
    image.addEventListener('load', scrollToLatest, { once: true });
  }
  requestAnimationFrame(scrollToLatest);
}

function appendMessage(text, attachment) {
  const time = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  messages.push({ text, attachment, time });
  renderConversation();
  renderHistory();
}

function renderConversation() {
  const latest = messages.at(-1);
  byId('private-message-summary').textContent = latest?.text ?? '暂无消息';
  const lastTime = byId('private-message-time');
  lastTime.hidden = !latest;
  lastTime.dateTime = latest?.time ?? '';
  lastTime.textContent = latest?.time ?? '';
}

function sendDraft() {
  const text = draft.value.trim();
  if (!text) return;
  appendMessage(text);
  updateDraft('');
  setChatPanel(false);
}

draft.addEventListener('input', () => updateDraft(draft.value));
draft.addEventListener('focus', () => setChatPanel(false));
draft.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && event.keyCode !== 229) {
    event.preventDefault();
    sendDraft();
  } else if (event.key === 'Escape') {
    draft.blur();
  }
});
composer.addEventListener('submit', event => {
  event.preventDefault();
  sendDraft();
});
moreTools.addEventListener('click', () => {
  draft.blur();
  setChatPanel(chatPanel.hidden);
});

function setChatPanel(expanded) {
  chatPanel.hidden = !expanded;
  moreTools.setAttribute('aria-expanded', String(expanded));
  moreTools.setAttribute('aria-label', expanded ? '收起更多功能' : '更多功能');
  requestAnimationFrame(scrollToLatest);
}

chatPanel.addEventListener('click', event => {
  const kind = event.target.closest('[data-share-kind]')?.dataset.shareKind;
  if (kind === 'image') imageInput.click();
  else if (kind) {
    setChatPanel(false);
    openRecordPicker(kind);
  }
});

function openDialog(heading, body, footer) {
  const alreadyOpen = dialog.open;
  dialog.innerHTML = `<header class="message-dialog-header">
    <h2 id="message-dialog-title">${heading}</h2>
    <button type="button" aria-label="关闭" data-dialog-close>${icon('close')}</button>
  </header>
  <div class="message-dialog-body">${body}</div>
  <footer class="message-dialog-footer">${footer}</footer>`;
  if (!alreadyOpen) dialog.showModal();
  else dialog.querySelector('button').focus();
}

dialog.addEventListener('click', event => {
  if (event.target.closest('[data-dialog-close]')) dialog.close();
  if (event.target === dialog) {
    const bounds = dialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
  }
});

function openRecordPicker(kind) {
  const label = shareLabels[kind];
  const filterFields = kind === 'teacher' ? teacherFilters.map(({ key, label, values }) => {
    const options = [...new Set(teachers.flatMap(values))];
    return `<label>${label}<select name="${key}"><option value="">不限</option>${options.map(value => `<option>${escape(value)}</option>`).join('')}</select></label>`;
  }).join('') : '';
  openDialog(
    '选择' + label,
    `${filterFields ? `<div class="message-filters">${filterFields}</div><div class="message-picker-summary"><span id="message-match-count"></span><button type="button" id="message-reset-filters">清空筛选</button></div>` : ''}
    <div class="message-share-list" role="radiogroup" aria-label="可发送的${label}"></div>`,
    `<span id="message-picker-selection">请选择一条内容发送</span><button type="button" id="message-share-send" class="message-primary" disabled>发送${label}</button>`,
  );
  const list = dialog.querySelector('.message-share-list');
  const send = byId('message-share-send');
  const selection = byId('message-picker-selection');
  let available = records[kind];
  let selected = null;
  function renderOptions() {
    const filters = Array.from(dialog.querySelectorAll('.message-filters select'));
    available = records[kind].filter(record => filters.every(select => !select.value
      || teacherFilters.find(filter => filter.key === select.name).values(record).includes(select.value)));
    selected = null;
    send.disabled = true;
    selection.textContent = '请选择一条内容发送';
    const count = byId('message-match-count');
    if (count) count.textContent = `共 ${available.length} 位老师`;
    list.innerHTML = available.length
      ? available.map(record => `<label class="message-share-option"><input type="radio" name="message-record" value="${record.id}" aria-label="${record.title}" />${recordMarkup(kind, record)}</label>`).join('')
      : '<p class="message-picker-empty">暂无符合条件的老师</p>';
  }
  dialog.querySelector('.message-filters')?.addEventListener('change', renderOptions);
  byId('message-reset-filters')?.addEventListener('click', () => {
    for (const select of dialog.querySelectorAll('.message-filters select')) select.value = '';
    renderOptions();
  });
  list.addEventListener('change', event => {
    selected = available.find(record => record.id === event.target.value);
    send.disabled = !selected;
    selection.textContent = selected ? '已选择：' + selected.title : '';
  });
  send.addEventListener('click', () => {
    if (!selected) return;
    appendMessage(`[${label}] ${selected.title}`, { kind, record: selected });
    dialog.close();
  });
  renderOptions();
}

const imageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
imageInput.addEventListener('change', () => {
  const file = imageInput.files[0];
  imageInput.value = '';
  if (!file) return;
  if (!imageTypes.includes(file.type)) { showNotice('请选择 JPG、PNG、WebP 或 GIF 图片'); return; }
  if (file.size > 10 * 1024 * 1024) { showNotice('图片大小不能超过10MB'); return; }
  const request = ++imageRequest;
  const reader = new FileReader();
  reader.addEventListener('load', () => {
    if (request !== imageRequest || page !== 'chat' || screen.dataset.activeView !== 'messages') return;
    setChatPanel(false);
    const attachment = { kind: 'image', name: file.name, url: reader.result };
    showImage(attachment, true);
  });
  reader.addEventListener('error', () => {
    if (request === imageRequest) showNotice('图片读取失败，请重新选择');
  });
  reader.readAsDataURL(file);
});

function showImage(attachment, pending) {
  openDialog(
    pending ? '发送图片' : '图片预览',
    `<img class="message-image-preview" src="${escape(attachment.url)}" alt="" /><p class="message-image-name">${escape(attachment.name)}</p>`,
    pending
      ? '<button type="button" data-dialog-close>取消</button><button type="button" class="message-primary" id="message-image-send" disabled>发送图片</button>'
      : '<button type="button" class="message-primary" data-dialog-close>关闭</button>',
  );
  const preview = dialog.querySelector('.message-image-preview');
  const send = byId('message-image-send');
  preview.addEventListener('error', () => {
    dialog.close();
    showNotice('图片无法显示，请重新选择');
  });
  if (send) {
    const enableSend = () => { send.disabled = false; };
    if (preview.complete && preview.naturalWidth) enableSend();
    else preview.addEventListener('load', enableSend, { once: true });
    send.addEventListener('click', () => {
      appendMessage('[图片]', attachment);
      dialog.close();
    });
  }
}

log.addEventListener('click', event => {
  const item = event.target.closest('[data-chat-message]');
  if (!item) return;
  const { attachment } = messages[Number(item.dataset.chatMessage)];
  setChatPanel(false);
  if (attachment.kind === 'image') {
    showImage(attachment, false);
  } else if (attachment.kind === 'teacher') {
    openDialog(
      '老师详情',
      `${recordMarkup('teacher', attachment.record)}<p>${escape(attachment.record.description)}</p>`,
      '<button type="button" class="message-primary" data-dialog-close>返回聊天</button>',
    );
  } else {
    showNotice('已跳转至详情');
  }
});

function openWechat() {
  setChatPanel(false);
  openDialog(
    '添加芦顾问微信',
    `<p class="message-wechat-copy">长按识别二维码，添加顾问微信</p>
    <div class="message-wechat-profile">${avatar('lu-teacher.png', 'chat-avatar')}<strong>芦顾问 <small>@优坐标</small></strong></div>
    <button class="message-qr-button" type="button" aria-label="长按识别芦顾问二维码"><img src="./assets/messages/adviser-wechat-demo.png" alt="芦顾问微信演示二维码" draggable="false" /></button>
    <p class="message-qr-note">演示二维码</p>`,
    '<button type="button" class="message-primary" data-dialog-close>知道了</button>',
  );
  const qr = dialog.querySelector('.message-qr-button');
  let timer;
  let origin;
  function cancelPress() { clearTimeout(timer); }
  function showQrMenu() {
    if (!dialog.open || !qr.isConnected) return;
    cancelPress();
    openDialog('二维码操作',
      '<div class="message-qr-actions"><button type="button" id="message-scan-qr">识别图中二维码</button></div>',
      '<button type="button" id="message-cancel-scan">取消</button>');
    byId('message-scan-qr').addEventListener('click', () => {
      openWechat();
      dialog.querySelector('.message-qr-note').textContent = '当前为演示二维码，需配置顾问企业微信二维码后添加好友';
    });
    byId('message-cancel-scan').addEventListener('click', openWechat);
  }
  qr.addEventListener('pointerdown', event => {
    if (event.button !== 0) return;
    cancelPress();
    origin = [event.clientX, event.clientY];
    timer = setTimeout(showQrMenu, 550);
  });
  qr.addEventListener('pointermove', event => {
    if (origin && Math.hypot(event.clientX - origin[0], event.clientY - origin[1]) > 10) cancelPress();
  });
  for (const name of ['pointerup', 'pointercancel', 'pointerleave']) qr.addEventListener(name, cancelPress);
  qr.addEventListener('contextmenu', event => { event.preventDefault(); showQrMenu(); });
  qr.addEventListener('click', event => { if (event.detail === 0) showQrMenu(); });
}
byId('chat-add-wechat').addEventListener('click', openWechat);

function loadAccountMessages(accountId) {
  if (activeAccount) accountMessages.get(activeAccount).draft = draft.value;
  if (!accountMessages.has(accountId)) {
    accountMessages.set(accountId, { notices: structuredClone(initialNotifications), messages: [], draft: '' });
  }
  activeAccount = accountId;
  const data = accountMessages.get(accountId);
  notices = data.notices;
  messages = data.messages;
  closeChatTools();
  category = null;
  showPage('overview', false);
  updateDraft(data.draft);
  renderConversation();
  renderHistory();
  renderCategories();
}

screen.addEventListener('profile-account-change', event => loadAccountMessages(event.detail));
loadAccountMessages(screen.dataset.profileAccount);
