const rosterLinks = [...document.querySelectorAll('.roster-nav a')];
if (rosterLinks.length) {
  const syncRoster = () => {
    const target = window.location.hash;
    const active = rosterLinks.find(link => link.hash === target) ??
      rosterLinks.find(link => document.getElementById(target.slice(1))?.closest('.roster-grid')?.id === link.hash.slice(1)) ??
      rosterLinks[0];
    rosterLinks.forEach(link => {
      link.classList.toggle('active', link === active);
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  window.addEventListener('hashchange', syncRoster);
  syncRoster();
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
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Manila', year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(new Date());
  const date = Object.fromEntries(parts.map(({ type, value }) => [type, Number(value)]));
  const today = Date.UTC(date.year, date.month - 1, date.day);
  const start = Date.UTC(year, month - 1, startDay);
  let months = Math.max(0, (date.year - year) * 12 + date.month - month - Number(date.day < startDay));
  if (today < start) months = 0;
  const days = Math.max(0, Math.floor((today - Date.UTC(year, month - 1 + months, startDay)) / day));
  for (const [unit, value] of Object.entries({ years: Math.floor(months / 12), months: months % 12, days })) {
    elapsed.querySelector(`[data-unit="${unit}"]`).textContent = String(value).padStart(2, '0');
  }
  elapsed.hidden = false;
}
