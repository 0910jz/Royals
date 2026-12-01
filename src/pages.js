import { nav, discord, email, socials, rosterGroups, roster, homeMembers, homeStories, featured, news, newMembers, management, vision } from './content.js';

export function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

const img = (file, alt = '', className = '', eager = false) =>
  `<img class="${className}" src="/photos/${file}.png" alt="${escape(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
const button = (label, url, style = '') =>
  `<a class="button ${style}" href="${escape(url)}">${escape(label)}</a>`;
const label = value => `<span class="mono">${escape(value)}</span>`;
const rule = (left, right = '') => `<div class="rule">${label(left)}${label(right)}</div>`;

function navigation(path) {
  return nav.map(([name, url], index) =>
    `<a href="${url}"${url === path ? ' aria-current="page"' : ''}><span aria-hidden="true">0${index + 1}</span> ${name}</a>`).join('');
}

export function layout(title, path, body, account = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#080808">
  <meta name="description" content="Meet Royals Society, a community of gamers, streamers and creators.">
  <title>${escape(title)} | Royals Society</title><link rel="icon" href="/photos/home-Crest.png">
  <link rel="stylesheet" href="/styles.css"><script src="/site.js" defer></script></head>
  <body id="top"><a class="skip" href="#main">Skip to content</a><header>
    <div class="system"><div class="wrap"><span>ROYALS COMMUNITY</span><span>SYSTEM ONLINE &nbsp; ● &nbsp; EPISODE_2026 &nbsp; [ EST. 2026 ]</span></div></div>
    <div class="header wrap">
      <a class="logo" href="/" aria-label="Royals Society home">${img('home-Crest', '', '', true)}</a>
      <nav aria-label="Main navigation">${navigation(path)}</nav>
      <div class="header-actions"><a href="/login"${path === '/login' ? ' aria-current="page"' : ''}>Log in</a><a class="join-link" href="${discord}">Join us</a></div>
    </div>
  </header><main id="main">${body}</main>${account ? '' : invitation(path)}${footer()}</body></html>`;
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

function memberCard([name, photo, group, fullName, role], href) {
  const inside = `<div class="member-label mono">${img('home-Crest')} // ROYALS ${escape(role ?? ['CASUAL', 'STREAMER', 'CONTENT CREATOR'][group])}</div>
    <div class="member-photo">${img(photo, name)}</div>
    <div class="member-info">${label(fullName ?? 'ROYALS COMMUNITY')}<strong>${escape(name)}</strong></div>`;
  return href
    ? `<a class="member" href="${escape(href)}">${inside}</a>`
    : `<article class="member" id="${name.toLowerCase()}">${inside}</article>`;
}

const intro = (path, headline, introText, reference, sideText) =>
  `<section class="wrap intro">
    <div class="intro-meta">${label(`< /Royals/${path} >`)}${label(reference)}</div>
    <h1>${headline}</h1>
    <div class="intro-copy"><p>${introText}</p>${label(sideText)}</div>
  </section>`;

