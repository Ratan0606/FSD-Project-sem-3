require('dotenv').config();
const e = process.env;
const port = parseInt(e.PORT, 10) || 3000;

const config = {
  port,
  nodeEnv: e.NODE_ENV || 'development',
  mongoUri: e.MONGODB_URI || 'mongodb://127.0.0.1:27017/pfesd',
  baseUrl: (e.BASE_URL || `http://localhost:${port}`).replace(/\/$/, ''),
  provider: (e.PAYMENT_PROVIDER || 'mock').toLowerCase(),
  adminToken: e.ADMIN_TOKEN || '',
  minAmount: parseInt(e.MIN_AMOUNT, 10) || 1,
  maxAmount: parseInt(e.MAX_AMOUNT, 10) || 1000000,
  razorpay: {
    keyId: e.RAZORPAY_KEY_ID || '',
    keySecret: e.RAZORPAY_KEY_SECRET || '',
    webhookSecret: e.RAZORPAY_WEBHOOK_SECRET || ''
  },
  cashfree: {
    appId: e.CASHFREE_APP_ID || '',
    secretKey: e.CASHFREE_SECRET_KEY || '',
    env: (e.CASHFREE_ENV || 'sandbox').toLowerCase()
  }
};

config.isProd = config.nodeEnv === 'production';

(function validate() {
  const p = config.provider;
  if (!['mock', 'razorpay', 'cashfree'].includes(p)) {
    throw new Error(`PAYMENT_PROVIDER must be mock, razorpay or cashfree (got "${p}")`);
  }
  if (p === 'mock' && config.isProd) {
    throw new Error('PAYMENT_PROVIDER=mock is not allowed when NODE_ENV=production');
  }
  if (p === 'razorpay' && !(config.razorpay.keyId && config.razorpay.keySecret)) {
    throw new Error('Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET');
  }
  if (p === 'cashfree' && !(config.cashfree.appId && config.cashfree.secretKey)) {
    throw new Error('Set CASHFREE_APP_ID and CASHFREE_SECRET_KEY');
  }
})();

module.exports = config;
