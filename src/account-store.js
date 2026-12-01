import { realtimeAccountStore } from './firebase.js';

export function accountStore(env) {
  return env.FIREBASE_DATABASE_URL || env.FIREBASE_SERVICE_ACCOUNT_JSON
    ? realtimeAccountStore(env)
    : sqlAccountStore(env.DB);
}

function sqlAccountStore(db) {
  const query = (sql, ...values) => db.prepare(sql).bind(...values);
  return {
    findByEmail: email => query('SELECT id, password_hash FROM accounts WHERE email = ?', email).first(),
    async createAccount(account) {
      const { id, email, name, passwordHash, role, now } = account;
      const result = await query(`INSERT INTO accounts (id, email, name, password_hash, role, created_at)
        SELECT ?, ?, ?, ?, ?, ? WHERE ? = 'member' OR NOT EXISTS (SELECT 1 FROM accounts WHERE role = 'admin')
        ON CONFLICT(email) DO NOTHING`, id, email, name, passwordHash, role, now, role).run();
      return Boolean(result.meta.changes);
    },
    getSessionAccount: (key, now) => query(`SELECT accounts.id, email, name, role FROM accounts
      JOIN sessions ON sessions.account_id = accounts.id
      WHERE sessions.token_hash = ? AND sessions.expires_at > ?`, key, now).first(),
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
