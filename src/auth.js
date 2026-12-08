import { escape, layout, loginForm, profilePanel } from './pages.js';
import { accountStore } from './account-store.js';

const hour = 3600;
const lifetime = 8 * hour;
const cookieName = 'royals_session';
const passwordMinLength = 8;
const passwordMaxLength = 64;
const legacyPasswordMaxLength = 128;
const maxPictureBytes = 1024 * 1024;
const memberRoles = ['Casual', 'Streamer', 'Content Creator'];
const adminChoice = 'Admin';
const fullNameField = { key: 'fullName', label: 'Name', maxLength: 80 };
const ignField = { key: 'ign', label: 'IGN', maxLength: 80, required: true };
const roleField = { key: 'role', label: 'Role', required: true };
const memberFields = [
  fullNameField,
  { key: 'facebookName', label: 'Facebook name', maxLength: 120, required: true },
  ignField,
  { key: 'serverRegion', label: 'Region', maxLength: 80 },
  { key: 'country', label: 'Country', maxLength: 80, required: true },
  { key: 'platform', label: 'Platform', maxLength: 80, profileOnly: true },
  roleField,
  { key: 'aboutMe', label: 'About me', type: 'textarea', maxLength: 1000 },
  { key: 'tiktokUsername', label: 'TikTok username', maxLength: 80 },
  { key: 'instagramLink', label: 'IG link', type: 'url', maxLength: 512 },
  { key: 'tiktokLink', label: 'TikTok link', type: 'url', maxLength: 512 },
];
const encoder = new TextEncoder();
const dummyHash = `v1:${'0'.repeat(32)}:${'0'.repeat(64)}`;
const encodeHex = input => Array.from(new Uint8Array(input), byte => byte.toString(16).padStart(2, '0')).join('');
const randomHex = size => encodeHex(crypto.getRandomValues(new Uint8Array(size)));
const normalizeEmail = input => String(input ?? '').trim().toLowerCase();
const validEmail = email => email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
const validPassword = (password, maxLength = passwordMaxLength) =>
  typeof password === 'string' && password.length >= passwordMinLength && password.length <= maxLength;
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

export function sessionToken(request) {
  const cookie = request.headers.get('Cookie') ?? '';
  return cookie.match(/(?:^|;\s*)royals_session=([a-f0-9]{64})(?=;|$)/)?.[1];
}

