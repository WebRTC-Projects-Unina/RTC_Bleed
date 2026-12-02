import { hash, randomBytes, randomUUID, scrypt } from 'node:crypto';
import { promisify } from 'node:util';
import { parse } from 'cookie';
import { db } from './db.js';

const deriveKey = promisify(scrypt);
const sessionCookieName = 'rtc_session';
const sessionCookieOptions = { httpOnly: true, secure: true };
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;

function normalizeHandle(handle) {
  return String(handle ?? '').trim().toLowerCase();
}

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await deriveKey(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

function readTokenHashFromCookie(headers) {
  const token = parse(headers.cookie ?? '')[sessionCookieName];
  return token ? hash('sha256', token) : null;
}

export async function readSession(headers) {
  const tokenHash = readTokenHashFromCookie(headers);
  if (!tokenHash) return null;

  // const session = result.rows[0];
  const { rows: [session] } = await db.query(`
    SELECT users.id, users.handle, sessions.expires_at, sessions.token_hash
    FROM sessions JOIN users ON users.id = sessions.user_id
    WHERE token_hash = $1 AND expires_at > now()
  `, [tokenHash]);
  return session ?? null; // ?? è il Nullish Coalescing Operator. Restituisce l'operando di sinistra, a meno che questo non sia null oppure undefined.
}

export async function requireSession(req, res, next) {
  req.session = await readSession(req.headers);
  if (!req.session) return res.status(401).json({ error: 'Accedi per continuare.' });
  next();
}

export function registerAuth(app, disconnectSessionSockets) {
  async function closeSession(headers) {
    const tokenHash = readTokenHashFromCookie(headers);
    await db.query('DELETE FROM sessions WHERE token_hash = $1 OR expires_at <= now()', [tokenHash]);

    if (tokenHash) disconnectSessionSockets(tokenHash);
  }

  async function openSession(req, res, user) {
    // Sostituisce l'eventuale sessione precedente e rimuove quelle scadute.
    await closeSession(req.headers);
    const token = randomBytes(32).toString('base64url');
    const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

    await db.query(`
      INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)
    `, [hash('sha256', token), user.id, expiresAt]);

    res.cookie(sessionCookieName, token, { ...sessionCookieOptions, maxAge: SESSION_DURATION_MS });
    res.json({ user: { handle: user.handle } });
  }

  app.post('/api/register', async (req, res) => {
    const handle = normalizeHandle(req.body?.handle);
    const password = req.body?.password;

    if (!handle) return res.status(400).json({ error: 'Inserisci un ID utente.' });
    if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
      return res.status(400).json({ error: 'Usa una password di 12–128 caratteri.' });
    }

    const passwordHash = await hashPassword(password);
    const { rows: [user] } = await db.query(`
      INSERT INTO users (id, handle, password_hash) VALUES ($1, $2, $3)
      ON CONFLICT (handle) DO NOTHING RETURNING id, handle
    `, [randomUUID(), handle, passwordHash]);

    if (!user) return res.status(409).json({ error: 'Questo ID è già in uso.' });
    await openSession(req, res, user);
  });

  app.post('/api/login', async (req, res) => {
    const handle = normalizeHandle(req.body?.handle);
    const password = req.body?.password;
    const { rows: [user] } = await db.query('SELECT * FROM users WHERE handle = $1', [handle]);

    if (user && typeof password === 'string') {
      const [salt] = user.password_hash.split(':');
      const passwordHash = await hashPassword(password, salt);
      if (passwordHash === user.password_hash) return openSession(req, res, user);
    }

    res.status(401).json({ error: 'ID o password errati.' });
  });

  app.get('/api/session', requireSession, (req, res) => {
    res.json({ user: { handle: req.session.handle } });
  });

  app.post('/api/logout', async (req, res) => {
    await closeSession(req.headers);
    res.clearCookie(sessionCookieName, sessionCookieOptions).status(204).end();
  });
}
