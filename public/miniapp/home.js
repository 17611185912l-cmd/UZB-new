// Local prototype state only; no external follow request is made.
(() => {
  const storageKey = 'uzb-home-follow-demo-v1';
  const button = document.getElementById('home-follow-button');
  const banner = document.getElementById('home-follow-banner');
  const reset = document.getElementById('reset-home-follow');
  const status = document.getElementById('home-follow-status');
  let followed = false;
  let toastTimer;

  try { followed = localStorage.getItem(storageKey) === 'followed'; } catch { /* Works without storage. */ }

  function render() {
    banner.hidden = followed;
    button.textContent = followed ? '已关注' : '立即关注';
    button.disabled = followed;
  }

  function update(next, message) {
    followed = next;
    try {
      if (followed) localStorage.setItem(storageKey, 'followed');
      else localStorage.removeItem(storageKey);
    } catch { /* The current page still reflects the simulated state. */ }
    render();
    clearTimeout(toastTimer);
    status.textContent = message;
    status.hidden = false;
    toastTimer = setTimeout(() => { status.hidden = true; }, 2000);
  }

  button.addEventListener('click', () => update(true, '关注成功'));
  reset.addEventListener('click', () => update(false, '已重置关注状态'));
  render();
})();

(() => {
  const screen = document.querySelector('.home-page--updated');
  const tabButtons = screen.querySelectorAll('[data-home-tab]');
  const tabArtwork = screen.querySelectorAll('[data-tab-artwork]');
  const viewTitle = screen.querySelector('.home-tab-title');
  const homeTitle = document.title;
  const profileView = document.getElementById('profile-view');
  const profileBack = document.getElementById('profile-back');
  const profileEntrySelector = '.profile-summary-entry, .profile-menu-controls button, .profile-agreement-links button, .profile-earnings-link, .profile-maker-member-link';
  let profileEntry = null;

  function parentProfileEntry(entry) {
    const parentPage = entry.closest('.home-scroll');
    return Array.from(screen.querySelectorAll(profileEntrySelector))
      .find(button => button.getAttribute('aria-controls') === parentPage.id);
  }

  function profilePageTitle(entry) {
    return entry ? entry.dataset.profileTitle ?? entry.textContent.trim() : '个人中心';
  }

  function showProfilePage(entry, resetScroll = false) {
    if (profileEntry) {
      document.getElementById(profileEntry.getAttribute('aria-controls')).hidden = true;
    }
    profileEntry = entry;
    profileView.hidden = Boolean(entry);
    profileBack.hidden = !entry;
    screen.toggleAttribute('data-profile-page', Boolean(entry));
    viewTitle.textContent = profilePageTitle(entry);
    document.title = `${viewTitle.textContent} · 优坐标`;
    if (entry) {
      const page = document.getElementById(entry.getAttribute('aria-controls'));
      const parentTitle = profilePageTitle(parentProfileEntry(entry));
      page.hidden = false;
      if (resetScroll) page.scrollTop = 0;
      profileBack.setAttribute('aria-label', `返回${parentTitle}`);
      profileBack.focus({ preventScroll: true });
    }
  }

  screen.addEventListener('click', event => {
    const entry = event.target.closest(profileEntrySelector);
    if (entry) showProfilePage(entry, true);
  });
  profileBack.addEventListener('click', () => {
    const entry = profileEntry;
    if (!entry) return;
    showProfilePage(parentProfileEntry(entry) ?? null);
    entry.focus({ preventScroll: true });
  });

  for (const tabButton of tabButtons) {
    tabButton.addEventListener('click', () => {
      if (profileEntry) showProfilePage(null);
      const view = tabButton.dataset.homeTab;
      const isHome = view === 'home';
      screen.dataset.activeView = view;
      viewTitle.textContent = isHome ? '' : view === 'profile' ? '个人中心' : tabButton.querySelector('.sr-only').textContent;
      viewTitle.hidden = isHome;
      document.title = isHome ? homeTitle : `${viewTitle.textContent} · 优坐标`;

      for (const button of tabButtons) {
        const selected = button === tabButton;
        button.setAttribute('aria-pressed', String(selected));
        document.getElementById(button.getAttribute('aria-controls')).hidden = !selected;
      }
      for (const image of tabArtwork) {
        image.hidden = image.dataset.tabArtwork !== view;
      }
      screen.dispatchEvent(new CustomEvent('home-tab-change', { detail: view }));
    });
  }
})();

