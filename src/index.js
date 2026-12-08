import { layout, homePage, societyPage, aboutPage, newsPage, storyPage } from './pages.js';
import { publishedHome, publishedNews } from './editorial.js';
import { getAccount, handleAccount, html, pictureResponse, sessionToken } from './auth.js';
import { accountStore } from './account-store.js';
import { handleAdmin } from './admin.js';

const pages = new Map([
  ['/', ['Home', homePage]],
  ['/society', ['Society', societyPage]],
  ['/about', ['About', aboutPage]],
  ['/news', ['News', newsPage]],
]);
const accountPaths = new Set(['/login', '/login/account', '/login/member', '/login/admin', '/login/logout', '/member-access', '/member-access/picture', '/profile']);
const assetPath = /^\/(?:styles\.css|site\.js|photos\/[A-Za-z0-9-]+\.png|fonts\/[A-Za-z0-9-]+\.ttf)$/;

async function getPageRole(request, env) {
  if (!sessionToken(request)) return;
  try {
    return (await getAccount(accountStore(env), request))?.role;
  } catch (error) {
    console.error('Could not load the session for navigation.', error);
  }
}

export async function route(request, env, address) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (assetPath.test(path) && env.ASSETS) return env.ASSETS.fetch(request);
  if (path === '/admin-control') return handleAdmin(request, env);
  if (accountPaths.has(url.pathname)) return handleAccount(request, env, address);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const rosterPhoto = path.match(/^\/society\/picture\/([a-f0-9-]{36,64})$/);
  if (rosterPhoto) return pictureResponse(await accountStore(env).getRosterPicture(rosterPhoto[1]));
  const editorialPicture = path.match(/^\/editorial-picture\/([a-z0-9-]{8,64})$/);
  if (editorialPicture) return pictureResponse(await accountStore(env).getContentPicture(editorialPicture[1]));
  const role = getPageRole(request, env);
  const renderPage = async (title, body, status) => html(layout(title, path, body, { role: await role }), status);
  const page = pages.get(path);
  let editorial;
  if (path === '/' || path === '/news') {
    const store = env.DB || env.FIREBASE_DATABASE_URL || env.FIREBASE_SERVICE_ACCOUNT_JSON ? accountStore(env) : null;
    editorial = path === '/' ? publishedHome(await store?.readContent('home')) : publishedNews(await store?.readContent('news'));
  }
  if (path === '/news' && url.searchParams.has('story')) {
    const article = editorial.find(item => item.id === url.searchParams.get('story'));
    if (article) return renderPage(article.title, storyPage(article));
  }
  if (page && (path !== '/news' || !url.searchParams.has('story'))) {
    let members;
    if (path !== '/about') {
      try {
        const store = accountStore(env);
        members = await (path === '/society' ? store.listMembers() : store.listMemberNames());
      } catch (error) {
        console.error('Could not load the member list.', error);
        members = null;
      }
    }
    return renderPage(page[0], page[1](members, editorial));
  }
  return renderPage('Page not found', '<section class="wrap intro"><h1>Page not found</h1><p><a href="/">Return to Home</a></p></section>', 404);
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (error) {
      console.error(error);
      return new Response('The site could not complete this request.', { status: 500 });
    }
  },
};