function cookie(request, token, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export async function getAccount(store, request) {
  const token = sessionToken(request);
  if (!token) return null;
  return store.getSessionAccount(await digest(token), unixTime());
}

function profileField({ key, label, type = 'text', maxLength }, values, { required = false, roles = memberRoles, optional = !required } = {}) {
  const attributes = `name="${key}"${maxLength ? ` maxlength="${maxLength}"` : ''}${required ? ' required' : ''}`;
  const value = escape(values[key]);
  let field;
  if (key === 'role') {
    const options = roles.map(role => `<option value="${role}"${role === value ? ' selected' : ''}>${role}</option>`).join('');
    field = `<select ${attributes}><option value="">Select a role</option>${options}</select>`;
  } else if (type === 'textarea') {
    field = `<textarea rows="4" ${attributes}>${value}</textarea>`;
  } else {
    field = `<input type="${type}" ${attributes} value="${value}">`;
  }
  return `<label>${label}${optional ? ' (optional)' : ''}${field}</label>`;
}

export function pictureField(name = 'picture', label = 'Profile picture (optional)') {
  return `<label>${escape(label)}
    <span class="picture-drop">
      <strong>Drop a picture here or browse</strong>
      <span class="mono">JPEG, PNG or WebP · up to 1 MB</span>
      <input type="file" name="${escape(name)}" accept="image/jpeg,image/png,image/webp" data-picture-limit="${maxPictureBytes}">
    </span>
    <span class="picture-selection" data-picture-selection role="status"></span>
  </label>`;
}

function profilePicture(account) {
  return account.hasPicture ? '<img class="profile-picture" src="/member-access/picture" alt="Your profile picture">' : '';
}

export function memberAccessContent(account, notice = '', values = {}) {
  const accountForm = `<h2>Create an account</h2>
    <form method="post" action="/login/account" enctype="multipart/form-data" data-create-account>
      ${profileField(roleField, values, { required: true, roles: [...memberRoles, adminChoice] })}
      ${profileField(fullNameField, values, { required: true })}
      <fieldset class="account-member-fields" data-member-fields>
        <p class="mono">IGN, Facebook name, and Country are required for member accounts.</p>
        ${profileField(ignField, values, { optional: false })}
        ${memberFields.filter(field => !field.profileOnly && field !== fullNameField && field !== ignField && field !== roleField)
          .map(field => profileField(field, values, { optional: !field.required })).join('')}
        ${pictureField()}
      </fieldset>
      <label>Email<input type="email" name="email" autocomplete="off" maxlength="254" value="${escape(values.email)}" required></label>
      <label>Password<input type="password" name="password" autocomplete="new-password" minlength="${passwordMinLength}" maxlength="${passwordMaxLength}" required aria-describedby="password-hint"></label>
      <p class="mono" id="password-hint">Use ${passwordMinLength} to ${passwordMaxLength} characters. Share the sign-in details privately.</p>
      <button class="button" type="submit">Create account</button>
    </form>`;
  return `${notice}
    ${account.role === 'admin' ? accountForm : ''}
    <form class="logout" method="post" action="/login/logout"><button class="button outline" type="submit">Log out</button></form>`;
}

function accountNotice(message, success) {
  return message ? `<p class="notice ${success ? 'success' : 'error'}" role="${success ? 'status' : 'alert'}">${escape(message)}</p>` : '';
}

function accountPage(account, { message = '', success = false, status = 200, values = {} } = {}) {
  const notice = accountNotice(message, success);
  const title = account ? 'Member Access' : 'Log in';
  const content = account
    ? memberAccessContent(account, notice, values)
    : loginForm({ email: values.email, notice });
  return html(layout(title, account ? '/member-access' : '/login', `<section class="account-shell"><div class="wrap"><div class="account-card">
    <h1>${title}</h1>${content}</div></div></section>`, { accountPage: true, role: account?.role }), status);
}

function profileLink(value) {
  const url = URL.parse(value ?? '');
  return url && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
}

function profileSummary(account, values) {
  const instagram = profileLink(values.instagramLink);
  const tiktok = profileLink(values.tiktokLink);
  const tiktokHandle = (values.tiktokUsername ?? '').trim();
  const platform = values.platform || (tiktok || tiktokHandle ? 'TikTok' : instagram ? 'Instagram' : '');
  const fullName = values.fullName || values.facebookName;
  return `<div class="profile-summary">
    <div class="profile-portrait">
      ${account.hasPicture ? '<img src="/member-access/picture" alt="Your profile picture">' : '<img class="profile-portrait-crest" src="/photos/home-Crest.png" alt="">'}
    </div>
    <div class="profile-details">
      <h1>${escape(values.ign)}</h1>
      ${fullName && fullName !== values.ign ? `<p class="profile-real-name">${escape(fullName)}</p>` : ''}
      <dl class="profile-facts">
        <div><dt>Platform</dt><dd>${escape(platform || '—')}</dd></div>
        <div><dt>Region</dt><dd>${escape(values.serverRegion || '—')}</dd></div>
        <div><dt>Country</dt><dd>${escape(values.country || '—')}</dd></div>
      </dl>
      <div class="profile-bio">
        <div><h2>About</h2><p>${escape(values.aboutMe || 'No bio yet.')}</p></div>
        ${instagram || tiktok || tiktokHandle ? `<div class="profile-socials">
          <h2>Socials</h2><div class="profile-social-links">
            ${instagram ? `<a href="${escape(instagram)}" aria-label="Instagram" target="_blank" rel="noopener noreferrer"><span class="profile-instagram" aria-hidden="true"></span></a>` : ''}
            ${tiktok ? `<a href="${escape(tiktok)}" aria-label="TikTok" target="_blank" rel="noopener noreferrer">♪</a>` : ''}
          </div>${tiktokHandle ? `<p>${escape(tiktokHandle)}</p>` : ''}
        </div>` : ''}
      </div>
      <a class="profile-action" href="/profile?edit=1" data-profile-view>[ Edit profile ]</a>
    </div>
  </div>`;
}

function profileResponse(account, values, { asJson = false, editing = false, message, success = false, status = 200 } = {}) {
  if (asJson && status >= 400) return accountJson({ message }, status);
  const content = editing ? `<div class="account-card profile-editor">
    <h1>Edit profile</h1>
    <p>Sign-in email <strong>${escape(account.email)}</strong></p>
    ${profilePicture(account)}
    ${accountNotice(message, success)}
    <form method="post" action="/profile" enctype="multipart/form-data">
      ${memberFields.map(field => profileField(field, values, { required: field === ignField })).join('')}
      ${pictureField()}
      <div class="profile-editor-actions">
        <button class="button" type="submit">Save profile</button>
        <a class="profile-action" href="/profile" data-profile-view>[ Cancel ]</a>
      </div>
    </form>
  </div>` : `${accountNotice(message, success)}${profileSummary(account, values)}`;
  const role = values.role === 'Casual' ? 'Casuals' : values.role || (account.role === 'admin' ? 'Admin' : '');
  const panel = profilePanel(role, content);
  if (asJson) return accountJson({ content: panel });
  return html(layout('Profile', '/profile', `<div class="profile-page">${panel}</div>`, { accountPage: true, role: account.role }), status);
}

export function html(body, status = 200) {
  return new Response(body, { status, headers: {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' https:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'self' https://chatgpt.com https://*.chatgpt.com",
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Content-Type-Options': 'nosniff',
  } });
}

export function redirect(location, sessionCookie) {
  const headers = { Location: location, 'Cache-Control': 'no-store' };
  if (sessionCookie) headers['Set-Cookie'] = sessionCookie;
  return new Response(null, { status: 303, headers });
}

export function accountJson(data, status, sessionCookie) {
  const headers = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
  if (sessionCookie) headers['Set-Cookie'] = sessionCookie;
  return Response.json(data, { status, headers });
}

function signedInResult(asJson, role, sessionCookie) {
  if (asJson) return accountJson({ role }, 200, sessionCookie);
  return redirect(role === 'admin' ? '/admin-control' : '/profile', sessionCookie);
}

function accountResult(asJson, { account, message, status, values, sessionCookie, location = '/member-access' } = {}) {
  if (asJson) return accountJson(message ? { message } : {}, status, sessionCookie);
  if (status >= 400) return accountPage(account, { message, status, values });
  return redirect(location, sessionCookie);
}

export async function readForm(request, pictureCount = 0) {
  const type = request.headers.get('Content-Type');
  const urlEncoded = type?.startsWith('application/x-www-form-urlencoded');
  const multipart = type?.startsWith('multipart/form-data');
  if ((!urlEncoded && !(pictureCount && multipart)) || !request.body) return null;
  const maxBytes = pictureCount ? pictureCount * maxPictureBytes + 32768 : 4096;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  try {
    return await new Response(new Blob(chunks), { headers: { 'Content-Type': type } }).formData();
  } catch {
    return null;
  }
}

export async function readPicture(file) {
  if (file === null || (file instanceof File && file.size === 0)) return null;
  if (!(file instanceof File) || file.size > maxPictureBytes) return false;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const startsWith = (signature, offset = 0) => signature.every((byte, index) => bytes[offset + index] === byte);
  let contentType;
  if (startsWith([255, 216, 255])) contentType = 'image/jpeg';
  else if (startsWith([137, 80, 78, 71, 13, 10, 26, 10])) contentType = 'image/png';
  else if (startsWith([82, 73, 70, 70]) && startsWith([87, 69, 66, 80], 8)) contentType = 'image/webp';
  else return false;

  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 8192) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
  }
  return { contentType, data: btoa(binary) };
}

