const accountTrigger = document.querySelector('[data-account-open]');
const profileLink = document.querySelector('[data-profile-link]');
const headerLogout = document.querySelector('[data-header-logout]');
const loginDialog = document.getElementById('login-modal');
const memberDialog = document.getElementById('member-access-modal');
const profileDialog = document.getElementById('profile-dialog');

function requestAccount(url, options) {
  return fetch(url, { ...options, headers: { Accept: 'application/json' } });
}

function submitAccount(form, signal) {
  const fields = new FormData(form);
  const body = form.enctype === 'multipart/form-data' ? fields : new URLSearchParams(fields);
  return requestAccount(form.action, { method: 'POST', body, signal });
}

function opensInCurrentTab(event) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

function updateAccountRole(form) {
  if (!form) return;
  const isAdmin = form.elements.namedItem('role').value === 'Admin';
  form.querySelector('[data-member-fields]').disabled = isAdmin;
}

updateAccountRole(document.querySelector('[data-create-account]'));

function setProfileDialogHint() {
  if (typeof profileDialog?.showModal !== 'function') return;
  if (profileLink.pathname === '/profile') {
    profileLink.setAttribute('aria-haspopup', 'dialog');
    profileLink.setAttribute('aria-controls', profileDialog.id);
  } else {
    profileLink.removeAttribute('aria-haspopup');
    profileLink.removeAttribute('aria-controls');
  }
}

if (accountTrigger && typeof loginDialog?.showModal === 'function' && memberDialog) {
  const loginForm = loginDialog.querySelector('form');
  const loginError = loginDialog.querySelector('[data-login-error]');
  const loginSubmit = loginForm.querySelector('[type="submit"]');
  const password = loginForm.elements.namedItem('password');
  const memberStatus = memberDialog.querySelector('[data-member-status]');
  const memberContent = memberDialog.querySelector('[data-member-content]');
  let role = accountTrigger.pathname === '/member-access' ? 'admin' : null;
  let memberLoad;

  function setSessionRole(nextRole) {
    role = nextRole;
    const signedIn = Boolean(role);
    const isAdmin = role === 'admin';
    accountTrigger.hidden = signedIn && !isAdmin;
    accountTrigger.href = isAdmin ? '/member-access' : '/login';
    accountTrigger.textContent = isAdmin ? 'Member Access' : 'Log in';
    accountTrigger.setAttribute('aria-controls', isAdmin ? memberDialog.id : loginDialog.id);
    profileLink.href = signedIn ? '/profile' : profileLink.dataset.joinUrl;
    profileLink.textContent = signedIn ? 'Profile' : 'Join us';
    headerLogout.hidden = !signedIn;
    setProfileDialogHint();
  }

  function showMemberStatus(message, type = '') {
    memberStatus.textContent = message;
    memberStatus.className = type ? 'notice ' + type : 'notice';
  }

  function signInAgain(message) {
    setSessionRole(null);
    memberDialog.close();
    loginDialog.showModal();
    loginError.textContent = message;
  }

  async function openMemberAccess() {
    const load = new AbortController();
    memberLoad?.abort();
    memberLoad = load;
    memberContent.replaceChildren();
    showMemberStatus('Loading Member Access…');
    memberDialog.showModal();
    const fallback = 'Member Access is temporarily unavailable. Please try again.';
    try {
      const response = await requestAccount(accountTrigger.href, { signal: load.signal });
      const result = await response.json();
      if (load.signal.aborted || !memberDialog.open) return;
      if (response.status === 401) {
        signInAgain(result.message);
      } else if (response.status === 403) {
        setSessionRole('member');
        memberDialog.close();
        profileLink.focus();
      } else if (response.ok) {
        memberContent.innerHTML = result.content;
        updateAccountRole(memberContent.querySelector('[data-create-account]'));
        showMemberStatus('');
      } else {
        showMemberStatus(result.message || fallback, 'error');
      }
    } catch {
      if (!load.signal.aborted && memberDialog.open) showMemberStatus(fallback, 'error');
    }
  }

  accountTrigger.setAttribute('aria-haspopup', 'dialog');
  setSessionRole(role);
  accountTrigger.addEventListener('click', event => {
    if (accountTrigger.hidden || !opensInCurrentTab(event)) return;
    event.preventDefault();
    if (role === 'admin') openMemberAccess();
    else loginDialog.showModal();
  });
  for (const dialog of [loginDialog, memberDialog]) {
    dialog.querySelector('[data-account-close]').addEventListener('click', () => dialog.close());
  }
  loginDialog.addEventListener('close', () => {
    password.value = '';
    loginError.textContent = '';
  });
  memberDialog.addEventListener('close', () => {
    if (memberDialog.open) return;
    memberLoad?.abort();
    memberContent.replaceChildren();
  });

  loginForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (loginSubmit.disabled) return;
    const fallback = 'Log in is temporarily unavailable. Please try again.';
    loginSubmit.disabled = true;
    loginSubmit.textContent = 'Logging in…';
    loginError.textContent = '';
    try {
      const response = await submitAccount(loginForm);
      const result = await response.json();
      if (response.ok) {
        setSessionRole(result.role);
        loginForm.reset();
        loginDialog.close();
        if (role !== 'admin') profileLink.focus();
      } else {
        loginError.textContent = result.message || fallback;
        if (response.status === 401 && loginDialog.open) {
          password.value = '';
          password.focus();
        }
      }
    } catch {
      loginError.textContent = fallback;
    } finally {
      loginSubmit.textContent = 'Log in';
      loginSubmit.disabled = false;
    }
  });

  memberContent.addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.target;
    const submit = form.querySelector('[type="submit"]');
    if (submit.disabled) return;
    const loggingOut = form.classList.contains('logout');
    const fallback = 'Could not complete the request. Please try again.';
    submit.disabled = true;
    showMemberStatus('');
    try {
      const response = await submitAccount(form);
      const result = await response.json();
      if (response.ok && loggingOut) {
        setSessionRole(null);
        memberDialog.close();
      } else if (form.isConnected && memberDialog.open) {
        if (response.status === 401) {
          signInAgain(result.message);
        } else {
          if (response.ok) form.reset();
          showMemberStatus(result.message || fallback, response.ok ? 'success' : 'error');
          memberStatus.scrollIntoView({ block: 'nearest' });
        }
      }
    } catch {
      if (form.isConnected && memberDialog.open) showMemberStatus(fallback, 'error');
    } finally {
      submit.disabled = false;
    }
  });
}

