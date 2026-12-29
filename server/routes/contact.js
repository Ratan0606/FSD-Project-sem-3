const express = require('express');
const rateLimit = require('express-rate-limit');
const Contact = require('../models/Contact');
const { asyncHandler, HttpError } = require('../errors');

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

router.post('/', limiter, asyncHandler(async (req, res) => {
  const b = req.body || {};
  const name = str(b.name), email = str(b.email), topic = str(b.topic) || 'Other', message = str(b.message);
  if (!name || !message) throw new HttpError(400, 'Name and message are required');
  if (!EMAIL.test(email)) throw new HttpError(400, 'Enter a valid email so we can reply');
  await Contact.create({ name, email, topic, message });
  res.status(201).json({ ok: true });
}));

module.exports = router;