async function memberPicture(store, request) {
  const account = await getAccount(store, request);
  const picture = account?.hasPicture ? await store.getMemberPicture(account) : null;
  return pictureResponse(picture);
}

export function pictureResponse(picture) {
  if (!picture || !['image/jpeg', 'image/png', 'image/webp'].includes(picture.contentType)) {
    return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } });
  }
  return new Response(Uint8Array.from(atob(picture.data), character => character.charCodeAt(0)), {
    headers: { 'Content-Type': picture.contentType, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' },
  });
}

async function signIn(request, env, store, form, address, asJson) {
  const email = normalizeEmail(form.get('email'));
  const password = form.get('password');
  const invalid = { message: 'That email or password didn’t match.', status: 401, values: { email } };
  if (!validEmail(email) || !validPassword(password, legacyPasswordMaxLength)) {
    return accountResult(asJson, invalid);
  }
  const clientKey = await digest(request.headers.get('CF-Connecting-IP') ?? address ?? 'unknown');
  if (!await store.allowAttempt(clientKey, unixTime())) {
    return accountResult(asJson, { message: 'Too many sign-in attempts. Try again in 10 minutes.', status: 429, values: { email } });
  }
  let account = await store.findByEmail(email);
  if (!account && email === normalizeEmail(env.ROYALS_ADMIN_EMAIL) &&
      validPassword(env.ROYALS_ADMIN_PASSWORD) && equal(password, env.ROYALS_ADMIN_PASSWORD)) {
    await store.createAccount({
      id: crypto.randomUUID(), email, name: 'Royals Admin', passwordHash: await hashPassword(password),
      role: 'admin', now: unixTime(),
    }, { bootstrap: true });
    account = await store.findByEmail(email);
  }
  const stored = account?.password_hash ?? dummyHash;
  if (!equal(await hashPassword(password, stored.split(':')[1]), stored) || !account) {
    return accountResult(asJson, invalid);
  }
  const now = unixTime();
  const token = randomHex(32);
  await store.createSession(await digest(token), account.id, now + lifetime, now);
  return signedInResult(asJson, account.role, cookie(request, token, lifetime));
}

