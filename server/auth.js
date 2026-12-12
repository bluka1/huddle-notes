// Self-issued JWT auth. Tokens carry the user's token_version as `tv`;
// logging out bumps the version, which revokes every older token.
require('./lib/env');
const jwt = require('jsonwebtoken');
const db = require('./db');

const secret = () => process.env.JWT_SECRET || 'sprint-zero-dev-secret';

function issueToken(user) {
  return jwt.sign({ sub: user.id, tv: user.token_version }, secret(), { algorithm: 'HS256', expiresIn: '7d' });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, created_at: user.created_at };
}

function unauthorized(res) {
  return res.status(401).json({ error: 'unauthorized', message: 'Please log in.' });
}

// Express middleware. `allowQueryToken` is only turned on for the audio
// endpoint, because <audio src> cannot send an Authorization header.
function requireAuth({ allowQueryToken = false } = {}) {
  return (req, res, next) => {
    const header = req.get('authorization') || '';
    let token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    if (!token && allowQueryToken && typeof req.query.token === 'string') token = req.query.token;
    if (!token) return unauthorized(res);

    let payload;
    try {
      payload = jwt.verify(token, secret(), { algorithms: ['HS256'] });
    } catch {
      return unauthorized(res);
    }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub);
    if (!user || payload.tv !== user.token_version) return unauthorized(res);

    req.user = user;
    next();
  };
}

module.exports = { issueToken, publicUser, requireAuth };
