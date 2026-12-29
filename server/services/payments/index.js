const config = require('../../config');

// Providers load lazily so unused gateways never need their keys.
function get(name) {
  switch (name) {
    case 'razorpay': return require('./razorpay');
    case 'cashfree': return require('./cashfree');
    case 'mock': return require('./mock');
    default: throw new Error(`Unknown payment provider: ${name}`);
  }
}

module.exports = { get, active: () => get(config.provider) };