function readProfileFields(form, editing = false) {
  const fields = editing ? memberFields : memberFields.filter(field => !field.profileOnly);
  return Object.fromEntries(fields.map(({ key }) => {
    const value = key === 'country' ? form.get(key) ?? form.get('region') : form.get(key);
    return [key, typeof value === 'string' ? value.trim() : ''];
  }));
}

function profileError(details, requireDetails) {
  for (const { key, label, type, maxLength, required } of memberFields) {
    const value = details[key] ?? '';
    if ((requireDetails ? required : key === 'ign') && !value) return `${label} is required.`;
    if (maxLength && value.length > maxLength) return `${label} must be ${maxLength} characters or fewer.`;
    if (type === 'url' && value) {
      if (!profileLink(value)) {
        return `Enter a valid ${label} starting with https:// or http://.`;
      }
    }
  }
  if (details.role && !memberRoles.includes(details.role)) return 'Select Casual, Streamer, or Content Creator.';
}

async function createMember(store, account, form, asJson) {
  const details = readProfileFields(form);
  const { ign: name, ...profile } = details;
  const email = normalizeEmail(form.get('email'));
  const password = form.get('password');
  const values = { ...details, email };
  const invalid = message => accountResult(asJson, { account, message, status: 422, values });
  if (form.has('fullName') && !details.fullName) return invalid('Name is required.');
  const error = profileError(details, true);
  if (error) return invalid(error);
  if (!validEmail(email) || !validPassword(password)) {
    return invalid(`Enter a valid email and a password of ${passwordMinLength} to ${passwordMaxLength} characters.`);
  }
  const picture = await readPicture(form.get('picture'));
  if (picture === false) return invalid('Choose a JPEG, PNG, or WebP picture no larger than 1 MB.');
  const created = await store.createAccount({
    id: crypto.randomUUID(), email, name, passwordHash: await hashPassword(password), role: 'member', now: unixTime(), profile, picture,
  });
  if (!created) return accountResult(asJson, { account, message: 'This email already has an account.', status: 409, values });
  return accountResult(asJson, { message: 'Member account created.', location: '/admin-control?created=1' });
}

async function createAdmin(store, account, form, asJson) {
  const nameField = form.get('fullName') ?? form.get('ign') ?? form.get('name');
  const name = typeof nameField === 'string' ? nameField.trim() : '';
  const email = normalizeEmail(form.get('email'));
  const password = form.get('password');
  const values = { fullName: name, email, role: adminChoice };
  if (!name || name.length > fullNameField.maxLength || !validEmail(email) || !validPassword(password)) {
    const message = `Enter an admin name, a valid email, and a password of ${passwordMinLength} to ${passwordMaxLength} characters.`;
    return accountResult(asJson, { account, message, status: 422, values });
  }
  const created = await store.createAccount({
    id: crypto.randomUUID(), email, name, passwordHash: await hashPassword(password), role: 'admin', now: unixTime(),
    profile: { fullName: name },
  });
  if (!created) return accountResult(asJson, { account, message: 'This email already has an account.', status: 409, values });
  return accountResult(asJson, { message: 'Admin account created.', location: '/admin-control?created=admin' });
}

async function getProfileValues(store, account) {
  const values = await store.getProfile(account) ?? { ign: account.name };
  return { ...values, country: values.country ?? values.region };
}

