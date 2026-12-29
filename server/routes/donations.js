const express = require('express');
const rateLimit = require('express-rate-limit');
const { isValidObjectId } = require('mongoose');
const config = require('../config');
const payments = require('../services/payments');
const { markPaid } = require('../services/donations');
const Donation = require('../models/Donation');
const Donor = require('../models/Donor');
const Campaign = require('../models/Campaign');
const { asyncHandler, HttpError } = require('../errors');

const router = express.Router();
const limiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const str = (v) => (typeof v === 'string' ? v.trim() : '');

function validate(b) {
  const errors = {};
  const amount = Number(b.amount);
  const name = str(b.name);
  const mobile = str(b.mobile);
  const email = str(b.email).toLowerCase();
  const pan = str(b.pan).toUpperCase();
  const campaignId = str(b.campaignId);

  if (!Number.isInteger(amount) || amount < config.minAmount || amount > config.maxAmount) {
    errors.amount = `Enter a whole-rupee amount between ₹${config.minAmount} and ₹${config.maxAmount.toLocaleString('en-IN')}`;
  }
  if (!name || name.length > 120) errors.name = 'Enter your full name';
  if (!/^[6-9]\d{9}$/.test(mobile)) errors.mobile = 'Enter a valid 10-digit Indian mobile number';
  if (!EMAIL.test(email)) errors.email = 'Enter a valid email';
  if (pan && !PAN.test(pan)) errors.pan = 'PAN must look like ABCDE1234F';
  if (campaignId && !isValidObjectId(campaignId)) errors.campaignId = 'Invalid campaign';
  if (b.consent !== true) errors.consent = 'Please confirm the declaration';

  if (Object.keys(errors).length) {
    throw new HttpError(400, Object.values(errors)[0], errors);
  }
  return { amount, name, mobile, email, pan, campaignId };
}

// Step 1: create donor + donation + gateway order
router.post('/', limiter, asyncHandler(async (req, res) => {
  const data = validate(req.body || {});

  let campaign = null;
  if (data.campaignId) {
    campaign = await Campaign.findOne({ _id: data.campaignId, active: true });
    if (!campaign) throw new HttpError(400, 'That campaign is not available');
  }

  const set = { name: data.name, mobile: data.mobile };
  if (data.pan) set.pan = data.pan;
  const donor = await Donor.findOneAndUpdate(
    { email: data.email },
    { $set: set },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const provider = payments.active();
  const donation = new Donation({
    donor: donor._id,
    campaign: campaign ? campaign._id : null,
    amount: data.amount,
    provider: provider.name
  });

  try {
    const order = await provider.createOrder({ donation, donor, campaign });
    donation.orderId = order.orderId;
    await donation.save();
    res.status(201).json({ donationId: donation._id, provider: provider.name, checkout: order.checkout });
  } catch (err) {
    donation.status = 'failed';
    await donation.save().catch(() => {});
    throw err;
  }
}));

// Step 2: confirm payment (never trusts the browser; verifies signature or asks the gateway)
router.post('/verify', limiter, asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (!isValidObjectId(body.donationId)) throw new HttpError(400, 'Invalid donation');
  let donation = await Donation.findById(body.donationId).populate('donor', 'name');
  if (!donation) throw new HttpError(404, 'Donation not found');

  if (donation.status !== 'paid') {
    const provider = payments.get(donation.provider);
    const result = await provider.verify({ donation, payload: body });
    if (result.paid) await markPaid(donation._id, result.paymentId);
    donation = await Donation.findById(donation._id).populate('donor', 'name');
  }

  res.json({
    status: donation.status,
    receiptNo: donation.receiptNo,
    amount: donation.amount,
    name: donation.donor ? donation.donor.name : ''
  });
}));

module.exports = router;
