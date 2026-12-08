import { nav, discord, email, socials, defaultHome, featured, news, newsCategories, management, vision } from './content.js';

export function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const img = (file, alt = '', className = '', eager = false) =>
  `<img class="${className}" src="/photos/${file}.png" alt="${escape(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
const contentImage = (src, alt, className = '', eager = false) =>
  `<img class="${className}" src="${escape(src)}" alt="${escape(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer">`;
const button = (label, url, style = '') =>
  `<a class="button ${style}" href="${escape(url)}">${escape(label)}</a>`;
const label = value => `<span class="mono">${escape(value)}</span>`;
const rule = (left, right = '') => `<div class="rule">${label(left)}${label(right)}</div>`;
const societyGroups = [
  { id: 'casuals', label: 'Casuals', category: 'Casual' },
  { id: 'streamers', label: 'Streamers', category: 'Streamer' },
  { id: 'content-creators', label: 'Content Creator', category: 'Content Creator' },
];

export function loginForm({ email = '', notice = '', autofocus = false } = {}) {
  return `<p>Use the email and password provided by a Royals admin.</p>${notice}
    <form method="post" action="/login">
      <label>Email<input type="email" name="email" autocomplete="username" maxlength="254" value="${escape(email)}" required${autofocus ? ' autofocus' : ''}></label>
      <label>Password<input type="password" name="password" autocomplete="current-password" maxlength="128" required></label>
      <button class="button" type="submit">Log in</button>
    </form>`;
}

function accountModal(id, title, content, focusClose = false) {
  return `<dialog class="account-card account-modal" id="${id}" aria-labelledby="${id}-title" closedby="any">
    <div class="account-modal-heading"><h2 id="${id}-title">${title}</h2>
      <button class="account-close" type="button" aria-label="Close ${title.toLowerCase()}" data-account-close${focusClose ? ' autofocus' : ''}>&times;</button>
    </div>
    ${content}
  </dialog>`;
}

export function profilePanel(role, content) {
  return `<section class="profile-panel">
    <div class="profile-bar">
      <span class="profile-mark">[ ${img('home-Crest')} ] // ROYALS${role ? ` <strong>${escape(role)}</strong>` : ''}</span>
      <a href="/" data-profile-close>[ Close ]</a>
    </div>
    <p class="profile-request-status" data-profile-status role="status"></p>
    ${content}
  </section>`;
}

function navigation(path) {
  return nav.map(([name, url], index) =>
    `<a href="${url}"${url === path ? ' aria-current="page"' : ''}><span aria-hidden="true">0${index + 1}</span> ${name}</a>`).join('');
}

export function layout(title, path, body, { accountPage = false, role } = {}) {
  const signedIn = Boolean(role);
  const isAdmin = role === 'admin';
  const showAccountLink = !signedIn || isAdmin;
  const showAccountDialogs = !accountPage && showAccountLink;
  const accountLink = isAdmin ? '/admin-control' : '/login';
  const accountLabel = isAdmin ? 'Admin Control' : 'Log in';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#080808">
  <meta name="description" content="Meet Royals Society, a community of gamers, streamers and creators.">
  <title>${escape(title)} | Royals Society</title><link rel="icon" href="/photos/home-Crest.png">
  <link rel="stylesheet" href="/styles.css?v=8"><script src="/site.js?v=8" defer></script></head>
  <body id="top"${path === '/society' ? ' class="society-page"' : ''}><a class="skip" href="#main">Skip to content</a><header>
    <div class="system"><div class="wrap"><span>ROYALS COMMUNITY</span><span>SYSTEM ONLINE &nbsp; ● &nbsp; EPISODE_2026 &nbsp; [ EST. 2026 ]</span></div></div>
    <div class="header wrap">
      <a class="logo" href="/" aria-label="Royals Society home">${img('home-Crest', '', '', true)}</a>
      <nav aria-label="Main navigation">${navigation(path)}</nav>
      <div class="header-actions">${showAccountLink ? `<a href="${accountLink}"${path === accountLink ? ' aria-current="page"' : ''}${showAccountDialogs ? ' data-account-open' : ''}>${accountLabel}</a>` : ''}
        <a class="join-link" data-profile-link href="${signedIn ? '/profile' : discord}" data-join-url="${discord}"${path === '/profile' ? ' aria-current="page"' : ''}>${signedIn ? 'Profile' : 'Join us'}</a>
        <form class="header-logout" method="post" action="/login/logout" data-header-logout${signedIn ? '' : ' hidden'}>
          <button type="submit">Log out</button>
        </form>
      </div>
    </div>
  </header><main id="main">${body}</main>${accountPage ? '' : invitation(path)}${footer()}
  ${showAccountDialogs ? accountModal('login-modal', 'Log in',
    loginForm({ notice: '<p class="notice error" role="alert" data-login-error></p>', autofocus: true })) : ''}
  ${showAccountDialogs ? accountModal('admin-control-modal', 'Admin Control',
    '<p class="notice" role="status" tabindex="-1" data-admin-status></p><div data-admin-content></div>', true) : ''}
  <dialog class="profile-dialog" id="profile-dialog" aria-label="Profile" closedby="any">
    <div data-profile-content>${profilePanel('', '')}</div>
  </dialog></body></html>`;
}

