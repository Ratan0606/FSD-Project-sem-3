const express = require('express');
const Donation = require('../models/Donation');
const Donor = require('../models/Donor');
const Campaign = require('../models/Campaign');
const { asyncHandler } = require('../errors');

const router = express.Router();

router.get('/', asyncHandler(async (req, res) => {
  const [sum, contributors, campaigns] = await Promise.all([
    Donation.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
    Donor.countDocuments({ donationCount: { $gt: 0 } }),
    Campaign.countDocuments({ active: true })
  ]);
  res.json({ totalRaised: sum[0] ? sum[0].total : 0, contributors, campaigns });
}));

module.exports = router;
