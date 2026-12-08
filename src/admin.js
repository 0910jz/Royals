import { accountJson, getAccount, html, memberAccessContent, pictureField, readForm, readPicture, redirect } from './auth.js';
import { accountStore } from './account-store.js';
import { defaultHome, newsCategories } from './content.js';
import { originalNews, publishedHome, publishedNews } from './editorial.js';
import { escape, layout } from './pages.js';

const adminPath = '/admin-control';
const homeSections = {
  hero: ['Hero', { subtitle: 'Intro text', title: 'Title', image: 'Image', alt: 'Image description', left: 'Left caption', right: 'Right caption' }],
  persona: ['Royals Persona', { title: 'Title', description: 'Description', button: 'Button text', link: 'Button link' }],
  news: ['Homepage news', { title: 'Title', button: 'All news link text', link: 'All news link' }, 'Story',
    { title: 'Title', category: 'Category', image: 'Image', link: 'Story link' }],
  society: ['Society banner', { subtitle: 'Intro text', title: 'Title', image: 'Image', button: 'Button text', link: 'Button link' }],
  gear: ['Gear', { title: 'Title', description: 'Description' }, 'Item',
    { title: 'Name', reference: 'Reference code', price: 'Price', image: 'Image' }],
  dominance: ['Moments of Dominance', { title: 'Section title', label: 'Highlight label', name: 'Player name', description: 'Description', image: 'Image', alt: 'Image description' }],
};

const fieldLimit = key => ({ description: 5000, link: 2048 }[key] ?? 180);

function field(key, label, value, { prefix = '', required = false } = {}) {
  const name = `${prefix}${key}`;
  if (key === 'image') {
    return `<div class="editorial-picture" data-editorial-picture>
      ${value ? `<img src="${escape(value)}" alt="Current picture" loading="lazy" referrerpolicy="no-referrer">` : ''}
      ${pictureField(name, value ? 'Replace picture' : required ? 'Picture' : 'Picture (optional)')}
      ${value && !required ? `<label class="picture-remove"><input type="checkbox" name="${name}-remove" value="1"> Remove picture from this section</label>` : ''}
    </div>`;
  }
  const limit = fieldLimit(key);
  const attributes = `name="${name}" maxlength="${limit}"${required ? ' required' : ''}`;
  if (key === 'description') return `<label>${label}<textarea ${attributes} rows="4">${escape(value)}</textarea></label>`;
  return `<label>${label}<input type="text" ${attributes} value="${escape(value)}"></label>`;
}

function fields(schema, values, prefix = '') {
  return Object.entries(schema).map(([key, label]) => field(key, label, values[key], {
    prefix, required: !prefix && (key === 'title' || key === 'image'),
  })).join('');
}

function panel(id, title, body, open) {
  return `<details class="admin-panel" name="admin-section"${open === id ? ' open' : ''}>
    <summary>${title}</summary><div class="admin-panel-body">${body}</div>
  </details>`;
}

function newsRow(article) {
  return `<li data-news-id="${escape(article.id)}">
    <a href="/news?story=${encodeURIComponent(article.id)}#story">${escape(article.title)}</a>
    <form method="post" action="${adminPath}">
      <input type="hidden" name="action" value="remove-news">
      <input type="hidden" name="id" value="${escape(article.id)}">
      <button class="button outline" type="submit" aria-label="Remove ${escape(article.title)}">Remove</button>
    </form>
  </li>`;
}

function newsEditor(articles, draft) {
  const values = draft ? draftFields(draft, ['title', 'description']) : {};
  const category = draft?.get('category');
  const date = draft?.get('date');
  return `<form method="post" action="${adminPath}" enctype="multipart/form-data" data-add-news>
    <input type="hidden" name="action" value="add-news">
    <input type="hidden" name="id" value="${crypto.randomUUID()}">
    ${field('title', 'Title', values.title, { required: true })}
    <div class="admin-field-row">
      <label>Category<select name="category" required>${newsCategories.map(option => `<option${option === category ? ' selected' : ''}>${option}</option>`).join('')}</select></label>
      <label>Publication date<input type="date" name="date" value="${typeof date === 'string' ? escape(date.slice(0, 10)) : ''}" required></label>
    </div>
    ${field('description', 'Story', values.description, { required: true })}${field('image', 'Picture')}
    <button class="button" type="submit">Add news</button>
  </form>
  <h3>Published news</h3><ul class="admin-news-list" data-admin-news-list>${articles.map(newsRow).join('')}</ul>
  <p data-no-news${articles.length ? ' hidden' : ''}>No published news.</p>`;
}

