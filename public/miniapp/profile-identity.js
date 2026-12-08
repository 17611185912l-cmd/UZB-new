// Local account state for the prototype's teacher enrollment and role-aware views.
(() => {
  const storageKey = 'uzb-profile-identity-demo-v1';
  const sessionKey = 'uzb-profile-phone-session-v1';
  const states = new Set(['registered', 'pending', 'approved-parent', 'approved-teacher']);
  const accounts = new Map([
    ['primary', { phone: '153****9939', name: '陈尔冬', nickname: '用户559966', initialState: 'registered' }],
    ['secondary', { phone: '186****2048', name: '林老师', nickname: '林老师', initialState: 'approved-teacher' }],
    ['new', { phone: '139****0715', name: '用户0715', nickname: '用户0715', initialState: 'registered' }],
  ]);
  const accountName = document.getElementById('profile-account-name');
  const nickname = document.getElementById('profile-settings-nickname');
  const phoneNumber = document.getElementById('profile-phone-number');
  const phoneLogin = document.getElementById('profile-phone-login');
  const phoneDialog = document.getElementById('profile-phone-dialog');
  const phoneForm = document.getElementById('profile-phone-form');
  const phoneTitle = document.getElementById('profile-phone-title');
  const phonePurpose = document.getElementById('profile-phone-purpose');
  const phoneOptions = document.getElementById('profile-phone-options');
  const phoneRegister = document.getElementById('profile-phone-register');
  const phoneError = document.getElementById('profile-phone-error');
  const phoneSubmit = document.getElementById('profile-phone-submit');
  const phoneStatus = document.getElementById('profile-phone-status');
  const failNextLogin = document.getElementById('profile-phone-fail');
  const switchRole = document.getElementById('lesson-role-switch');
  const roleHelp = document.getElementById('lesson-role-help');
  const onboardingStatus = document.getElementById('profile-onboarding-status');
  const onboardingDetail = document.getElementById('profile-onboarding-detail');
  const apply = document.getElementById('profile-apply-teacher');
  const approve = document.getElementById('profile-approve-teacher');
  const reset = document.getElementById('profile-reset-identity');
  const screen = document.querySelector('.home-page--updated');
  const viewTitle = document.getElementById('home-tab-title');
  const lessons = document.getElementById('lessons-view');
  const studyCenter = document.getElementById('study-center');
  const teachingCenter = document.getElementById('teaching-center');
  const records = document.getElementById('lesson-records');
  const recordsEntries = lessons.querySelectorAll('.lesson-records-entry');
  const recordsBack = document.getElementById('lesson-records-back');
  const recordsScroll = document.getElementById('lesson-records-scroll');
  const feedback = document.getElementById('lesson-feedback');
  const completedDetail = document.getElementById('lesson-completed-detail');
  const reviewDetail = document.getElementById('lesson-review-detail');
  const reviewOpen = document.getElementById('lesson-review-open');
  const reviewDialog = document.getElementById('lesson-review-dialog');
  const reviewForm = reviewDialog.querySelector('form');
  const reviewComment = document.getElementById('lesson-review-comment');
  const reviewBadge = document.getElementById('lesson-review-badge');
  const reviewResult = document.getElementById('lesson-review-result');
  const feedbackSubmit = document.getElementById('lesson-feedback-submit');
  const feedbackStatus = document.getElementById('lesson-feedback-status');
  const feedbackFields = feedback.querySelectorAll('textarea');
  const feedbackByAccount = new Map(Array.from(accounts.keys(), id => [id, new Map()]));
  const reviewedByAccount = new Map(Array.from(accounts.keys(), id => [id, new Set()]));
  let session = { accountId: 'primary', newAccountRegistered: false };
  let registering = false;
  let phoneStatusTimer;
  let resetLessonsScroll = false;
  let centerScroll = 0;
  let activeRecordsEntry = null;
  let activeDetailEntry = null;
  let savedRecordsScroll = 0;

  function readSession() {
    try {
      const saved = JSON.parse(localStorage.getItem(sessionKey));
      if (accounts.has(saved?.accountId) && (saved.accountId !== 'new' || saved.newAccountRegistered === true)) {
        return { accountId: saved.accountId, newAccountRegistered: saved.newAccountRegistered === true };
      }
    } catch { /* A missing or invalid local session falls back to the original account. */ }
    return { accountId: 'primary', newAccountRegistered: false };
  }

  function identityKey(accountId) {
    return accountId === 'primary' ? storageKey : `${storageKey}:${accountId}`;
  }

  const identityStates = new Map();
  function readIdentity(accountId) {
    try {
      const saved = localStorage.getItem(identityKey(accountId));
      if (states.has(saved)) return saved;
    } catch { /* The demo can run in memory. */ }
    return accounts.get(accountId).initialState;
  }

  session = readSession();
  let state = readIdentity(session.accountId);
  identityStates.set(session.accountId, state);

  function renderLessonsView() {
    if (screen.dataset.activeView !== 'lessons') return;
    const isTeacher = !teachingCenter.hidden;
    const centerTitle = isTeacher ? '授课中心' : '学习中心';
    const recordsTitle = isTeacher ? '授课记录' : '上课记录';
    viewTitle.textContent = centerTitle;
    if (activeRecordsEntry) {
      viewTitle.textContent = activeDetailEntry ? '课程详情' : recordsTitle;
      recordsBack.setAttribute('aria-label', `返回${activeDetailEntry ? recordsTitle : centerTitle}`);
    }
    document.title = `${viewTitle.textContent} · 优坐标`;
    if (resetLessonsScroll) {
      lessons.scrollTop = 0;
      resetLessonsScroll = false;
    }
  }

  function showLessonRecords(entry) {
    activeRecordsEntry = entry;
    activeDetailEntry = null;
    const open = Boolean(entry);
    records.hidden = !open;
    recordsBack.hidden = !open;
    feedback.hidden = true;
    completedDetail.hidden = true;
    reviewDetail.hidden = true;
    if (reviewDialog.open) reviewDialog.close();
    screen.toggleAttribute('data-lesson-records', open);
    screen.removeAttribute('data-lesson-detail');
    if (open) {
      records.dataset.recordRole = entry.dataset.recordRole;
      records.dispatchEvent(new Event('lesson-records-open'));
    }
    renderLessonsView();
  }

  function renderReviewState() {
    const reviewed = reviewedByAccount.get(session.accountId).has(activeDetailEntry);
    reviewBadge.textContent = reviewed ? '已评价' : '待评价';
    reviewOpen.hidden = reviewed;
    reviewResult.hidden = !reviewed;
  }

  function showLessonDetail(entry) {
    activeDetailEntry = entry;
    const panel = entry ? document.getElementById(entry.getAttribute('aria-controls')) : null;
    records.hidden = Boolean(panel);
    feedback.hidden = panel !== feedback;
    completedDetail.hidden = panel !== completedDetail;
    reviewDetail.hidden = panel !== reviewDetail;
    screen.toggleAttribute('data-lesson-detail', Boolean(panel));
    renderLessonsView();
    if (panel === feedback) {
      const submission = feedbackByAccount.get(session.accountId).get(entry);
      for (const field of feedbackFields) field.value = submission?.[field.name] ?? '';
      feedbackSubmit.textContent = submission ? '反馈已提交' : '提交反馈';
      feedbackStatus.textContent = '';
    }
    if (panel === reviewDetail) renderReviewState();
    if (panel) {
      const scroll = panel.querySelector('.home-scroll') ?? panel;
      scroll.scrollTop = 0;
      recordsBack.focus({ preventScroll: true });
    } else {
      recordsScroll.scrollTop = savedRecordsScroll;
    }
  }

  function render() {
    const account = accounts.get(session.accountId);
    accountName.textContent = account.name;
    nickname.textContent = account.nickname;
    phoneNumber.textContent = account.phone;
    screen.dataset.profileAccount = session.accountId;
    const approved = state === 'approved-parent' || state === 'approved-teacher';
    const isTeacher = state === 'approved-teacher';
    const pending = state === 'pending';
    const canApply = state === 'registered';

    roleHelp.hidden = !approved;
    switchRole.setAttribute('aria-description', isTeacher ? '切换为家长' : '切换为老师');

    const changedRole = studyCenter.hidden !== isTeacher;
    if (changedRole) resetLessonsScroll = true;
    studyCenter.hidden = isTeacher;
    teachingCenter.hidden = !isTeacher;
    if (changedRole && activeRecordsEntry) showLessonRecords(null);
    else renderLessonsView();

    if (approved) {
      onboardingStatus.textContent = '已入驻为老师';
      onboardingDetail.textContent = '在「上课」页可切换家长和老师身份。';
    } else if (pending) {
      onboardingStatus.textContent = '入驻申请审核中';
      onboardingDetail.textContent = '审核通过后即可切换为老师。';
    } else {
      onboardingStatus.textContent = '申请成为老师';
      onboardingDetail.textContent = '入驻审核通过后，可以在「上课」页切换为老师。';
    }

    apply.hidden = !canApply;
    approve.disabled = !pending;
    reset.disabled = canApply;
  }

  function update(next) {
    state = next;
    identityStates.set(session.accountId, state);
    try { localStorage.setItem(identityKey(session.accountId), state); } catch { /* The current page still works. */ }
    render();
  }

  function switchAccount(nextSession) {
    const previousId = session.accountId;
    session = nextSession;
    if (previousId === session.accountId) return;
    state = identityStates.get(session.accountId) ?? readIdentity(session.accountId);
    resetLessonsScroll = true;
    showLessonRecords(null);
    render();
    screen.dispatchEvent(new CustomEvent('profile-account-change', { detail: session.accountId }));
  }

  for (const [accountId, account] of accounts) {
    const label = document.createElement('label');
    label.className = 'profile-phone-option';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'account';
    input.value = accountId;
    const number = document.createElement('span');
    number.textContent = account.phone;
    label.append(input, number, document.createElement('small'));
    phoneOptions.append(label);
  }

  // A modal dialog enters the browser's top layer, so align it to the simulated phone.
  function positionPhoneSheet() {
    const { top, left, width, height } = screen.getBoundingClientRect();
    phoneDialog.style.setProperty('--phone-top', `${top}px`);
    phoneDialog.style.setProperty('--phone-left', `${left}px`);
    phoneDialog.style.setProperty('--phone-width', `${width}px`);
    phoneDialog.style.setProperty('--phone-height', `${height}px`);
  }

  function refreshPhoneSheet() {
    if (phoneDialog.open) positionPhoneSheet();
  }

  window.addEventListener('resize', refreshPhoneSheet);
  window.addEventListener('scroll', refreshPhoneSheet, { passive: true });

  phoneLogin.addEventListener('click', () => {
    phoneForm.reset();
    registering = false;
    phoneTitle.textContent = '选择手机号';
    phonePurpose.hidden = false;
    phoneOptions.hidden = false;
    phoneRegister.hidden = true;
    phoneError.hidden = true;
    phoneSubmit.textContent = '允许';
    phoneSubmit.disabled = true;
    for (const label of phoneOptions.querySelectorAll('label')) {
      const accountId = label.querySelector('input').value;
      label.querySelector('small').textContent = accountId === session.accountId ? '当前账号' : '';
    }
    positionPhoneSheet();
    phoneDialog.showModal();
  });

  phoneOptions.addEventListener('change', () => {
    phoneSubmit.disabled = false;
    phoneError.hidden = true;
  });
  document.getElementById('profile-phone-cancel').addEventListener('click', () => phoneDialog.close());
  phoneDialog.addEventListener('click', event => {
    if (event.target === phoneDialog) phoneDialog.close();
  });
  phoneForm.addEventListener('submit', event => {
    event.preventDefault();
    const accountId = new FormData(phoneForm).get('account');
    if (!accounts.has(accountId)) return;
    if (accountId === session.accountId) {
      phoneDialog.close();
      return;
    }

    if (accountId === 'new' && !session.newAccountRegistered && !registering) {
      registering = true;
      phoneTitle.textContent = '首次登录';
      phonePurpose.hidden = true;
      phoneOptions.hidden = true;
      phoneRegister.textContent = `${accounts.get(accountId).phone} 尚未注册。确认后创建账号并登录。`;
      phoneRegister.hidden = false;
      phoneSubmit.textContent = '注册并登录';
      phoneSubmit.focus();
      return;
    }

    if (failNextLogin.checked) {
      failNextLogin.checked = false;
      phoneError.textContent = '登录失败，请重试。';
      phoneError.hidden = false;
      return;
    }

    const nextSession = { accountId, newAccountRegistered: session.newAccountRegistered || accountId === 'new' };
    try { localStorage.setItem(sessionKey, JSON.stringify(nextSession)); } catch { /* The demo can run in memory. */ }
    switchAccount(nextSession);
    phoneDialog.close();
    clearTimeout(phoneStatusTimer);
    phoneStatus.textContent = '登录成功';
    phoneStatus.hidden = false;
    phoneStatusTimer = setTimeout(() => { phoneStatus.hidden = true; }, 2200);
  });

  apply.addEventListener('click', () => {
    if (state !== 'registered') return;
    update('pending');
    onboardingStatus.focus();
  });
  approve.addEventListener('click', () => {
    if (state === 'pending') update('approved-parent');
  });
  switchRole.addEventListener('click', () => {
    if (state !== 'approved-parent' && state !== 'approved-teacher') return;
    update(state === 'approved-parent' ? 'approved-teacher' : 'approved-parent');
  });
  reset.addEventListener('click', () => update('registered'));
  window.addEventListener('storage', event => {
    if (event.key === null) identityStates.clear();
    if (event.key === sessionKey || event.key === null) {
      if (phoneDialog.open) phoneDialog.close();
      switchAccount(readSession());
    }
    if (event.key === null || event.key?.startsWith(storageKey)) {
      for (const accountId of accounts.keys()) {
        if (event.key === identityKey(accountId)) identityStates.delete(accountId);
      }
      state = identityStates.get(session.accountId) ?? readIdentity(session.accountId);
      render();
    }
  });
  for (const entry of recordsEntries) {
    entry.addEventListener('click', () => {
      if (entry.closest('[hidden]') || activeRecordsEntry || screen.dataset.activeView !== 'lessons') return;
      centerScroll = lessons.scrollTop;
      showLessonRecords(entry);
      recordsBack.focus({ preventScroll: true });
    });
  }
  for (const entry of records.querySelectorAll('.lesson-detail-entry')) {
    entry.addEventListener('click', () => {
      if (!activeRecordsEntry || entry.closest('[hidden]')) return;
      savedRecordsScroll = recordsScroll.scrollTop;
      showLessonDetail(entry);
    });
  }
  feedback.addEventListener('submit', event => {
    event.preventDefault();
    if (feedback.hidden) return;
    feedbackByAccount.get(session.accountId).set(activeDetailEntry, Object.fromEntries(new FormData(feedback)));
    feedbackSubmit.textContent = '反馈已提交';
    feedbackStatus.textContent = '反馈已提交';
  });
  feedback.addEventListener('input', () => {
    feedbackSubmit.textContent = '提交反馈';
    feedbackStatus.textContent = '';
  });
  reviewOpen.addEventListener('click', () => {
    reviewForm.reset();
    reviewComment.setCustomValidity('');
    reviewDialog.showModal();
  });
  reviewComment.addEventListener('input', () => reviewComment.setCustomValidity(''));
  reviewForm.addEventListener('submit', event => {
    if (event.submitter?.value !== 'submit') return;
    event.preventDefault();
    if (!reviewComment.value.trim()) {
      reviewComment.setCustomValidity('请填写评价内容');
      reviewComment.reportValidity();
      return;
    }
    reviewedByAccount.get(session.accountId).add(activeDetailEntry);
    reviewDialog.close();
    renderReviewState();
    recordsBack.focus({ preventScroll: true });
  });
  recordsBack.addEventListener('click', () => {
    if (activeDetailEntry) {
      const entry = activeDetailEntry;
      showLessonDetail(null);
      entry.focus({ preventScroll: true });
      return;
    }
    if (!activeRecordsEntry) return;
    const entry = activeRecordsEntry;
    showLessonRecords(null);
    lessons.scrollTop = centerScroll;
    entry.focus({ preventScroll: true });
  });
  screen.addEventListener('home-tab-change', event => {
    if (event.detail !== 'lessons' && activeRecordsEntry) showLessonRecords(null);
    else renderLessonsView();
  });
  render();
})();
