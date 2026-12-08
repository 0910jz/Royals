import { createServer } from 'node:http';
import { createReadStream, mkdirSync, readFileSync, statSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { Readable } from 'node:stream';
import { extname, resolve } from 'node:path';
import { route } from '../src/index.js';

function localDatabase() {
  const dataDirectory = resolve(process.env.ROYALS_DATA_DIRECTORY || '.data');
  mkdirSync(dataDirectory, { recursive: true });
  const sqlite = new DatabaseSync(resolve(dataDirectory, 'royals.sqlite'));
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  sqlite.exec(readFileSync(new URL('../drizzle/0000_accounts.sql', import.meta.url), 'utf8'));
  sqlite.exec('BEGIN IMMEDIATE');
  try {
    if (!sqlite.prepare("SELECT 1 FROM pragma_table_info('accounts') WHERE name = 'profile'").get()) {
      sqlite.exec(readFileSync(new URL('../drizzle/0001_member_profile.sql', import.meta.url), 'utf8'));
    }
    sqlite.exec('COMMIT');
  } catch (error) {
    sqlite.exec('ROLLBACK');
    throw error;
  }
  sqlite.exec(readFileSync(new URL('../drizzle/0002_site_content.sql', import.meta.url), 'utf8'));
  return {
    batch(statements) {
      sqlite.exec('BEGIN IMMEDIATE');
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return {
        bind(...values) {
          return {
            all: () => ({ results: statement.all(...values) }),
            first: () => statement.get(...values) ?? null,
            run: () => ({ meta: { changes: statement.run(...values).changes } }),
          };
        },
      };
    },
  };
}

const types = {
  '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png', '.ttf': 'font/ttf',
};
const ASSETS = {
  fetch(request) {
    const path = new URL(request.url).pathname;
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    const file = resolve('public', path.slice(1));
    const stat = statSync(file, { throwIfNoEntry: false });
    if (!stat?.isFile()) return new Response(null, { status: 404 });
    return new Response(request.method === 'HEAD' ? null : Readable.toWeb(createReadStream(file)), { headers: {
      'Content-Type': types[extname(file)],
      'Content-Length': stat.size,
      'Cache-Control': 'public, max-age=3600',
      'X-Content-Type-Options': 'nosniff',
    } });
  },
};

const env = { ...process.env, ASSETS };
if (env.FIREBASE_SERVICE_ACCOUNT_FILE && !env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  env.FIREBASE_SERVICE_ACCOUNT_JSON = readFileSync(env.FIREBASE_SERVICE_ACCOUNT_FILE, 'utf8');
}
if (!env.FIREBASE_DATABASE_URL && !env.FIREBASE_SERVICE_ACCOUNT_JSON) env.DB = localDatabase();
const host = process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);
const server = createServer(async (incoming, outgoing) => {
  try {
    const method = incoming.method;
    const url = new URL(incoming.url, `http://${incoming.headers.host}`);
    const headers = new Headers(incoming.headers);
    headers.delete('CF-Connecting-IP');
    const init = { method, headers };
    if (method !== 'GET' && method !== 'HEAD') {
      init.body = Readable.toWeb(incoming);
      init.duplex = 'half';
    }
    const response = await route(new Request(url, init), env, incoming.socket.remoteAddress);
    outgoing.writeHead(response.status, Object.fromEntries(response.headers));
    if (method !== 'HEAD' && response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else {
      await response.body?.cancel();
      outgoing.end();
    }
  } catch (error) {
    console.error(error);
    if (!outgoing.headersSent) outgoing.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    outgoing.end('The site could not complete this request.');
  }
});
server.listen(port, host, () => console.log(`Royals Society is running at http://${host}:${server.address().port}`));
