const crypto = require('crypto');
const config = require('../../config');
const { HttpError } = require('../../errors');
const { requestJson } = require('../http');

const { keyId, keySecret, webhookSecret } = config.razorpay;

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const hmacHex = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

module.exports = {
  name: 'razorpay',

  async createOrder({ donation, donor, campaign }) {
    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const order = await requestJson('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}` },
      body: {
        amount: donation.amount * 100, // paise
        currency: 'INR',
        receipt: String(donation._id),
        notes: { donationId: String(donation._id), campaign: campaign ? campaign.title : 'General fund' }
      }
    });
    return {
      orderId: order.id,
      checkout: {
        keyId,
        orderId: order.id,
        amount: order.amount,
        currency: order.currency,
        name: 'PFESD',
        description: campaign ? campaign.title : 'Contribution',
        prefill: { name: donor.name, email: donor.email, contact: donor.mobile }
      }
    };
  },

  // Checks the signature Razorpay Checkout hands back to the browser.
  async verify({ donation, payload }) {
    const paymentId = payload.razorpay_payment_id;
    const signature = payload.razorpay_signature;
    if (!paymentId || !signature) throw new HttpError(400, 'Missing payment details');
    const expected = hmacHex(keySecret, `${donation.orderId}|${paymentId}`);
    if (!safeEqual(expected, signature)) throw new HttpError(400, 'Payment verification failed');
    return { paid: true, paymentId };
  },

  parseWebhook(rawBody, headers) {
    if (!webhookSecret) throw new HttpError(503, 'Webhook secret not configured');
    const sig = headers['x-razorpay-signature'];
    if (!sig || !safeEqual(hmacHex(webhookSecret, rawBody), sig)) throw new HttpError(400, 'Bad signature');
    const event = JSON.parse(rawBody.toString('utf8'));
    if (!['payment.captured', 'order.paid'].includes(event.event)) return null;
    const p = event.payload && event.payload.payment && event.payload.payment.entity;
    if (!p) return null;
    return { orderId: p.order_id, paymentId: p.id, amountRupees: p.amount / 100 };
  }
};
