import { cp, mkdir, writeFile } from 'node:fs/promises';

await mkdir('dist/.openai', { recursive: true });
await cp('src', 'dist/server', { recursive: true });
await cp('public', 'dist/client', { recursive: true });
await cp('.openai/hosting.json', 'dist/.openai/hosting.json');
await cp('drizzle', 'dist/.openai/drizzle', { recursive: true });
await writeFile('dist/server/wrangler.json', JSON.stringify({
  main: 'index.js',
  compatibility_date: '2026-01-05',
  assets: { directory: '../client', binding: 'ASSETS' },
}, null, 2));
