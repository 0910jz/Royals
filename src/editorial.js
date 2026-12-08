import { defaultHome, featured, news } from './content.js';

export const originalNews = [featured, ...news];

export function publishedNews(edits = {}) {
  return [...originalNews.filter(article => !edits[article.id]?.removed),
    ...Object.values(edits).filter(article => article?.id)]
    .sort((left, right) => (right.date ?? '').localeCompare(left.date ?? ''));
}

export function publishedHome(edits = {}) {
  return { ...defaultHome, ...edits };
}
