(() => {
  const workspace = document.querySelector('.prototype-workspace');
  const screen = workspace.querySelector('main.home-page');
  const element = id => document.getElementById(id);
  const isShown = id => !element(id).hidden;
  const title = () => element('home-tab-title').textContent;

  workspace.insertAdjacentHTML('beforeend', `
    <dialog class="prototype-guide-dialog" id="prototype-guide-dialog" aria-labelledby="prototype-guide-title">
      <header class="prototype-guide-toolbar">
        <h2 id="prototype-guide-title">页面说明</h2>
        <a href="./优坐标小程序开发与测试说明.md" download>下载完整 Markdown</a>
        <form method="dialog"><button type="submit" autofocus>关闭</button></form>
      </header>
      <iframe title="当前页面说明"></iframe>
    </dialog>
  `);

  const trigger = element('prototype-guide-trigger');
  const dialog = element('prototype-guide-dialog');
  const heading = element('prototype-guide-title');
  const frame = dialog.querySelector('iframe');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', dialog.id);

  function currentGuide() {
    if (screen.dataset.guidePage === 'math') return ['math', '数学'];
    switch (screen.dataset.activeView) {
      case 'home':
        if (isShown('campus-panel') || isShown('city-change-dialog')) return ['campus', '定位与学习中心'];
        return ['home', '首页'];
      case 'lessons':
        return screen.hasAttribute('data-lesson-records') ? null : ['lessons', title()];
      case 'messages': {
        const page = screen.dataset.messagePage;
        if (page === 'chat') return ['im', '私信'];
        if (page === 'notifications') return [element('notification-view').dataset.notificationCategory, title()];
        return ['messages', '消息'];
      }
      case 'profile':
        if (isShown('profile-view')) return ['profile', '个人中心'];
        if (isShown('profile-settings')) return ['settings', '设置'];
        if (isShown('profile-maker-center')) {
          return isShown('profile-maker-transfer')
            ? ['maker-transfer', '创客中心 · 转跟进成员']
            : ['maker-team', '创客中心 · 团队成员'];
        }
        if (isShown('profile-maker-income')) {
          return isShown('profile-income-withdrawals')
            ? ['withdrawals', `${title()} · 提现记录`]
            : ['commission', `${title()} · 分润明细`];
        }
        return null;
      default:
        return null;
    }
  }

  function showGuide([page, name]) {
    heading.textContent = `${name} · 页面说明`;
    const source = `${guideUrl(page)}&embedded=1`;
    if (frame.getAttribute('src') !== source) {
      frame.hidden = true;
      frame.src = source;
    }
  }

  function guideUrl(page) {
    return `./prototype-guide.html?page=${encodeURIComponent(page)}&v=visible-page-guide`;
  }

  function updateEntry() {
    const guide = currentGuide();
    trigger.hidden = !guide;
    if (guide) trigger.setAttribute('href', guideUrl(guide[0]));
    if (!dialog.open) return;
    if (guide) showGuide(guide);
    else dialog.close();
  }

  frame.addEventListener('load', () => { frame.hidden = false; });
  trigger.addEventListener('click', event => {
    const guide = currentGuide();
    if (!guide) return;
    event.preventDefault();
    showGuide(guide);
    dialog.showModal();
  });

  updateEntry();
  new MutationObserver(updateEntry).observe(screen, {
    attributes: true, subtree: true,
    attributeFilter: ['data-active-view', 'data-lesson-records', 'data-message-page', 'data-notification-category', 'hidden'],
  });
})();
