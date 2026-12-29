const crypto = require('crypto');
const express = require('express');
const config = require('../config');
const Campaign = require('../models/Campaign');
const Donation = require('../models/Donation');
const Donor = require('../models/Donor');
const Contact = require('../models/Contact');
const { asyncHandler, HttpError } = require('../errors');

const router = express.Router();

router.use((req, res, next) => {
  if (!config.adminToken) return next(new HttpError(503, 'Admin API disabled: set ADMIN_TOKEN'));
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  const want = Buffer.from(config.adminToken);
  if (given.length !== want.length || !crypto.timingSafeEqual(given, want)) {
    return next(new HttpError(401, 'Unauthorized'));
  }
  next();
});

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
const limitOf = (req) => Math.min(parseInt(req.query.limit, 10) || 50, 200);

function campaignFields(b, creating) {
  const out = {};
  if (typeof b.title === 'string') out.title = b.title.trim();
  if (typeof b.description === 'string') out.description = b.description.trim();
  if (typeof b.imageUrl === 'string') out.imageUrl = b.imageUrl.trim();
  if (b.goalAmount !== undefined) out.goalAmount = Number(b.goalAmount);
  if (typeof b.active === 'boolean') out.active = b.active;
  if (creating) {
    if (!out.title || !(out.goalAmount > 0)) throw new HttpError(400, 'title and goalAmount are required');
    out.slug = slugify(typeof b.slug === 'string' && b.slug ? b.slug : out.title);
  }
  return out;
}

router.get('/campaigns', asyncHandler(async (req, res) => {
  res.json(await Campaign.find().sort({ createdAt: -1 }).lean());
}));

router.post('/campaigns', asyncHandler(async (req, res) => {
  res.status(201).json(await Campaign.create(campaignFields(req.body || {}, true)));
}));

router.put('/campaigns/:id', asyncHandler(async (req, res) => {
  const c = await Campaign.findByIdAndUpdate(req.params.id, { $set: campaignFields(req.body || {}, false) }, { new: true, runValidators: true });
  if (!c) throw new HttpError(404, 'Campaign not found');
  res.json(c);
}));

router.get('/donations', asyncHandler(async (req, res) => {
  const q = {};
  if (['created', 'paid', 'failed'].includes(req.query.status)) q.status = req.query.status;
  res.json(await Donation.find(q).sort({ createdAt: -1 }).limit(limitOf(req))
    .populate('donor', 'name email mobile pan').populate('campaign', 'title').lean());
}));

router.get('/donors', asyncHandler(async (req, res) => {
  res.json(await Donor.find().sort({ totalDonated: -1 }).limit(limitOf(req)).lean());
}));

router.get('/contacts', asyncHandler(async (req, res) => {
  res.json(await Contact.find().sort({ createdAt: -1 }).limit(limitOf(req)).lean());
}));

module.exports = router;
