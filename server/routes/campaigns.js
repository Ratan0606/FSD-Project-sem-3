const express = require('express');
const Campaign = require('../models/Campaign');
const { asyncHandler, HttpError } = require('../errors');

const router = express.Router();
const publicFields = 'title slug description imageUrl goalAmount raisedAmount';

router.get('/', asyncHandler(async (req, res) => {
  const campaigns = await Campaign.find({ active: true }).select(publicFields).sort({ createdAt: 1 }).lean();
  res.json(campaigns);
}));

router.get('/:slug', asyncHandler(async (req, res) => {
  const c = await Campaign.findOne({ slug: req.params.slug, active: true }).select(publicFields).lean();
  if (!c) throw new HttpError(404, 'Campaign not found');
  res.json(c);
}));

module.exports = router;