function homeEditor(section, values, draft) {
  const [, schema, itemLabel, itemSchema] = homeSections[section];
  return `<form method="post" action="${adminPath}"${schema.image || itemSchema?.image ? ' enctype="multipart/form-data"' : ''} data-save-home>
    <input type="hidden" name="action" value="save-home">
    <input type="hidden" name="section" value="${section}">
    ${fields(schema, draft ? draftFields(draft, Object.keys(schema), '', values) : values)}
    ${itemSchema ? `<p class="admin-hint">Clear an item’s title to hide it from the homepage.</p>
      ${defaultHome[section].items.map((_, index) => {
        const current = values.items?.[index] ?? {};
        const prefix = `item${index}-`;
        const item = draft ? draftFields(draft, Object.keys(itemSchema), prefix, current) : current;
        return `<fieldset><legend>${itemLabel} ${index + 1}</legend>${fields(itemSchema, item, prefix)}</fieldset>`;
      }).join('')}` : ''}
    <button class="button" type="submit">Save changes</button>
  </form>`;
}

function adminContent(account, home, articles, open, draft) {
  return `<div class="admin-panels">
    ${panel('member', 'Member Access', memberAccessContent(account), open)}
    ${panel('news', 'Manage news', newsEditor(articles, draft?.get('action') === 'add-news' ? draft : null), open)}
    <h3>Homepage</h3>
    ${Object.entries(homeSections).map(([section, [title]]) =>
      panel(`home-${section}`, title, homeEditor(section, home[section], open === `home-${section}` ? draft : null), open)).join('')}
  </div>`;
}

class InvalidContent extends Error {}
const newsId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

function draftFields(form, keys, prefix = '', current = {}) {
  return Object.fromEntries(keys.map(key => {
    if (key === 'image') return [key, current.image];
    const entry = form.get(`${prefix}${key}`);
    return [key, typeof entry === 'string' ? entry.slice(0, fieldLimit(key)) : ''];
  }));
}

function readField(form, key, label, { prefix = '', required = false } = {}) {
  const entry = form.get(`${prefix}${key}`);
  const value = typeof entry === 'string' ? entry.trim() : '';
  if (required && !value) throw new InvalidContent(`${label} is required.`);
  if (value.length > fieldLimit(key)) throw new InvalidContent(`${label} is too long.`);
  if (!value || key !== 'link') return value;

  const url = URL.parse(value);
  const external = url?.protocol === 'https:' && !url.username && !url.password;
  const local = /^\/(?!\/)[^\\\s]*$/.test(value);
  if (!external && !local) throw new InvalidContent(`${label} must use an HTTPS URL or a valid site path.`);
  return external ? url.href : value;
}

function readFields(form, schema, prefix = '') {
  return Object.fromEntries(Object.entries(schema).filter(([key]) => key !== 'image').map(([key, label]) => [key, readField(form, key, label, {
    prefix, required: !prefix && key === 'title',
  })]));
}

async function readImage(form, name, slot, pictures, { current = '', required = false } = {}) {
  const picture = await readPicture(form.get(name));
  if (picture === false) throw new InvalidContent('Choose a JPEG, PNG, or WebP picture no larger than 1 MB.');
  if (picture) {
    pictures[slot] = picture;
    return `/editorial-picture/${slot}?v=${crypto.randomUUID()}`;
  }
  if (required && !current) throw new InvalidContent('Choose a picture for this section.');
  return !required && form.get(`${name}-remove`) === '1' ? '' : current;
}

