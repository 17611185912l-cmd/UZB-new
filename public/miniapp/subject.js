import { FILTERS, TEACHERS, filterTeachers } from './subject-teachers.mjs?v=three-filters';
import { STORAGE_KEY, deserializeSelection } from './campus-model.mjs?v=20261123-learning-centers';

(() => {
  const backLink = document.querySelector('.subject-back');
  // Use history when entered from home so the selected location and scroll
  // position can return with the browser's page cache.
  try {
    const previous = new URL(document.referrer);
    const home = new URL(backLink.href);
    if (previous.origin === home.origin && [home.pathname, `${home.pathname}index.html`].includes(previous.pathname) && history.length > 1) {
      backLink.addEventListener('click', event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        history.back();
      });
    }
  } catch { /* Directly opened pages use the regular home link. */ }
})();

function readHomeCenter() {
  try { return deserializeSelection(localStorage.getItem(STORAGE_KEY))?.campusId || ''; }
  catch { return ''; }
}

let homeCenter = readHomeCenter();
const selection = { center: homeCenter, grade: '', type: '' };
const bar = document.querySelector('#teacher-filter-bar');
const prototypeSidebar = document.querySelector('.prototype-sidebar');
const panels = [...bar.querySelectorAll('.teacher-filter-panel')];
const list = document.querySelector('#subject-teacher-list');
const triggers = [...bar.querySelectorAll('[data-filter]')];
let openFilter = null;

function createTextElement(tag, className, content) {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = content;
  return element;
}

function createDemoCard(teacher) {
  const card = document.createElement('article');
  card.className = 'demo-teacher-card';
  const avatar = document.createElement('img');
  avatar.className = 'demo-teacher-avatar';
  avatar.src = `./assets/${teacher.portrait}?v=20261123-teacher-portraits`;
  avatar.alt = '';
  avatar.width = 80;
  avatar.height = 80;
  avatar.draggable = false;
  const experience = document.createElement('img');
  experience.className = 'demo-teacher-experience';
  experience.src = `./assets/subject-experience-${teacher.experience}.svg?v=20261124-source-ribbon`;
  experience.alt = `${teacher.experience}年经验`;
  experience.width = 80;
  experience.height = 24;
  experience.draggable = false;
  const info = document.createElement('div');
  info.className = 'demo-teacher-info';
  const heading = document.createElement('div');
  heading.className = 'demo-teacher-heading';
  heading.append(createTextElement('h2', '', teacher.name), createTextElement('span', 'demo-teacher-type', teacher.typeLabel));
  const subjects = document.createElement('div');
  subjects.className = 'demo-teacher-subjects';
  teacher.subjects.forEach(subject => subjects.append(createTextElement('span', '', subject)));
  info.append(heading, createTextElement('p', 'demo-teacher-school', teacher.school), subjects,
    createTextElement('p', 'demo-teacher-description', teacher.summary));
  card.append(avatar, experience, info);
  return card;
}

// Source artwork and new fictional cards share the same filter data.
const cards = new Map(TEACHERS.map(teacher => {
  const item = document.createElement('li');
  item.dataset.teacherId = teacher.id;
  if (teacher.image) {
    const image = document.createElement('img');
    image.className = 'home-artwork';
    image.src = `./assets/${teacher.image}?v=20261124-math-tags`;
    image.width = 375;
    image.height = 144;
    image.alt = teacher.description;
    image.draggable = false;
    item.append(image);
  } else {
    item.append(createDemoCard(teacher));
  }
  list.append(item);
  return [teacher.id, item];
}));

function refreshResults() {
  const matched = filterTeachers(selection);
  const visible = new Set(matched.map(teacher => teacher.id));
  cards.forEach((item, id) => { item.hidden = !visible.has(id); });
  list.hidden = !matched.length;
  document.querySelector('#teacher-empty').hidden = !!matched.length;
  document.querySelector('#teacher-results-announcement').textContent = `找到 ${matched.length} 位教员`;
  triggers.forEach(trigger => {
    const filter = FILTERS.find(filter => filter.key === trigger.dataset.filter);
    const option = filter.options.find(option => option.value === selection[filter.key]);
    trigger.querySelector('span').textContent = option?.shortLabel || option?.label || filter.label;
    trigger.setAttribute('aria-label', `${filter.label}：${option?.label || '全部'}`);
    trigger.classList.toggle('is-selected', !!option);
  });
}