if (profileLink && typeof profileDialog?.showModal === 'function') {
  const content = profileDialog.querySelector('[data-profile-content]');
  const loadingPanel = content.innerHTML;
  let activeRequest;

  function profileStatus(message, isError = false) {
    const status = content.querySelector('[data-profile-status]');
    status.textContent = message;
    status.classList.toggle('error', isError);
    if (isError) {
      status.tabIndex = -1;
      status.focus();
    }
  }

  async function loadProfile(url, form) {
    activeRequest?.abort();
    const request = new AbortController();
    activeRequest = request;
    const { signal } = request;
    const submit = form?.querySelector('[type="submit"]');
    if (submit) submit.disabled = true;
    profileStatus(form ? 'Saving profile…' : 'Loading profile…');
    const fallback = form ? 'Could not save your profile. Please try again.' : 'Could not open your profile. Please try again.';
    try {
      const response = form ? await submitAccount(form, signal) : await requestAccount(url, { signal });
      const result = await response.json();
      if (signal.aborted || !profileDialog.open) return;
      if (response.status === 401) {
        window.location.assign('/login');
      } else if (response.ok) {
        content.innerHTML = result.content;
        profileDialog.scrollTop = 0;
        const heading = content.querySelector('h1');
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      } else {
        profileStatus(result.message || fallback, true);
      }
    } catch {
      if (!signal.aborted && profileDialog.open) profileStatus(fallback, true);
    } finally {
      if (submit) submit.disabled = false;
    }
  }

  setProfileDialogHint();
  profileLink.addEventListener('click', event => {
    if (profileLink.pathname !== '/profile' || !opensInCurrentTab(event)) return;
    event.preventDefault();
    profileDialog.showModal();
    loadProfile(profileLink.href);
  });
  content.addEventListener('click', event => {
    const link = event.target.closest('[data-profile-close], [data-profile-view]');
    if (!link || !opensInCurrentTab(event)) return;
    event.preventDefault();
    if (link.hasAttribute('data-profile-close')) profileDialog.close();
    else loadProfile(link.href);
  });
  content.addEventListener('submit', event => {
    event.preventDefault();
    const form = event.target;
    if (!form.querySelector('[type="submit"]').disabled) loadProfile(form.action, form);
  });
  profileDialog.addEventListener('close', () => {
    if (profileDialog.open) return;
    activeRequest?.abort();
    content.innerHTML = loadingPanel;
  });
}

