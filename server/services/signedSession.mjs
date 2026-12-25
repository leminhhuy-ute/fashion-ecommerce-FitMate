// Sign-in tokens that any server can check without having seen the sign-in.
// On Vercel every running copy of the server has its own database in /tmp, so a session saved by one copy is unknown
// to the others and people were signed out at random. With FITMATE_SESSION_SECRET set, the token itself carries the
// account and the expiry, signed. Without it, or with a short one, sessions live in the database only.
import crypto from 'node:crypto';

const SECRET = String(process.env.FITMATE_SESSION_SECRET || '');
const ENABLED = SECRET.length >= 32;
if (SECRET && !ENABLED) console.warn('FITMATE_SESSION_SECRET cần tối thiểu 32 ký tự nên chưa được dùng.');

// Tokens signed out on this server, kept until they would have expired anyway
const revoked = new Map();

// The password hash is part of the signature, so a new password ends the old tokens
function sign(user, expiresAt, nonce) {
  return crypto.createHmac('sha256', SECRET)
    .update(JSON.stringify(['session', user.id, expiresAt, nonce, user.passwordHash || ''])).digest('base64url');
}

/** A signed token for this account, or null when signing is off. */
export function signedToken(user, expiresAt) {
  if (!ENABLED) return null;
  const nonce = crypto.randomBytes(9).toString('base64url');
  return [Buffer.from(user.id).toString('base64url'), String(expiresAt), nonce, sign(user, String(expiresAt), nonce)].join('.');
}

/** The account a signed token belongs to, or null when it is wrong, expired, signed out or the account is locked. */
export function readSignedToken(token, users) {
  const parts = String(token || '').split('.');
  if (!ENABLED || parts.length !== 4 || revoked.has(token)) return null;
  const [id, expiresAt, nonce, signature] = parts;
  if (!(Number(expiresAt) > Date.now())) return null;
  const user = users.find((entry) => entry.id === Buffer.from(id, 'base64url').toString());
  if (!user || user.locked) return null;
  const given = Buffer.from(signature);
  const expected = Buffer.from(sign(user, expiresAt, nonce));
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? user : null;
}

/** Signs a token out on this server. Only valid tokens are kept, so nobody can fill the memory with made-up ones. */
export function revokeSignedToken(token, users) {
  if (!readSignedToken(token, users)) return;
  const now = Date.now();
  for (const [old, expiresAt] of revoked) if (expiresAt <= now) revoked.delete(old);
  revoked.set(token, Number(token.split('.')[1]));
}