async function updateContent(form, action, store) {
  const pictures = {};
  if (action === 'add-news') {
    const id = form.get('id');
    const title = readField(form, 'title', 'Title', { required: true });
    const category = form.get('category');
    const date = form.get('date');
    const parsedDate = new Date(typeof date === 'string' ? date : '');
    if (!newsCategories.includes(category)) throw new InvalidContent('Choose a news category.');
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      !Number.isFinite(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== date) {
      throw new InvalidContent('Enter a valid publication date.');
    }
    const description = readField(form, 'description', 'Story', { required: true });
    if (typeof id !== 'string' || !newsId.test(id)) throw new InvalidContent('Reload the news form and try again.');
    const image = await readImage(form, 'image', `news-${id}`, pictures);
    const article = { id, title, category, date, description, image };
    await store.writeContent('news', id, article, pictures);
    return { message: savedNotice[action], addedNews: newsRow(article), id, nextId: crypto.randomUUID() };
  }
  if (action === 'remove-news') {
    const id = form.get('id');
    const original = originalNews.some(article => article.id === id);
    if (!original && (typeof id !== 'string' || !newsId.test(id))) throw new InvalidContent('Invalid news article.');
    await store.writeContent('news', id, original ? { removed: true } : null, original ? {} : { [`news-${id}`]: null });
    return { message: savedNotice[action], removedNews: id };
  }
  const section = form.get('section');
  if (action !== 'save-home' || !Object.hasOwn(homeSections, section)) throw new InvalidContent('Choose a section to save.');
  const [, schema, , itemSchema] = homeSections[section];
  const values = readFields(form, schema);
  const hasPictures = schema.image || itemSchema?.image;
  const current = hasPictures ? publishedHome(await store.readContent('home'))[section] : {};
  if (schema.image) {
    values.image = await readImage(form, 'image', `home-${section}-image`, pictures, { current: current.image, required: true });
  }
  if (itemSchema) {
    values.items = [];
    for (let index = 0; index < defaultHome[section].items.length; index++) {
      const prefix = `item${index}-`;
      if (!readField(form, 'title', 'Title', { prefix })) {
        values.items.push({});
        continue;
      }
      const item = readFields(form, itemSchema, prefix);
      if (section === 'news' && !item.link) throw new InvalidContent(`Story ${index + 1} needs a link.`);
      item.image = await readImage(form, `${prefix}image`, `home-${section}-${prefix}image`, pictures, { current: current.items?.[index]?.image });
      values.items.push(item);
    }
  }
  await store.writeContent('home', section, values, pictures);
  return { message: savedNotice[action], homeForm: hasPictures ? homeEditor(section, values) : undefined };
}

const createdNotice = { '1': 'Member account created.', admin: 'Admin account created.' };
const savedNotice = { 'add-news': 'News published.', 'remove-news': 'News removed.', 'save-home': 'Homepage changes saved.' };

export async function handleAdmin(request, env) {
  const asJson = request.headers.get('Accept') === 'application/json';
  const url = new URL(request.url);
  const reply = (message, status) => asJson ? accountJson({ message }, status) : html(layout('Admin Control', adminPath,
    `<section class="wrap intro"><h1>Admin Control</h1><p>${escape(message)}</p><p><a href="${adminPath}">Return to Admin Control</a></p></section>`,
    { accountPage: true }), status);
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, POST' } });
  }
  const store = accountStore(env);
  const account = await getAccount(store, request);
  if (!account) return asJson ? reply('Log in to open Admin Control.', 401) : redirect('/login');
  if (account.role !== 'admin') return asJson ? reply('Admin Control is for admins only.', 403) : redirect('/profile');

  let open = url.searchParams.get('section');
  const created = url.searchParams.get('created');
  const saved = url.searchParams.get('saved');
  let message = (Object.hasOwn(createdNotice, created) && createdNotice[created]) ||
    (Object.hasOwn(savedNotice, saved) && savedNotice[saved]) || '';
  let status = 200;
  let draft;
  if (created && message) open = 'member';
  if (request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return reply('Open Admin Control to continue.', 403);
    const form = await readForm(request, 3);
    if (!form) return reply('The form could not be read. Each picture must be 1 MB or smaller.', 400);
    const action = form.get('action');
    const section = form.get('section');
    open = action === 'save-home' && Object.hasOwn(homeSections, section) ? `home-${section}` : 'news';
    try {
      const result = await updateContent(form, action, store);
      if (!asJson) return redirect(`${adminPath}?section=${open}&saved=${action}`);
      return accountJson(result);
    } catch (error) {
      if (!(error instanceof InvalidContent)) throw error;
      if (asJson) return reply(error.message, 422);
      message = error.message;
      status = 422;
      draft = form;
    }
  }
  const [home, news] = await Promise.all([store.readContent('home'), store.readContent('news')]);
  const content = adminContent(account, publishedHome(home), publishedNews(news), open, draft);
  if (asJson) return accountJson({ content });
  const notice = message ? `<p class="notice ${status === 200 ? 'success' : 'error'}" role="status">${escape(message)}</p>` : '';
  return html(layout('Admin Control', adminPath, `<section class="account-shell"><div class="wrap"><div class="account-card admin-card">
    <h1>Admin Control</h1>${notice}${content}</div></div></section>`, { accountPage: true, role: account.role }), status);
}
