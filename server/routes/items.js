const express = require('express');
const mongoose = require('mongoose');
const Item = require('../models/Item');
const { HttpError, asyncHandler } = require('../errors');
const { authenticate } = require('../middleware/auth');

const router = express.Router();
const categories = ['Food', 'Clothes', 'Household', 'Books', 'Other'];

function serialize(item) {
  return {
    id: item._id.toString(),
    ownerId: item.owner.toString(),
    title: item.title,
    category: item.category,
    quantity: item.quantity,
    location: item.location,
    expires: item.expires,
    foodExpiresAt: item.foodExpiresAt || null,
    contact: item.contact,
    description: item.description,
    status: item.status,
    createdAt: item.createdAt
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const items = await Item.find({ status: 'available', expires: { $gt: new Date() } })
    .sort({ createdAt: -1 }).lean();
  res.json(items.map(serialize));
}));

router.get('/mine', authenticate, asyncHandler(async (req, res) => {
  const items = await Item.find({ owner: req.user._id }).sort({ createdAt: -1 }).lean();
  res.json(items.map(serialize));
}));

router.post('/', authenticate, asyncHandler(async (req, res) => {
  const fields = ['title', 'category', 'quantity', 'location', 'expires', 'contact', 'description'];
  const body = req.body || {};
  for (const field of fields) {
    if (typeof body[field] !== 'string') throw new HttpError(400, 'Complete all required listing fields.');
  }
  const expires = new Date(body.expires);
  if (!Number.isFinite(expires.getTime()) || expires <= new Date()) {
    throw new HttpError(400, 'Please choose a future availability time.');
  }
  if (!categories.includes(body.category)) throw new HttpError(400, 'Choose a valid item category.');
  let foodExpiresAt = null;
  if (body.category === 'Food') {
    foodExpiresAt = new Date(body.foodExpiresAt);
    if (!body.foodExpiresAt || !Number.isFinite(foodExpiresAt.getTime()) || foodExpiresAt <= new Date()) {
      throw new HttpError(400, 'Food expiry must be a future date and time.');
    }
    if (expires > foodExpiresAt) {
      throw new HttpError(400, 'Pickup availability cannot go past the food expiry time.');
    }
  }
  const item = await Item.create({
    owner: req.user._id,
    title: body.title,
    category: body.category,
    quantity: body.quantity,
    location: body.location,
    expires,
    foodExpiresAt,
    contact: body.contact,
    description: body.description
  });
  res.status(201).json(serialize(item));
}));

router.patch('/:id/status', authenticate, asyncHandler(async (req, res) => {
  if (!['available', 'collected'].includes(req.body && req.body.status)) {
    throw new HttpError(400, 'Choose a valid listing status.');
  }
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Listing not found.');
  const item = await Item.findOneAndUpdate(
    { _id: req.params.id, owner: req.user._id },
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!item) throw new HttpError(404, 'Listing not found.');
  res.json(serialize(item));
}));

router.delete('/:id', authenticate, asyncHandler(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw new HttpError(404, 'Listing not found.');
  const item = await Item.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!item) throw new HttpError(404, 'Listing not found.');
  res.json({ ok: true });
}));

module.exports = router;