function invitation(path) {
  const about = path === '/about';
  return `<section class="invitation"><div class="wrap invitation-inner">
    <div>${label('[ OPEN ACCESS ] / THE ROYALS NETWORK')}<h2>${about ? 'You belong here.' : 'Unity under the crown'}</h2>
      <p>${about ? 'Find your people. Queue together. Be part of what comes next.' : 'Come join us and be part of the next heir of the throne.'}</p></div>
    <div>${button('Join Discord', discord, 'dark')}${label('CONNECTION: ALWAYS OPEN')}</div>
  </div></section>`;
}

function footer() {
  return `<footer class="wrap footer">
    <div class="footer-columns">
      <div>${label('$ MESSAGE --TO ROYALS COMMUNITY')}<h2>Connect with us</h2>
        <a class="contact" href="mailto:${email}">${email}</a></div>
      <div>${label('[ EXPLORE ]')}${nav.map(([name, url]) => `<a href="${url}">${name}</a>`).join('')}</div>
      <div>${label('[ CONNECT ]')}${socials.map(([name, url]) => `<a href="${url}">${name}</a>`).join('')}</div>
      <div>${label('[ GET IN TOUCH ]')}<a href="mailto:izzsweaiyn@gmail.com">izzsweaiyn@gmail.com</a><a href="mailto:${email}">${email}</a></div>
    </div>
    <div class="footer-art">${img('home-Royals1')}</div>
    <div class="footer-end">${label('© 2026 ROYALS COMMUNITY / ROYALS ON TOP')}<a class="mono" href="#top">Back to top ↑</a></div>
  </footer>`;
}

function memberCard([name, photo, group, fullName, role]) {
  return `<article class="member" id="${name.toLowerCase()}"><div class="member-label mono">${img('home-Crest')} // ROYALS ${escape(role ?? ['CASUAL', 'STREAMER', 'CONTENT CREATOR'][group])}</div>
    <div class="member-photo">${img(photo, name)}</div>
    <div class="member-info">${label(fullName ?? 'ROYALS COMMUNITY')}<strong>${escape(name)}</strong></div></article>`;
}

