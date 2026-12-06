import express from 'express';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { db } from './db.mjs';

const PORT = Number(process.env.PORT) || 3001;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const COOKIE = 'sid';

// ---------- password hashing ----------
function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(password, salt, expected.length);
  return timingSafeEqual(expected, actual);
}

// ---------- prepared statements ----------
const q = {
  userByName: db.prepare('SELECT id, username, password_hash FROM users WHERE username = ?'),
  insertUser: db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)'),
  insertSession: db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)'),
  sessionUser: db.prepare(
    `SELECT u.id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = ? AND s.expires_at > ?`
  ),
  deleteSession: db.prepare('DELETE FROM sessions WHERE token = ?'),
  purgeSessions: db.prepare('DELETE FROM sessions WHERE expires_at <= ?'),
  insertScore: db.prepare('INSERT INTO scores (user_id, score, result) VALUES (?, ?, ?)'),
  recentScores: db.prepare(
    'SELECT id, score, result, played_at FROM scores WHERE user_id = ? ORDER BY id DESC LIMIT 10'
  ),
  scoreStats: db.prepare(
    `SELECT COUNT(*) AS games, COALESCE(MAX(score), 0) AS best, COALESCE(SUM(score), 0) AS total
     FROM scores WHERE user_id = ?`
  ),
};

q.purgeSessions.run(Date.now());

// ---------- helpers ----------
function getToken(req) {
  const header = req.headers.cookie || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return decodeURIComponent(v.join('='));
  }
  return null;
}

function startSession(res, userId) {
  const token = randomBytes(32).toString('hex');
  q.insertSession.run(token, userId, Date.now() + SESSION_MS);
  res.setHeader(
    'Set-Cookie',
    `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_MS / 1000}`
  );
}

function requireUser(req, res, next) {
  const token = getToken(req);
  const user = token && q.sessionUser.get(token, Date.now());
  if (!user) return res.status(401).json({ error: 'Not signed in' });
  req.user = { id: user.id, username: user.username };
  next();
}

function readCredentials(body) {
  const username = typeof body?.username === 'string' ? body.username.trim() : '';
  const password = typeof body?.password === 'string' ? body.password : '';
  return { username, password };
}

// ---------- routes ----------
const app = express();
app.use(express.json());

app.post('/api/signup', (req, res) => {
  const { username, password } = readCredentials(req.body);
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) {
    return res
      .status(400)
      .json({ error: 'Username must be 3-20 characters: letters, numbers or underscore' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  if (q.userByName.get(username)) {
    return res.status(409).json({ error: 'That username is already taken' });
  }
  const { lastInsertRowid } = q.insertUser.run(username, hashPassword(password));
  const id = Number(lastInsertRowid);
  startSession(res, id);
  res.status(201).json({ user: { id, username } });
});

app.post('/api/signin', (req, res) => {
  const { username, password } = readCredentials(req.body);
  const row = username && q.userByName.get(username);
  if (!row || !verifyPassword(password, row.password_hash)) {
    return res.status(401).json({ error: 'Wrong username or password' });
  }
  startSession(res, row.id);
  res.json({ user: { id: row.id, username: row.username } });
});

app.post('/api/signout', (req, res) => {
  const token = getToken(req);
  if (token) q.deleteSession.run(token);
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
  res.json({ ok: true });
});

app.get('/api/me', requireUser, (req, res) => {
  res.json({ user: req.user });
});

app.post('/api/scores', requireUser, (req, res) => {
  const { score, result } = req.body ?? {};
  if (!Number.isInteger(score) || !['Win', 'Tie', 'Loss'].includes(result)) {
    return res.status(400).json({ error: 'Invalid score' });
  }
  q.insertScore.run(req.user.id, score, result);
  res.status(201).json({ ok: true });
});

app.get('/api/scores', requireUser, (req, res) => {
  res.json({
    stats: q.scoreStats.get(req.user.id),
    recent: q.recentScores.all(req.user.id),
  });
});

app.listen(PORT, () => {
  console.log(`API server listening on http://localhost:${PORT}`);
});