async function handleProfile(request, url, store) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, POST' } });
  }
  const asJson = request.headers.get('Accept') === 'application/json';
  if (request.method === 'POST' && request.headers.get('Origin') !== url.origin) {
    if (asJson) return accountJson({ message: 'Open your profile to continue.' }, 403);
    return new Response('Open your profile to continue.', { status: 403, headers: { 'Cache-Control': 'no-store' } });
  }
  const account = await getAccount(store, request);
  if (!account) return asJson ? accountJson({ message: 'Log in to open your profile.' }, 401) : redirect('/login');
  if (request.method === 'GET') {
    const values = await getProfileValues(store, account);
    const saved = url.searchParams.get('saved') === '1';
    const editing = url.searchParams.get('edit') === '1';
    return profileResponse(account, values, { asJson, editing, message: saved ? 'Profile saved.' : '', success: saved });
  }

  const form = await readForm(request, 1);
  if (!form) {
    const values = await getProfileValues(store, account);
    return profileResponse(account, values, { asJson, editing: true, message: 'Check the form and choose a picture of 1 MB or less.', status: 400 });
  }
  const values = readProfileFields(form, true);
  const error = profileError(values, false);
  if (error) return profileResponse(account, values, { asJson, editing: true, message: error, status: 422 });
  const picture = await readPicture(form.get('picture'));
  if (picture === false) {
    return profileResponse(account, values, { asJson, editing: true, message: 'Choose a JPEG, PNG, or WebP picture no larger than 1 MB.', status: 422 });
  }
  const { ign: name, ...profile } = values;
  if (!await store.updateProfile(account, { name, profile, picture })) {
    return profileResponse(account, values, { asJson, editing: true, message: 'Could not save your profile. Please try again.', status: 409 });
  }
  if (asJson) return profileResponse({ ...account, hasPicture: account.hasPicture || Boolean(picture) }, values,
    { asJson, message: 'Profile saved.', success: true });
  return redirect('/profile?saved=1');
}

export async function handleAccount(request, env, address) {
  const url = new URL(request.url);
  const { pathname } = url;
  const store = accountStore(env);
  if (pathname === '/profile') return handleProfile(request, url, store);
  const asJson = request.headers.get('Accept') === 'application/json';
  if (pathname === '/member-access/picture') {
    if (request.method !== 'GET') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
    return memberPicture(store, request);
  }
  if (request.method === 'GET' && (pathname === '/login' || pathname === '/member-access')) {
    const account = await getAccount(store, request);
    if (!account) {
      if (pathname === '/login') return accountPage(null);
      return asJson ? accountJson({ message: 'Log in to open Member Access.' }, 401) : redirect('/login');
    }
    if (account.role !== 'admin') {
      if (pathname === '/member-access' && asJson) return accountJson({ message: 'Member Access is for admins only.' }, 403);
      return redirect('/profile');
    }
    const created = url.searchParams.get('created');
    const message = created === 'admin' ? 'Admin account created.' : created === '1' ? 'Member account created.' : '';
    if (pathname === '/login') return redirect(message ? `/admin-control?created=${created}` : '/admin-control');
    if (asJson) return accountJson({ content: memberAccessContent(account) });
    return accountPage(account, message ? { message, success: true } : {});
  }
  if (pathname === '/member-access') return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET' } });
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: pathname === '/login' ? 'GET, POST' : 'POST' } });
  if (request.headers.get('Origin') !== url.origin) return accountResult(asJson, { message: 'Open the sign-in page to continue.', status: 403 });
  const account = await getAccount(store, request);
  if (pathname === '/login/logout') {
    const token = sessionToken(request);
    if (token) await store.deleteSession(await digest(token));
    return accountResult(asJson, { location: '/login', sessionCookie: cookie(request, '', 0) });
  }
  const creatingMember = pathname === '/login/member';
  const creatingAdmin = pathname === '/login/admin';
  const creatingAccount = pathname === '/login/account';
  if (creatingMember || creatingAdmin || creatingAccount) {
    if (!account) {
      return accountResult(asJson, { message: 'Log in to create accounts.', status: 401 });
    }
    if (account.role !== 'admin') {
      const message = 'Only admins can create accounts.';
      return asJson ? accountJson({ message }, 403) : new Response(message, { status: 403, headers: { 'Cache-Control': 'no-store' } });
    }
  }
  if (pathname === '/login' && account) return signedInResult(asJson, account.role);
  const allowPicture = creatingMember || creatingAccount;
  const form = await readForm(request, allowPicture ? 1 : 0);
  if (!form) {
    const message = allowPicture ? 'Check the form and choose a picture of 1 MB or less.' : 'Please submit the form again.';
    return accountResult(asJson, { account, message, status: 400 });
  }
  if (creatingAdmin || (creatingAccount && form.get('role') === adminChoice)) return createAdmin(store, account, form, asJson);
  if (creatingMember || creatingAccount) return createMember(store, account, form, asJson);
  return signIn(request, env, store, form, address, asJson);
}
