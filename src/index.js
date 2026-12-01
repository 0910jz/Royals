import { layout, homePage, societyPage, aboutPage, newsPage, storyPage } from './pages.js';
import { featured, news } from './content.js';
import { handleAccount, html } from './auth.js';

const pages = new Map([
  ['/', ['Home', homePage]],
  ['/society', ['Society', societyPage]],
  ['/about', ['About', aboutPage]],
  ['/news', ['News', newsPage]],
]);
const accountPaths = new Set(['/login', '/login/member', '/login/logout']);
const assetPath = /^\/(?:styles\.css|site\.js|photos\/[A-Za-z0-9-]+\.png|fonts\/[A-Za-z0-9-]+\.ttf)$/;

export async function route(request, env, address) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/$/, '') || '/';
  if (assetPath.test(path) && env.ASSETS) return env.ASSETS.fetch(request);
  if (accountPaths.has(url.pathname)) return handleAccount(request, env, address);
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  const page = pages.get(path);
  if (path === '/news' && url.searchParams.has('story')) {
    const article = [featured, ...news].find(item => item.id === url.searchParams.get('story'));
    if (article) return html(layout(article.title, path, storyPage(article)));
  }
  if (page && (path !== '/news' || !url.searchParams.has('story'))) return html(layout(page[0], path, page[1]()));
  return html(layout('Page not found', '', '<section class="wrap intro"><h1>Page not found</h1><p><a href="/">Return to Home</a></p></section>'), 404);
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