function memberList(members, limit) {
  if (members === null) return '<p>Member list is temporarily unavailable.</p>';
  if (!members.length) return '<p>No member accounts yet.</p>';
  return `<div class="roster-grid">${members.slice(0, limit).map(name =>
    `<article class="member directory-member"><div class="member-label mono">${img('home-Crest')} // ROYALS MEMBER</div><strong>${escape(name)}</strong></article>`
  ).join('')}</div>`;
}

const intro = (path, headline, introText, reference, sideText) =>
  `<section class="wrap intro">
    <div class="intro-meta">${label(`< /Royals/${path} >`)}${label(reference)}</div>
    <h1>${headline}</h1>
    <div class="intro-copy"><p>${introText}</p>${label(sideText)}</div>
  </section>`;

export function homePage(members = [], { hero, persona, news: updates, society, gear, dominance } = defaultHome) {
  return `<section class="home-hero">
    ${contentImage(hero.image, hero.alt, 'hero-photo', true)}
    <div class="hero-inner"><p>${escape(hero.subtitle)}</p><h1>${escape(hero.title)}</h1></div>
    <div class="hero-meta wrap">${label(hero.left)}${label(hero.right)}</div>
  </section>
  <section class="persona" aria-labelledby="persona-title"><div class="wrap section-heading">
    <h2 id="persona-title">${escape(persona.title)}</h2><p>${escape(persona.description)}</p>
    ${memberList(members, 5)}
  </div>${persona.button && persona.link ? `<div class="persona-action">${button(persona.button, persona.link)}</div>` : ''}</section>
  <section class="home-news"><div class="wrap section-space">
    ${rule('[ 01 ] / NEWS')}<div class="heading-row"><h2>${escape(updates.title)}</h2>${updates.button && updates.link
      ? `<a class="mono" href="${escape(updates.link)}">${escape(updates.button)}</a>` : ''}</div>
    <div class="story-grid">${updates.items.filter(item => item.title).map(({ title, image, category, link }) => `<article>
      ${image ? `<a href="${escape(link)}">${contentImage(image, title, 'story-photo')}</a>` : ''}
      ${label(category)}<h3>${escape(title)}</h3><a class="mono story-link" href="${escape(link)}">Read the story</a>
    </article>`).join('')}</div>
  </div></section>
  <section class="home-about">
    <div class="wrap">${rule('[ 02 ] / SOCIETY')}</div>
    <div class="about-banner">
      ${contentImage(society.image, '', 'banner-photo')}<div><p>${escape(society.subtitle)}</p><h2>${escape(society.title)}</h2>
      ${society.button && society.link ? button(society.button, society.link) : ''}</div>
    </div>
  </section>
  <section class="wrap section-space home-merch">
    ${rule('[ 03 ] / GEAR')}<h2>${escape(gear.title)}</h2><p>${escape(gear.description)}</p>
    <div class="story-grid">${gear.items.filter(item => item.title).map(({ reference, title, price, image }) =>
      `<article><div class="merch-photo">${image ? contentImage(image, title) : ''}${label(reference)}</div>
        <div class="heading-row"><h3>${escape(title)}</h3>${label(price)}</div></article>`).join('')}</div>
  </section>
  <section class="wrap section-space dominance">
    <h2>${escape(dominance.title)}</h2>
    <div class="dominance-grid">${contentImage(dominance.image, dominance.alt)}<div>
      ${label(dominance.label)}<h3>${escape(dominance.name)}</h3><p>${escape(dominance.description)}</p>
    </div></div>
  </section>`;
}

function societyMemberCard({ name, photoId }, category = 'Member') {
  return `<article class="member society-member">
    <div class="member-label mono">${img('society-Crest')} // ROYALS ${escape(category)}</div>
    <div class="member-photo${photoId ? '' : ' society-member-placeholder'}">${photoId
      ? `<img src="/society/picture/${encodeURIComponent(photoId)}" alt="" loading="lazy" decoding="async">`
      : img('society-Crest')}</div>
    <div class="member-info"><strong>${escape(name)}</strong></div>
  </article>`;
}

export function societyPage(members = []) {
  const categories = societyGroups.map(group => group.category);
  const otherMembers = members?.filter(member => !categories.includes(member.category)) ?? [];
  const hasMembers = Boolean(members?.length);
  return `<section class="society-hero"><div class="society-width society-hero-inner">
    <div class="intro-meta">${label('< /Royals/People >')}${label('Streamers / Casuals / Content Creators')}</div>
    <h1>Royals Society</h1>
    <div class="intro-copy"><p>Meet the people of Royals</p><a class="mono" href="#members">Scroll to explore ↓</a></div>
  </div></section>
  <div class="society-tabs-band" id="members"><nav class="society-width society-tabs" aria-label="Member categories">
    ${societyGroups.map(({ id, label: groupName }, index) => `<a href="#${id}"${index === 0 ? ' aria-current="location"' : ''}>
      <span aria-hidden="true">0${index + 1} / </span><strong>${groupName}</strong><span aria-hidden="true"> ↓</span>
    </a>`).join('')}
  </nav></div>
  <section class="society-width roster-body" aria-labelledby="members-title">
    <h2 id="members-title" class="mono">[ 02 / Society ] Members</h2>
    ${hasMembers ? '' : `<p>${members === null ? 'Member list is temporarily unavailable.' : 'No member accounts yet.'}</p>`}
    ${societyGroups.map(({ id, category, label: groupName }) => {
      const group = members?.filter(member => member.category === category) ?? [];
      const content = group.length
        ? `<div class="roster-grid">${group.map(member => societyMemberCard(member, category)).join('')}</div>`
        : hasMembers ? '<p class="society-category-empty">No members in this category yet.</p>' : '';
      return `<section class="society-category" id="${id}" aria-label="${groupName}">${content}</section>`;
    }).join('')}
    ${otherMembers.length ? `<section class="society-category" aria-label="Other members">
      <div class="roster-grid">${otherMembers.map(member => societyMemberCard(member)).join('')}</div>
    </section>` : ''}
  </section>`;
}

export function aboutPage() {
  return `${intro('About', 'Where it<br> all started', 'A brief history of the Royals.', 'EST. 2026 / BUILT BY GAMERS', '[ ROYALS ORIGIN ]')}
  <div class="wrap">
    ${img('about-Img38371', 'Royals members posing for a group selfie', 'about-portrait', true)}
    <section class="origins section-space"><h2>How did Royals start?</h2><div class="origin-grid">
      ${img('about-Image7', 'Royals community group photo')}
      <div>
        <p>Royals Community was established by a group of Call of Duty: Mobile streamers who recognized the need for a dedicated community while planning a CODM event. Inspired by their organization, Kings Never Surrender (KNS), they chose the name ROYALS, symbolizing royalty, unity, pride, and a shared identity. More than just a community, Royals aims to bring together streamers, content creators, and individuals from different places to connect, collaborate, support one another, and grow together as one united community.</p>
        <p>Today, Royals Community brings together members from diverse locations and countries, creating a community built on connection, collaboration, and shared interests. Although we initially envisioned ROYALS as an exclusive community, we decided to open our doors to others by giving individuals the opportunity to become part of our growing family. Through this initiative, we aim to welcome new members who share our values and are eager to contribute to the continued growth and development of ROYALS.</p>
      </div>
    </div></section>
    <section class="section-space vision">${rule('[ 03 ] / VISION')}<h2>Vision</h2>
      ${vision.map(([title, description], index) => `<div class="vision-row">${label(`[ 0${index + 1} ]`)}<h3>${title}</h3><p>${description}</p></div>`).join('')}
    </section>
  </div>
  <section class="time-panel"><div class="wrap">
    ${label('[ 04 ] / WHEN ROYALS STARTED')}<h2>Royals was created on <time datetime="2026-01-05">January 5, 2026</time></h2>
    <div class="elapsed" data-founded="2026-01-05" hidden>${['Years', 'Months', 'Days'].map(unit => `<div><strong data-unit="${unit.toLowerCase()}"></strong>${label(unit)}</div>`).join('')}</div>
  </div></section>
  <section class="wrap section-space management">
    ${rule('[ 05 ] / MANAGEMENT')}<div class="heading-row"><h2>Management</h2>${button('Apply as staff', discord)}</div>
    <div class="management-grid">${img('about-EditorialPhotograph', 'Royals management group', 'management-team')}
      <div class="management-cards">${management.map(member => memberCard(member)).join('')}</div>
      <div class="management-detail"><h3>Sweaiyn</h3>${label('Founder / Marc William')}<p>“If you come back welcome back”</p>
        <div class="carousel-buttons" hidden><button type="button" data-step="-1" aria-label="Previous manager">‹</button><button type="button" data-step="1" aria-label="Next manager">›</button></div>
      </div>
    </div>
  </section>
  <section class="wrap section-space partners">${rule('[ 06 ] / BUILT TO WORK TOGETHER')}<h2>Partners</h2>
    <div class="heading-row"><p>We believe the best partnerships make both sides better. Shared ambition. Real collaboration. Long-term thinking.</p>${button('Partner with us', `mailto:${email}`, 'outline')}</div>
    <div class="partners-grid">${['KNS Esports', 'Chiizu', 'Twice Esports'].map(name => label(name)).join('')}</div>
  </section>`;
}

const displayDate = date => date.slice(5).replace('-', '.') + '.' + date.slice(2, 4);

export function newsPage(members = [], articles = [featured, ...news]) {
  const storyLink = id => `?story=${encodeURIComponent(id)}#story`;
  const lead = articles.find(item => item.id === featured.id);
  const stories = articles.filter(item => item.id !== featured.id);
  return `${intro('News', 'What’s new?', 'From the stage to the practice room. Match reports, new releases, and stories from inside the Royals Society.', 'TRANSMISSIONS / EPISODE_26', '[ NEWS_FEED.RUN ]')}
  ${lead ? `<section class="wrap featured">${rule('[ FEATURED TRANSMISSION ]', stories.length ? `01 / ${String(stories.length).padStart(2, '0')}` : '')}
    <div class="feature-grid">${contentImage(lead.image, 'The Royals VALORANT roster walking together', 'featured-image', true)}
      <div class="featured-copy">${label(lead.category)}<h2>Five players.<br> One<br> frequency.</h2><p>${escape(lead.description)}</p>
      ${button('Read the full story', storyLink(lead.id))}</div>
    </div>
  </section>` : ''}
  ${!articles.length ? '<p class="wrap section-space">No news has been published yet.</p>' : ''}
  ${stories.length ? `<section class="wrap section-space news-stories">
    <div class="story-filters" hidden><div role="group" aria-label="Filter stories">
      ${['All', ...newsCategories].map((name, index) => `<button type="button" data-filter="${name}" aria-pressed="${index === 0}">${name}</button>`).join('')}
    </div><button type="button" data-sort aria-pressed="false">Sort: Newest first ↓</button></div>
    <div class="story-grid" data-story-list>${stories.filter(item => item.image).map(item => `<article data-category="${escape(item.category)}" data-date="${escape(item.date)}">
      <a href="${storyLink(item.id)}">${contentImage(item.image, item.title, 'story-photo')}</a>
      ${label(`${item.category} &nbsp; / &nbsp; ${displayDate(item.date)}`.replaceAll('&nbsp;', ' '))}<h3>${escape(item.title)}</h3>
      <a class="mono story-link" href="${storyLink(item.id)}">Read the story</a>
    </article>`).join('')}</div>
  </section>` : ''}
  <section class="wrap new-members section-space"><h2>New Royalties</h2>
    ${memberList(members, 4)}
    <div class="new-members-action">${button('View members', '/society#members')}</div>
  </section>
  ${stories.some(item => !item.image) ? `<section class="archive"><div class="wrap section-space">${rule('[ ARCHIVE ] / MORE FROM THE SYSTEM.')}<h2>More from the system.</h2>
    <div data-story-list>${stories.filter(item => !item.image).map(item => `<article data-category="${escape(item.category)}" data-date="${escape(item.date)}">
      <a class="archive-row" href="${storyLink(item.id)}"><time class="mono" datetime="${escape(item.date)}">${displayDate(item.date)}</time>${label(item.category)}
        <div><h3>${escape(item.title)}</h3><p>${escape((item.description ?? '').slice(0, 180))}${item.description?.length > 180 ? '…' : ''}</p></div><span aria-hidden="true">↗</span></a>
    </article>`).join('')}</div>
  </div></section>` : ''}`;
}

export function storyPage(item) {
  return `<article id="story" class="wrap intro story-detail"><a class="mono" href="/news">‹ All news</a>
    ${label(item.category)}<h1>${escape(item.title)}</h1>
    ${item.date ? `<time class="mono" datetime="${escape(item.date)}">${displayDate(item.date)}</time>` : ''}
    ${item.image ? contentImage(item.image, item.title, 'story-detail-photo', true) : ''}
    ${item.description ? `<p>${escape(item.description)}</p>` : ''}
  </article>`;
}
