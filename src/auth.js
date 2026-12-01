import { escape, layout } from './pages.js';

const hour = 3600;
const lifetime = 8 * hour;
const cookieName = 'royals_session';
const encoder = new TextEncoder();
const dummyHash = `v1:${'0'.repeat(32)}:${'0'.repeat(64)}`;
const encodeHex = input => Array.from(new Uint8Array(input), byte => byte.toString(16).padStart(2, '0')).join('');
const randomHex = size => encodeHex(crypto.getRandomValues(new Uint8Array(size)));
const normalizeEmail = input => String(input ?? '').trim().toLowerCase();
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = password => typeof password === 'string' && password.length >= 14 && password.length <= 128;
const unixTime = () => Math.floor(Date.now() / 1000);

function equal(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

async function digest(value) {
  return encodeHex(await crypto.subtle.digest('SHA-256', encoder.encode(value)));
}

async function hashPassword(password, salt = randomHex(16)) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({
    name: 'PBKDF2', hash: 'SHA-512', salt: encoder.encode(salt), iterations: 100_000,
  }, key, 256);
  return `v1:${salt}:${encodeHex(bits)}`;
}

function sessionToken(request) {
  const cookie = request.headers.get('Cookie') ?? '';
  return cookie.match(/(?:^|;\s*)royals_session=([a-f0-9]{64})(?=;|$)/)?.[1];
}

function cookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function getAccount(db, request) {
  const token = sessionToken(request);
  if (!token) return null;
  return db.prepare(`SELECT accounts.id, email, name, role FROM accounts
    JOIN sessions ON sessions.account_id = accounts.id
    WHERE sessions.token_hash = ? AND sessions.expires_at > ?`).bind(await digest(token), unixTime()).first();
}

function accountPage(account, { message = '', success = false, status = 200, values = {} } = {}) {
  const error = message ? `<p class="notice ${success ? 'success' : 'error'}" role="${success ? 'status' : 'alert'}">${escape(message)}</p>` : '';
  const adminForm = `<h2>Create a member account</h2>${error}
    <form method="post" action="/login/member">
      <label>Display name<input name="name" autocomplete="off" maxlength="80" value="${escape(values.name)}" required></label>
      <label>Member email<input type="email" name="email" autocomplete="off" maxlength="254" value="${escape(values.email)}" required></label>
      <label>Member password<input type="password" name="password" autocomplete="new-password" minlength="14" maxlength="128" required aria-describedby="password-hint"></label>
      <p class="mono" id="password-hint">Use at least 14 characters. Share the sign-in details privately with the member.</p>
      <button class="button" type="submit">Create member</button>
    </form>`;
  const content = account
    ? `<h1>Member access</h1><p>Signed in as <strong>${escape(account.name)}</strong> · ${escape(account.role)}</p>
      ${account.role === 'admin' ? adminForm : error}
      <form class="logout" method="post" action="/login/logout"><button class="button outline" type="submit">Log out</button></form>`
    : `<h1>Log in</h1><p>Use the email and password provided by a Royals admin.</p>${error}
      <form method="post" action="/login">
        <label>Email<input type="email" name="email" autocomplete="username" maxlength="254" value="${escape(values.email)}" required></label>
        <label>Password<input type="password" name="password" autocomplete="current-password" maxlength="128" required></label>
        <button class="button" type="submit">Log in</button>
      </form>`;
  return html(layout('Member access', '/login', `<section class="account-shell"><div class="wrap"><div class="account-card">
    <span class="mono">[ ROYALS SOCIETY ] / MEMBER ACCESS</span>${content}</div></div></section>`, true), status);
}

export function html(body, status = 200) {
  return new Response(body, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
  } });
}

function redirect(location, sessionCookie) {
  const headers = { Location: location, 'Cache-Control': 'no-store' };
  if (sessionCookie) headers['Set-Cookie'] = sessionCookie;
  return new Response(null, { status: 303, headers });
}

async function readForm(request) {
  if (!request.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') || !request.body) return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let size = 0;
  let result = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > 4096) {
      await reader.cancel();
      return null;
    }
    result += decoder.decode(value, { stream: true });
  }
  return new URLSearchParams(result + decoder.decode());
}

