const crypto = require('crypto');
const config = require('../../config');
const { HttpError } = require('../../errors');
const { requestJson } = require('../http');

const { appId, secretKey, env } = config.cashfree;
const mode = env === 'production' ? 'production' : 'sandbox';
const base = mode === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
const headers = () => ({ 'x-client-id': appId, 'x-client-secret': secretKey, 'x-api-version': '2023-08-01' });

module.exports = {
  name: 'cashfree',

  async createOrder({ donation, donor, campaign }) {
    const orderId = `PFESD_${donation._id}`;
    const order = await requestJson(`${base}/orders`, {
      method: 'POST',
      headers: headers(),
      body: {
        order_id: orderId,
        order_amount: donation.amount,
        order_currency: 'INR',
        order_note: campaign ? campaign.title : 'Contribution',
        customer_details: {
          customer_id: String(donor._id),
          customer_name: donor.name,
          customer_email: donor.email,
          customer_phone: donor.mobile
        }
      }
    });
    if (!order.payment_session_id) throw new HttpError(502, 'Payment gateway returned an invalid order');
    return { orderId, checkout: { paymentSessionId: order.payment_session_id, mode } };
  },

  // Asks Cashfree directly whether the order is paid (never trusts the browser).
  async verify({ donation }) {
    const order = await requestJson(`${base}/orders/${encodeURIComponent(donation.orderId)}`, { headers: headers() });
    const paid = order.order_status === 'PAID' && Number(order.order_amount) === donation.amount;
    return { paid, paymentId: String(order.cf_order_id || donation.orderId) };
  },

  parseWebhook(rawBody, hdrs) {
    const sig = hdrs['x-webhook-signature'];
    const ts = hdrs['x-webhook-timestamp'];
    if (!sig || !ts) throw new HttpError(400, 'Bad signature');
    const expected = crypto.createHmac('sha256', secretKey).update(ts + rawBody.toString('utf8')).digest('base64');
    const a = Buffer.from(expected);
    const b = Buffer.from(sig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) throw new HttpError(400, 'Bad signature');
    const event = JSON.parse(rawBody.toString('utf8'));
    if (event.type !== 'PAYMENT_SUCCESS_WEBHOOK') return null;
    const d = event.data || {};
    if (!d.order || !d.payment) return null;
    return {
      orderId: d.order.order_id,
      paymentId: String(d.payment.cf_payment_id),
      amountRupees: Number(d.payment.payment_amount)
    };
  }
};