document.addEventListener('change', event => {
  const input = event.target;
  if (input.name === 'role' && input.form?.matches('[data-create-account]')) updateAccountRole(input.form);
  if (!input.matches('[data-picture-limit]')) return;
  const selection = input.closest('label').querySelector('[data-picture-selection]');
  const file = input.files[0];
  const error = file?.size > Number(input.dataset.pictureLimit) ? 'Choose a picture no larger than 1 MB.' : '';
  input.setCustomValidity(error);
  selection.classList.toggle('error', Boolean(error));
  selection.textContent = error || file?.name || '';
});
document.addEventListener('reset', event => {
  if (event.target.matches('[data-create-account]')) queueMicrotask(() => updateAccountRole(event.target));
  const input = event.target.querySelector('[data-picture-limit]');
  if (!input) return;
  input.setCustomValidity('');
  input.closest('label').querySelector('[data-picture-selection]').textContent = '';
});

const societyTabs = [...document.querySelectorAll('.society-tabs a')];
if (societyTabs.length) {
  const highlightCategory = () => {
    const active = societyTabs.find(tab => tab.hash === window.location.hash) ?? societyTabs[0];
    for (const tab of societyTabs) {
      if (tab === active) tab.setAttribute('aria-current', 'location');
      else tab.removeAttribute('aria-current');
    }
  };
  window.addEventListener('hashchange', highlightCategory);
  highlightCategory();
}

const filters = document.querySelector('.story-filters');
if (filters) {
  const lists = [...document.querySelectorAll('[data-story-list]')];
  const categories = [...filters.querySelectorAll('[data-filter]')];
  const sort = filters.querySelector('[data-sort]');
  let category = 'All';
  let oldestFirst = false;
  const apply = () => {
    for (const list of lists) {
      const stories = [...list.children].sort((a, b) => oldestFirst
        ? a.dataset.date.localeCompare(b.dataset.date)
        : b.dataset.date.localeCompare(a.dataset.date));
      for (const story of stories) {
        story.hidden = category !== 'All' && story.dataset.category !== category;
        list.append(story);
      }
    }
  };
  filters.hidden = false;
  for (const button of categories) {
    button.addEventListener('click', () => {
      category = button.dataset.filter;
      categories.forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      apply();
    });
  }
  sort.addEventListener('click', () => {
    oldestFirst = !oldestFirst;
    sort.setAttribute('aria-pressed', String(oldestFirst));
    sort.textContent = oldestFirst ? 'Sort: Oldest first ↑' : 'Sort: Newest first ↓';
    apply();
  });
}

const carousel = document.querySelector('.management-cards');
if (carousel) {
  const cards = [...carousel.children];
  const detail = document.querySelector('.management-detail');
  const name = detail.querySelector('h3');
  const role = detail.querySelector('.mono');
  const quote = detail.querySelector('p');
  const controls = detail.querySelector('.carousel-buttons');
  let current = 0;
  const render = () => {
    cards.forEach((card, index) => { card.hidden = index !== current; });
    name.textContent = cards[current].querySelector('strong').textContent;
    role.hidden = quote.hidden = current !== 0;
  };
  controls.hidden = false;
  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-step]');
    if (!button) return;
    current = (current + Number(button.dataset.step) + cards.length) % cards.length;
    render();
  });
  render();
}

const elapsed = document.querySelector('[data-founded]');
if (elapsed) {
  const day = 86_400_000;
  const [year, month, startDay] = elapsed.dataset.founded.split('-').map(Number);
  const manilaClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila', year: 'numeric', month: 'numeric', day: 'numeric',
    hour: 'numeric', minute: 'numeric', second: 'numeric', hourCycle: 'h23',
  });
  let midnightTimer;

  function updateElapsed() {
    window.clearTimeout(midnightTimer);
    const now = new Date();
    const date = Object.fromEntries(manilaClock.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
    const today = Date.UTC(date.year, date.month - 1, date.day);
    const totalMonths = Math.max(0, (date.year - year) * 12 + date.month - month - Number(date.day < startDay));
    const anniversary = Date.UTC(year, month - 1 + totalMonths, startDay);
    const days = Math.max(0, (today - anniversary) / day);
    for (const [unit, value] of Object.entries({ years: Math.floor(totalMonths / 12), months: totalMonths % 12, days })) {
      elapsed.querySelector(`[data-unit="${unit}"]`).textContent = String(value).padStart(2, '0');
    }
    elapsed.hidden = false;

    const millisecondsToday = ((date.hour * 60 + date.minute) * 60 + date.second) * 1000 + now.getMilliseconds();
    midnightTimer = window.setTimeout(updateElapsed, day - millisecondsToday);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateElapsed();
  });
  updateElapsed();
}
