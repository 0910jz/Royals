import { realtimeAccountStore } from './firebase.js';

export function accountStore(env) {
  return env.FIREBASE_DATABASE_URL || env.FIREBASE_SERVICE_ACCOUNT_JSON
    ? realtimeAccountStore(env)
    : sqlAccountStore(env.DB);
}

function sqlAccountStore(db) {
  const query = (sql, ...values) => db.prepare(sql).bind(...values);
  async function readPicture(id, membersOnly = false) {
    const row = await query(`SELECT json_extract(profile, '$.picture') AS picture FROM accounts
      WHERE id = ? AND (? = 0 OR role = 'member')`, id, Number(membersOnly)).first();
    return JSON.parse(row?.picture ?? 'null');
  }
  const contentWrite = (section, key, value) => value === null
    ? query('DELETE FROM site_content WHERE section = ? AND key = ?', section, key)
    : query(`INSERT INTO site_content (section, key, value) VALUES (?, ?, ?)
        ON CONFLICT(section, key) DO UPDATE SET value = excluded.value`, section, key, JSON.stringify(value));
  return {
    async readContent(section) {
      const { results } = await query('SELECT key, value FROM site_content WHERE section = ?', section).all();
      return Object.fromEntries(results.map(({ key, value }) => [key, JSON.parse(value)]));
    },
    async getContentPicture(key) {
      const row = await query("SELECT value FROM site_content WHERE section = 'pictures' AND key = ?", key).first();
      return JSON.parse(row?.value ?? 'null');
    },
    async writeContent(section, key, value, pictures = {}) {
      const write = contentWrite(section, key, value);
      const pictureWrites = Object.entries(pictures).map(([id, picture]) => contentWrite('pictures', id, picture));
      if (pictureWrites.length) await db.batch([...pictureWrites, write]);
      else await write.run();
    },
    async listMembers() {
      const { results } = await query(`SELECT name, json_extract(profile, '$.role') AS category,
        CASE WHEN json_extract(profile, '$.picture.contentType') IS NOT NULL THEN id END AS photoId
        FROM accounts WHERE role = 'member' ORDER BY created_at DESC, id`).all();
      return results;
    },
    async listMemberNames() {
      const { results } = await query("SELECT name FROM accounts WHERE role = 'member' ORDER BY created_at DESC, id").all();
      return results.map(({ name }) => name);
    },
    findByEmail: email => query('SELECT id, password_hash, role FROM accounts WHERE email = ?', email).first(),
    async createAccount(account, { bootstrap = false } = {}) {
      const { id, email, name, passwordHash, role, now, profile, picture } = account;
      const profileData = profile ? JSON.stringify({ ...profile, picture }) : null;
      const result = await query(`INSERT INTO accounts (id, email, name, password_hash, role, created_at, profile)
        SELECT ?, ?, ?, ?, ?, ?, ? WHERE ? = 0 OR NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'admin')
        ON CONFLICT(email) DO NOTHING`, id, email, name, passwordHash, role, now, profileData, Number(bootstrap)).run();
      return Boolean(result.meta.changes);
    },
    getSessionAccount: (key, now) => query(`SELECT accounts.id, email, name, role,
      json_extract(profile, '$.picture.contentType') IS NOT NULL AS hasPicture FROM accounts
      JOIN sessions ON sessions.account_id = accounts.id
      WHERE sessions.token_hash = ? AND sessions.expires_at > ?`, key, now).first(),
    async getProfile({ id }) {
      const row = await query("SELECT json_remove(profile, '$.picture') AS profile, name FROM accounts WHERE id = ?", id).first();
      return row ? { ...JSON.parse(row.profile ?? 'null'), ign: row.name } : null;
    },
    async updateProfile({ id }, { name, profile, picture }) {
      const result = await query(`UPDATE accounts SET name = ?,
        profile = json_set(?, '$.picture', json(coalesce(?, json_extract(profile, '$.picture'), 'null'))) WHERE id = ?`,
      name, JSON.stringify(profile), picture ? JSON.stringify(picture) : null, id).run();
      return Boolean(result.meta.changes);
    },
    getMemberPicture: ({ id }) => readPicture(id),
    getRosterPicture: id => readPicture(id, true),
    async createSession(key, id, expiresAt, now) {
      await query('DELETE FROM sessions WHERE expires_at <= ?', now).run();
      await query('DELETE FROM login_attempts WHERE resets_at <= ?', now).run();
      await query('INSERT INTO sessions (token_hash, account_id, expires_at) VALUES (?, ?, ?)', key, id, expiresAt).run();
    },
    deleteSession: key => query('DELETE FROM sessions WHERE token_hash = ?', key).run(),
    async allowAttempt(key, now) {
      const row = await query(`INSERT INTO login_attempts (client, attempts, resets_at) VALUES (?, 1, ?)
        ON CONFLICT(client) DO UPDATE SET
          attempts = CASE WHEN resets_at <= ? THEN 1 ELSE MIN(attempts + 1, 13) END,
          resets_at = CASE WHEN resets_at <= ? THEN excluded.resets_at ELSE resets_at END
        RETURNING attempts`, key, now + 600, now, now).first();
      return row.attempts <= 12;
    },
  };
}