export function homePage() {
  return `<section class="home-hero">
    ${img('home-TeamCampaignImage', 'Royals Society members gathered together', 'hero-photo', true)}
    <div class="hero-inner"><p>Welcome to</p><h1>Royals Society</h1></div>
    <div class="hero-meta wrap">${label('EST. 2026 / ROYALS COMMUNITY')}${label('ROYALS ON TOP')}</div>
  </section>
  <section class="persona" aria-labelledby="persona-title"><div class="wrap section-heading">
    <h2 id="persona-title">Royals: Persona</h2><p>Meet the faces of Royals Community, the elegant, the one above most.</p>
  </div><div class="home-roster">${homeMembers.map(member => memberCard(member, `/society#${member[0] === 'NIQ' ? 'streamers' : member[0].toLowerCase()}`)).join('')}</div>
  <div class="persona-action">${button('Meet the rest of the Society', '/society')}</div></section>
  <section class="home-news"><div class="wrap section-space">
    ${rule('[ 01 ] / NEWS')}<div class="heading-row"><h2>What’s new?</h2><a class="mono" href="/news">All news</a></div>
    <div class="story-grid">${homeStories.map(([title, photo, category, post]) => `<article>
      <a href="https://www.tiktok.com/@royalscommunity.official/photo/${post}">${img(photo, title, 'story-photo')}</a>
      ${label(category)}<h3>${escape(title)}</h3><a class="mono story-link" href="https://www.tiktok.com/@royalscommunity.official/photo/${post}">Read the story</a>
    </article>`).join('')}</div>
  </div></section>
  <section class="home-about">
    <div class="wrap">${rule('[ 02 ] / SOCIETY')}</div>
    <div class="about-banner">
      ${img('home-Royals2', '', 'banner-photo')}<div><p>What is</p><h2>Royals</h2>${button('Know more', '/about')}</div>
    </div>
  </section>
  <section class="wrap section-space home-merch">
    ${rule('[ 03 ] / GEAR')}<h2>Wear your allegiance.</h2><p>Built for matchday. Made for every day. The first NULL uniform is here.</p>
    <div class="story-grid">${[['NL_001', 'Royals Jersey V1 / 2026', '$85'], ['NL_002', 'System hoodie', '$110'], ['NL_003', 'Nullpoint tee', '$45']].map(([ref, name, price]) =>
      `<article><div class="merch-photo">${label(ref)}</div><div class="heading-row"><h3>${name}</h3>${label(price)}</div></article>`).join('')}</div>
  </section>
  <section class="wrap section-space dominance">
    <h2>Moments of dominance</h2>
    <div class="dominance-grid">${img('home-Image10', 'Kaizo’s five-second ace gameplay')}<div>
      ${label('[ ROYALS HIGHLIGHT ]')}<h3>Kaizo</h3><p>5 second ace by Kaizo using KRM Glorious Blaze</p>
    </div></div>
  </section>`;
}

export function societyPage() {
  const anchors = ['casuals', 'streamers', 'content-creators'];
  return `<section class="society-hero"><div class="wrap">
    <div class="intro-meta">${label('< /Royals/People >')}${label('STREAMERS / CASUALS / TEAMS')}</div>
    <h1>Royals Society</h1>
    <div class="intro-copy"><p>Meet the people of Royals</p>${label('PEOPLE INDEX')}</div>
  </div></section>
  <div class="roster-shell wrap"><nav class="roster-nav" aria-label="Roster categories">
    ${rosterGroups.map((name, group) => `<a href="#${anchors[group]}">${label(`0${group + 1} / ${name} ↓`)}</a>`).join('')}
  </nav><div class="roster-body">
    ${label('[ 02 / SOCIETY ] / MEMBERS')}
    ${rosterGroups.map((name, group) => `<section class="roster-grid" id="${anchors[group]}" aria-label="${name}">
      ${roster.filter(member => member[2] === group).map(member => memberCard(member)).join('')}
    </section>`).join('')}
  </div></div>`;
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

export function newsPage() {
  const storyLink = id => `?story=${id}#story`;
  return `${intro('News', 'What’s new?', 'From the stage to the practice room. Match reports, new releases, and stories from inside the Royals Society.', 'TRANSMISSIONS / EPISODE_26', '[ NEWS_FEED.RUN ]')}
  <section class="wrap featured">${rule('[ FEATURED TRANSMISSION ]', '01 / 06')}
    <div class="feature-grid">${img(featured.image, 'The Royals VALORANT roster walking together', 'featured-image', true)}
      <div class="featured-copy">${label(featured.category)}<h2>Five players.<br> One<br> frequency.</h2><p>${escape(featured.description)}</p>
      ${button('Read the full story', storyLink(featured.id))}</div>
    </div>
  </section>
  <section class="wrap section-space news-stories">
    <div class="story-filters" hidden><div role="group" aria-label="Filter stories">
      ${['All', 'Teams', 'Inside NULL', 'Collections', 'Community'].map((name, index) => `<button type="button" data-filter="${name}" aria-pressed="${index === 0}">${name}</button>`).join('')}
    </div><button type="button" data-sort aria-pressed="false">Sort: Newest first ↓</button></div>
    <div class="story-grid" data-story-list>${news.filter(item => item.image).map(item => `<article data-category="${item.category}" data-date="${item.date}">
      <a href="${storyLink(item.id)}">${img(item.image, item.title, 'story-photo')}</a>
      ${label(`${item.category} &nbsp; / &nbsp; ${displayDate(item.date)}`.replaceAll('&nbsp;', ' '))}<h3>${escape(item.title)}</h3>
      <a class="mono story-link" href="${storyLink(item.id)}">Read the story</a>
    </article>`).join('')}</div>
  </section>
  <section class="wrap new-members section-space"><h2>New Royalties</h2>
    <div class="new-members-grid">${newMembers.map(member => memberCard(member, '/society')).join('')}
      <div class="new-members-action">${button('View members', '/society')}</div>
    </div>
  </section>
  <section class="archive"><div class="wrap section-space">${rule('[ ARCHIVE ] / MORE FROM THE SYSTEM.')}<h2>More from the system.</h2>
    <div data-story-list>${news.filter(item => !item.image).map(item => `<article data-category="${item.category}" data-date="${item.date}">
      <a class="archive-row" href="${storyLink(item.id)}"><time class="mono" datetime="${item.date}">${displayDate(item.date)}</time>${label(item.category)}
        <div><h3>${escape(item.title)}</h3><p>${escape(item.description)}</p></div><span aria-hidden="true">↗</span></a>
    </article>`).join('')}</div>
  </div></section>`;
}

export function storyPage(item) {
  return `<article id="story" class="wrap intro story-detail"><a class="mono" href="/news">‹ All news</a>
    ${label(item.category)}<h1>${escape(item.title)}</h1>
    ${item.date ? `<time class="mono" datetime="${item.date}">${displayDate(item.date)}</time>` : ''}
    ${item.image ? img(item.image, item.title, 'story-detail-photo', true) : ''}
    ${item.description ? `<p>${escape(item.description)}</p>` : ''}
  </article>`;
}