async function allowAttempt(db, request, address) {
  const key = await digest(request.headers.get('CF-Connecting-IP') ?? address ?? 'unknown');
  const now = unixTime();
  const row = await db.prepare(`INSERT INTO login_attempts (client, attempts, resets_at) VALUES (?, 1, ?)
    ON CONFLICT(client) DO UPDATE SET
      attempts = CASE WHEN resets_at <= ? THEN 1 ELSE MIN(attempts + 1, 13) END,
      resets_at = CASE WHEN resets_at <= ? THEN excluded.resets_at ELSE resets_at END
    RETURNING attempts`).bind(key, now + 600, now, now).first();
  return row.attempts <= 12;
}

async function signIn(request, env, form, address) {
  const db = env.DB;
  const email = normalizeEmail(form.get('email'));
  const password = form.get('password');
  if (!validEmail(email) || !validPassword(password)) {
    return accountPage(null, { message: 'That email or password didn’t match.', status: 401, values: { email } });
  }
  if (!await allowAttempt(db, request, address)) {
    return accountPage(null, { message: 'Too many sign-in attempts. Try again in 10 minutes.', status: 429, values: { email } });
  }
  let account = await db.prepare('SELECT id, password_hash FROM accounts WHERE email = ?').bind(email).first();
  if (!account && email === normalizeEmail(env.ROYALS_ADMIN_EMAIL) &&
      validPassword(env.ROYALS_ADMIN_PASSWORD) && equal(password, env.ROYALS_ADMIN_PASSWORD)) {
    const hash = await hashPassword(password);
    const id = crypto.randomUUID();
    const result = await db.prepare(`INSERT INTO accounts (id, email, name, password_hash, role, created_at)
      SELECT ?, ?, 'Royals Admin', ?, 'admin', ? WHERE NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'admin')
      ON CONFLICT(email) DO NOTHING`).bind(id, email, hash, unixTime()).run();
    if (result.meta.changes) account = { id, password_hash: hash };
  }
  const stored = account?.password_hash ?? dummyHash;
  if (!equal(await hashPassword(password, stored.split(':')[1]), stored) || !account) {
    return accountPage(null, { message: 'That email or password didn’t match.', status: 401, values: { email } });
  }
  const now = unixTime();
  const token = randomHex(32);
  await db.prepare('DELETE FROM sessions WHERE expires_at <= ?').bind(now).run();
  await db.prepare('DELETE FROM login_attempts WHERE resets_at <= ?').bind(now).run();
  await db.prepare('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)')
    .bind(await digest(token), account.id, now + lifetime).run();
  return redirect('/login', cookie(request, token, lifetime));
}

async function createMember(db, account, form) {
  const name = String(form.get('name') ?? '').trim();
  const email = normalizeEmail(form.get('email'));
  const password = form.get('password');
  const values = { name, email };
  if (!name || name.length > 80 || !validEmail(email) || !validPassword(password)) {
    return accountPage(account, { message: 'Enter a name, a valid email, and a password of 14 to 128 characters.', status: 422, values });
  }
  const result = await db.prepare(`INSERT INTO accounts (id, email, name, password_hash, role, created_at)
    VALUES (?, ?, ?, ?, 'member', ?) ON CONFLICT(email) DO NOTHING`).bind(
    crypto.randomUUID(), email, name, await hashPassword(password), unixTime(),
  ).run();
  if (!result.meta.changes) return accountPage(account, { message: 'This email already has an account.', status: 409, values });
  return redirect('/login?created=1');
}

export async function handleAccount(request, env, address) {
  const url = new URL(request.url);
  const { pathname } = url;
  if (request.method === 'GET' && pathname === '/login') {
    const account = await getAccount(env.DB, request);
    const created = account?.role === 'admin' && url.searchParams.get('created') === '1';
    return accountPage(account, created ? { message: 'Member account created.', success: true } : {});
  }
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: pathname === '/login' ? 'GET, POST' : 'POST' } });
  if (request.headers.get('Origin') !== url.origin) return accountPage(null, { message: 'Open the sign-in page to continue.', status: 403 });
  const account = await getAccount(env.DB, request);
  if (pathname === '/login/logout') {
    const token = sessionToken(request);
    if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await digest(token)).run();
    return redirect('/login', cookie(request, '', 0));
  }
  if (pathname === '/login/member' && account?.role !== 'admin') {
    return accountPage(account, { message: 'Only admins can create member accounts.', status: 403 });
  }
  if (pathname === '/login' && account) return redirect('/login');
  const form = await readForm(request);
  if (!form) return accountPage(account, { message: 'Please submit the form again.', status: 400 });
  return pathname === '/login/member' ? createMember(env.DB, account, form) : signIn(request, env, form, address);
}