function closeFilter(restoreFocus = false) {
  const trigger = triggers.find(trigger => trigger.dataset.filter === openFilter);
  openFilter = null;
  panels.forEach(panel => { panel.hidden = true; });
  triggers.forEach(button => button.setAttribute('aria-expanded', 'false'));
  if (restoreFocus) trigger?.focus({ preventScroll: true });
}

function showFilter(key) {
  if (openFilter === key) { closeFilter(); return; }
  const filter = FILTERS.find(filter => filter.key === key);
  closeFilter();
  openFilter = key;
  const panel = document.querySelector(`#teacher-options-${key}`);
  panel.replaceChildren();
  [{ value: '', label: filter.all }, ...filter.options].forEach(option => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'teacher-filter-option';
    button.textContent = option.label;
    button.dataset.value = option.value;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(selection[key] === option.value));
    button.tabIndex = selection[key] === option.value ? 0 : -1;
    button.addEventListener('click', () => {
      selection[key] = option.value;
      refreshResults();
      closeFilter(true);
    });
    panel.append(button);
  });
  panel.hidden = false;
  triggers.forEach(trigger => trigger.setAttribute('aria-expanded', String(trigger.dataset.filter === key)));
  focusOption(panel.querySelector('[aria-selected="true"]'), panel);
}

function focusOption(button, panel) {
  panel.querySelectorAll('[role="option"]').forEach(option => { option.tabIndex = option === button ? 0 : -1; });
  button.focus({ preventScroll: true });
  const top = button.offsetTop;
  const bottom = top + button.offsetHeight;
  if (top < panel.scrollTop) panel.scrollTop = top;
  if (bottom > panel.scrollTop + panel.clientHeight) panel.scrollTop = bottom - panel.clientHeight;
}

triggers.forEach(trigger => {
  trigger.addEventListener('click', () => showFilter(trigger.dataset.filter));
  trigger.addEventListener('keydown', event => {
    if (['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      if (openFilter !== trigger.dataset.filter) showFilter(trigger.dataset.filter);
      else {
        const panel = document.querySelector(`#teacher-options-${openFilter}`);
        focusOption(panel.querySelector('[aria-selected="true"]'), panel);
      }
    }
  });
});
document.querySelectorAll('[data-reset-filters]').forEach(button => button.addEventListener('click', () => {
  Object.keys(selection).forEach(key => { selection[key] = ''; });
  closeFilter();
  refreshResults();
  triggers[0].focus({ preventScroll: true });
}));
function dismissOnOutside(event) {
  if (!bar.contains(event.target) && !prototypeSidebar?.contains(event.target)) closeFilter();
}
document.addEventListener('click', dismissOnOutside);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && openFilter) {
    event.preventDefault();
    closeFilter(true);
  }
});
document.addEventListener('focusin', dismissOnOutside);
panels.forEach(panel => panel.addEventListener('keydown', event => {
  const buttons = [...panel.querySelectorAll('button')];
  const index = buttons.indexOf(document.activeElement);
  let next;
  if (['ArrowRight', 'ArrowDown'].includes(event.key)) next = (index + 1) % buttons.length;
  if (['ArrowLeft', 'ArrowUp'].includes(event.key)) next = (index - 1 + buttons.length) % buttons.length;
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = buttons.length - 1;
  if (next !== undefined) { event.preventDefault(); focusOption(buttons[next], panel); }
}));
refreshResults();

// A history-restored page must also follow a center newly confirmed on home.
// Local filtering never writes back to the home selection.
window.addEventListener('pageshow', () => {
  const currentHomeCenter = readHomeCenter();
  if (currentHomeCenter === homeCenter) return;
  homeCenter = currentHomeCenter;
  selection.center = currentHomeCenter;
  closeFilter();
  refreshResults();
});
