const tokenUrl = 'https://oauth2.googleapis.com/token';
const scopes = 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';
const encoder = new TextEncoder();
const accountKey = /^[a-f0-9]{64}$/;
let cachedStore;

const toBase64Url = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
  .replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
const encodeJson = value => toBase64Url(encoder.encode(JSON.stringify(value)));

function serviceCredentials(json) {
  let credentials;
  try {
    credentials = JSON.parse(json);
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON must contain a service account JSON document.');
  }
  if (credentials?.type !== 'service_account' || typeof credentials.client_email !== 'string' ||
      typeof credentials.private_key !== 'string') {
    throw new Error('The Firebase credential is missing service account fields.');
  }
  return credentials;
}

function accessToken(credentials) {
  let token;
  let expiresAt = 0;
  let key;
  return async () => {
    const now = Math.floor(Date.now() / 1000);
    if (token && expiresAt > now + 60) return token;
    if (!key) {
      const pem = credentials.private_key.replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\s/g, '');
      key = await crypto.subtle.importKey('pkcs8', Uint8Array.from(atob(pem), byte => byte.charCodeAt(0)), {
        name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256',
      }, false, ['sign']);
    }
    const header = encodeJson({ alg: 'RS256', typ: 'JWT', kid: credentials.private_key_id });
    const claims = encodeJson({ iss: credentials.client_email, scope: scopes, aud: tokenUrl, iat: now, exp: now + 3600 });
    const input = `${header}.${claims}`;
    const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, encoder.encode(input));
    const response = await fetch(tokenUrl, {
      method: 'POST', redirect: 'error',
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion: `${input}.${toBase64Url(signature)}`,
      }),
    });
    if (!response.ok) throw new Error(`Firebase service account authentication failed (HTTP ${response.status}).`);
    const body = await response.json();
    if (typeof body.access_token !== 'string' || !Number.isFinite(body.expires_in)) {
      throw new Error('Google returned an invalid Firebase access token response.');
    }
    token = body.access_token;
    expiresAt = now + body.expires_in;
    return token;
  };
}

function databaseOrigin(value) {
  const url = new URL(value);
  const firebaseHost = /\.(?:firebaseio\.com|firebasedatabase\.app)$/.test(url.hostname);
  if (!firebaseHost || url.protocol !== 'https:' || url.pathname !== '/' ||
      url.search || url.hash || url.username || url.password || url.port) {
    throw new Error('FIREBASE_DATABASE_URL must be the HTTPS root URL shown in Realtime Database.');
  }
  return url.origin;
}

async function emailKey(email) {
  const bytes = await crypto.subtle.digest('SHA-256', encoder.encode(email));
  return Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function realtimeAccountStore({ FIREBASE_DATABASE_URL: url, FIREBASE_SERVICE_ACCOUNT_JSON: json }) {
  if (!url || !json) throw new Error('Set both FIREBASE_DATABASE_URL and FIREBASE_SERVICE_ACCOUNT_JSON.');
  if (cachedStore?.url === url && cachedStore.json === json) return cachedStore.store;
  const origin = databaseOrigin(url);
  const getToken = accessToken(serviceCredentials(json));

  async function request(path, { method = 'GET', data, etag, readTag = false, query } = {}) {
    const endpoint = new URL(`/royalsAuth/${path}.json`, origin);
    if (query) endpoint.search = new URLSearchParams(query);
    const headers = { Authorization: `Bearer ${await getToken()}` };
    if (data !== undefined) headers['Content-Type'] = 'application/json';
    if (readTag) headers['X-Firebase-ETag'] = 'true';
    if (etag) headers['If-Match'] = etag;
    const response = await fetch(endpoint, {
      method, headers, redirect: 'error', body: data === undefined ? undefined : JSON.stringify(data),
    });
    if (response.status === 412 && etag) {
      await response.body?.cancel();
      return { conflict: true };
    }
    if (!response.ok) throw new Error(`Firebase Realtime Database request failed (HTTP ${response.status}).`);
    return { data: await response.json(), etag: response.headers.get('ETag') };
  }

  const readAccount = async id => {
    if (id === 'admin') return (await request('firstAdmin')).data;
    if (!accountKey.test(id)) return null;
    return (await request(`accounts/${id}`)).data;
  };

  async function prune(collection, now) {
    const { data } = await request(collection, {
      query: { orderBy: '"expiresAt"', endAt: String(now), limitToFirst: '16' },
    });
    await Promise.all(Object.keys(data ?? {}).filter(key => accountKey.test(key)).map(async key => {
      const path = `${collection}/${key}`;
      if (collection === 'sessions') {
        await request(path, { method: 'DELETE' });
        return;
      }
      const current = await request(path, { readTag: true });
      if (current.data?.expiresAt <= now && current.etag) {
        await request(path, { method: 'DELETE', etag: current.etag });
      }
    }));
  }

  const store = {
    async findByEmail(email) {
      const [member, admin] = await Promise.all([readAccount(await emailKey(email)), readAccount('admin')]);
      return admin?.email === email ? admin : member;
    },
    async createAccount({ email, name, passwordHash, role, now }) {
      const id = role === 'admin' ? 'admin' : await emailKey(email);
      if (role === 'member' && (await readAccount('admin'))?.email === email) return false;
      const path = role === 'admin' ? 'firstAdmin' : `accounts/${id}`;
      const result = await request(path, {
        method: 'PUT', etag: 'null_etag',
        data: { id, email, name, role, password_hash: passwordHash, createdAt: now },
      });
      return !result.conflict;
    },
    async getSessionAccount(key, now) {
      const { data: session } = await request(`sessions/${key}`);
      if (!(session?.expiresAt > now)) return null;
      const account = await readAccount(session.accountId);
      if (!account) return null;
      const { id, email, name, role } = account;
      return { id, email, name, role };
    },
    async createSession(key, accountId, expiresAt, now) {
      await request(`sessions/${key}`, { method: 'PUT', data: { accountId, expiresAt } });
      await Promise.allSettled([prune('sessions', now), prune('loginAttempts', now)]).then(results => {
        if (results.some(result => result.status === 'rejected')) console.error('Firebase expiry cleanup failed. Check the expiresAt indexes.');
      });
    },
    deleteSession: key => request(`sessions/${key}`, { method: 'DELETE' }),
    async allowAttempt(key, now) {
      const path = `loginAttempts/${key}`;
      for (let retry = 0; retry < 5; retry++) {
        const { data, etag } = await request(path, { readTag: true });
        if (!etag) throw new Error('Firebase did not return a login counter ETag.');
        const active = data?.expiresAt > now;
        if (active && data.attempts >= 12) return false;
        const next = { attempts: active ? data.attempts + 1 : 1, expiresAt: active ? data.expiresAt : now + 600 };
        const result = await request(path, { method: 'PUT', data: next, etag });
        if (!result.conflict) return true;
      }
      return false;
    },
  };
  cachedStore = { url, json, store };
  return store;
}
