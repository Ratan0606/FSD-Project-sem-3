// Local-only fake gateway so the full flow can be tested without keys.
const config = require('../../config');
const { HttpError } = require('../../errors');

module.exports = {
  name: 'mock',
  async createOrder({ donation }) {
    return { orderId: `mock_${donation._id}`, checkout: { note: 'Mock gateway (development only)' } };
  },
  async verify() {
    if (config.isProd) throw new HttpError(400, 'Mock payments are disabled in production');
    return { paid: true, paymentId: `mock_pay_${Date.now()}` };
  },
  parseWebhook() {
    return null;
  }
};
