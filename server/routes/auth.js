// POST /auth/signup, POST /auth/login, GET /auth/me, POST /auth/logout
const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const db = require('../db');
const { issueToken, publicUser, requireAuth } = require('../auth');
const { nowIso } = require('../lib/time');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const invalid = (res, message) => res.status(400).json({ error: 'validation_error', message });

router.post('/signup', (req, res) => {
  const { name, email, password } = req.body || {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';

  if (!cleanName) return invalid(res, 'Please enter your name');
  if (!EMAIL_RE.test(cleanEmail)) return invalid(res, 'Please enter a valid email');
  if (typeof password !== 'string' || password.length < 8) return invalid(res, 'Password must be at least 8 characters');

  if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(cleanEmail)) {
    return res.status(409).json({ error: 'email_taken', message: 'An account with this email already exists' });
  }

  const user = {
    id: crypto.randomUUID(),
    name: cleanName,
    email: cleanEmail,
    password_hash: bcrypt.hashSync(password, 10),
    token_version: 0,
    created_at: nowIso(),
  };
  db.prepare(`INSERT INTO users (id, name, email, password_hash, token_version, created_at)
              VALUES (@id, @name, @email, @password_hash, @token_version, @created_at)`).run(user);

  res.status(201).json({ access_token: issueToken(user), user: publicUser(user) });
});

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const user = cleanEmail ? db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail) : null;

  if (!user || typeof password !== 'string' || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials', message: 'Invalid email or password' });
  }
  res.json({ access_token: issueToken(user), user: publicUser(user) });
});

router.get('/me', requireAuth(), (req, res) => {
  res.json({ user: publicUser(req.user) });
});

// Revokes every token issued so far (on all devices) by bumping token_version.
router.post('/logout', requireAuth(), (req, res) => {
  db.prepare('UPDATE users SET token_version = token_version + 1 WHERE id = ?').run(req.user.id);
  res.status(204).end();
});

module.exports = router;