(() => {
  const makerCenter = document.getElementById('profile-maker-center');
  const template = document.getElementById('profile-maker-member-template');
  const transferActions = document.getElementById('profile-maker-transfer-actions');

  function initTabs(page) {
    const tabs = Array.from(page.querySelectorAll('[role="tab"]'));

    function selectTab(selectedTab) {
      for (const tab of tabs) {
        const selected = tab === selectedTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected;
      }
      page.scrollTop = 0;
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => selectTab(tab));
      tab.addEventListener('keydown', event => {
        let targetIndex;
        switch (event.key) {
          case 'ArrowLeft':
            targetIndex = (index + tabs.length - 1) % tabs.length;
            break;
          case 'ArrowRight':
            targetIndex = (index + 1) % tabs.length;
            break;
          case 'Home':
            targetIndex = 0;
            break;
          case 'End':
            targetIndex = tabs.length - 1;
            break;
          default:
            return;
        }
        event.preventDefault();
        selectTab(tabs[targetIndex]);
        tabs[targetIndex].focus();
      });
    });
    for (const entry of document.querySelectorAll(`button[aria-controls="${page.id}"]`)) {
      entry.addEventListener('click', () => selectTab(tabs[0]));
    }
  }

  function initIncomeFilters(page) {
    const filters = page.querySelectorAll('[data-income-filter]');
    const records = Array.from(page.querySelectorAll('[data-income-type]'));
    const empty = page.querySelector('.profile-maker-empty[role="status"]');

    function selectFilter(filter) {
      const types = filter.dataset.incomeFilter.split(' ');
      for (const button of filters) {
        button.setAttribute('aria-pressed', String(button === filter));
      }
      for (const record of records) {
        record.hidden = !types.includes('all') && !types.includes(record.dataset.incomeType);
      }
      empty.hidden = records.some(record => !record.hidden);
    }

    for (const filter of filters) {
      filter.addEventListener('click', () => selectFilter(filter));
    }
    return () => selectFilter(filters[0]);
  }

  const income = document.getElementById('profile-maker-income');
  const memberDetail = document.getElementById('profile-maker-member-detail');
  initTabs(makerCenter);
  initTabs(income);
  initIncomeFilters(income);
  const resetMemberIncomeFilter = initIncomeFilters(memberDetail);
  const memberOverview = document.getElementById('profile-member-overview-art');
  const memberIdentity = document.getElementById('profile-member-identity');

  makerCenter.addEventListener('click', event => {
    const entry = event.target.closest('[data-maker-member]');
    if (!entry) return;
    const usesReferenceIdentity = entry.dataset.makerMember === 'zhang';
    memberIdentity.hidden = usesReferenceIdentity;
    const identity = usesReferenceIdentity ? '张*长，合伙人，陕西·西安，13883861243。' : '';
    memberOverview.alt = `${identity}累计分润 112,112.50 元。转移跟进，添加回访。`;
    resetMemberIncomeFilter();
  });

  for (const container of makerCenter.querySelectorAll('[data-maker-list-title]')) {
    container.append(template.content.cloneNode(true));
    const list = container.querySelector('.profile-maker-member-list');
    list.id = `${container.closest('[role="tabpanel"]').id}-list`;
    list.setAttribute('aria-label', container.dataset.makerListTitle);
    const filters = container.querySelectorAll('[data-maker-role]');
    const members = Array.from(list.children);
    const empty = container.querySelector('.profile-maker-empty');
    const isTransferredList = Boolean(container.closest('#profile-maker-transfer'));

    for (const member of members) {
      const artwork = member.querySelector('img');
      if (isTransferredList) {
        artwork.height = 141;
        member.append(transferActions.content.cloneNode(true));
      } else {
        artwork.alt += '操作包括转移跟进、跟进记录和添加回访。';
      }
    }

    for (const filter of filters) {
      filter.setAttribute('aria-controls', list.id);
      filter.addEventListener('click', () => {
        const role = filter.dataset.makerRole;
        for (const button of filters) {
          button.setAttribute('aria-pressed', String(button === filter));
        }
        for (const member of members) {
          member.hidden = role !== 'all' && !member.dataset.makerMemberRoles.split(' ').includes(role);
        }
        empty.hidden = members.some(member => !member.hidden);
      });
    }
  }
})();
