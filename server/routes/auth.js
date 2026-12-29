const crypto = require('crypto');
const { promisify } = require('util');
const express = require('express');
const rateLimit = require('express-rate-limit');
const User = require('../models/User');
const { HttpError, asyncHandler } = require('../errors');
const { authenticate, hashToken } = require('../middleware/auth');

const router = express.Router();
const scrypt = promisify(crypto.scrypt);
const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone,
    area: user.area
  };
}

async function makePasswordHash(password) {
  const salt = crypto.randomBytes(16);
  const derived = await scrypt(password, salt, 64);
  return salt.toString('hex') + ':' + derived.toString('hex');
}

async function verifyPassword(password, storedHash) {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const salt = Buffer.from(parts[0], 'hex');
  const expected = Buffer.from(parts[1], 'hex');
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = await scrypt(password, salt, expected.length);
  return crypto.timingSafeEqual(expected, actual);
}

function validateCredentials(body, needsName) {
  const { name, email, password } = body || {};
  if (typeof email !== 'string' || email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < 6 || password.length > 128) {
    throw new HttpError(400, 'Password must be between 6 and 128 characters.');
  }
  if (needsName && (typeof name !== 'string' || !name.trim() || name.trim().length > 50)) {
    throw new HttpError(400, 'Enter your name (up to 50 characters).');
  }
}

async function createSession(user) {
  const token = crypto.randomBytes(32).toString('base64url');
  user.sessions = user.sessions.filter((session) => session.expiresAt > new Date());
  user.sessions.push({
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SESSION_LIFETIME_MS)
  });
  await user.save();
  return token;
}

router.post('/signup', authLimiter, asyncHandler(async (req, res) => {
  validateCredentials(req.body, true);
  const email = req.body.email.trim().toLowerCase();
  if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists.');

  const user = await User.create({
    name: req.body.name.trim(),
    email,
    passwordHash: await makePasswordHash(req.body.password)
  });
  const token = await createSession(user);
  res.status(201).json({ token, user: publicUser(user) });
}));

router.post('/signin', authLimiter, asyncHandler(async (req, res) => {
  validateCredentials(req.body, false);
  const user = await User.findOne({ email: req.body.email.trim().toLowerCase() }).select('+passwordHash +sessions');
  if (!user || !(await verifyPassword(req.body.password, user.passwordHash))) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  const token = await createSession(user);
  res.json({ token, user: publicUser(user) });
}));

router.get('/me', authenticate, (req, res) => res.json({ user: publicUser(req.user) }));

router.put('/me', authenticate, asyncHandler(async (req, res) => {
  const { name, email, phone, area } = req.body || {};
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 50) {
    throw new HttpError(400, 'Enter your name (up to 50 characters).');
  }
  if (typeof email !== 'string' || email.trim().length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if ((phone != null && (typeof phone !== 'string' || phone.length > 20)) ||
      (area != null && (typeof area !== 'string' || area.length > 100))) {
    throw new HttpError(400, 'Phone or area is too long.');
  }

  const normalizedEmail = email.trim().toLowerCase();
  const duplicate = await User.exists({ email: normalizedEmail, _id: { $ne: req.user._id } });
  if (duplicate) throw new HttpError(409, 'An account with this email already exists.');
  req.user.name = name.trim();
  req.user.email = normalizedEmail;
  req.user.phone = (phone || '').trim();
  req.user.area = (area || '').trim();
  await req.user.save();
  res.json({ user: publicUser(req.user) });
}));

router.post('/signout', authenticate, asyncHandler(async (req, res) => {
  await User.updateOne(
    { _id: req.user._id },
    { $pull: { sessions: { tokenHash: req.sessionTokenHash } } }
  );
  res.json({ ok: true });
}));

module.exports = router;
