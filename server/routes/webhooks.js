const express = require('express');
const payments = require('../services/payments');
const { markPaid } = require('../services/donations');
const Donation = require('../models/Donation');
const { asyncHandler } = require('../errors');

const router = express.Router();

// Raw body is required: signatures are computed over the exact bytes the gateway sent.
function handler(name) {
  return [
    express.raw({ type: '*/*', limit: '100kb' }),
    asyncHandler(async (req, res) => {
      const event = payments.get(name).parseWebhook(req.body, req.headers);
      if (event) {
        const donation = await Donation.findOne({ orderId: event.orderId });
        if (donation && donation.provider === name) {
          if (event.amountRupees !== undefined && Number(event.amountRupees) !== donation.amount) {
            console.error('Webhook amount mismatch for', donation._id);
          } else {
            await markPaid(donation._id, event.paymentId);
          }
        }
      }
      res.sendStatus(200);
    })
  ];
}

router.post('/razorpay', ...handler('razorpay'));
router.post('/cashfree', ...handler('cashfree'));

module.exports = router;
