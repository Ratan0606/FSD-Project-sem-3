const path = require('path');
const express = require('express');
const helmet = require('helmet');
const config = require('./config');
const { connect, mongoose } = require('./db');
const { notFound, errorHandler } = require('./errors');

const app = express();
app.set('trust proxy', 1); // correct client IPs behind Render/Heroku/nginx for rate limiting

app.use(helmet({
  crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' }, // gateway popups (UPI/netbanking)
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://checkout.razorpay.com', 'https://sdk.cashfree.com'],
      frameSrc: ['https://api.razorpay.com', 'https://checkout.razorpay.com', 'https://sdk.cashfree.com',
        'https://sandbox.cashfree.com', 'https://payments.cashfree.com'],
      connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com',
        'https://sdk.cashfree.com', 'https://api.cashfree.com', 'https://sandbox.cashfree.com'],
      imgSrc: ["'self'", 'data:', 'https:'],
      styleSrc: ["'self'", "'unsafe-inline'"],
      formAction: ["'self'", 'https://api.razorpay.com', 'https://sandbox.cashfree.com', 'https://payments.cashfree.com'],
      upgradeInsecureRequests: config.isProd ? [] : null
    }
  }
}));

// Webhooks need the raw body, so they are mounted before the JSON parser.
app.use('/api/webhooks', require('./routes/webhooks'));

app.use(express.json({ limit: '20kb' }));

app.get('/api/health', (req, res) => res.json({
  ok: true,
  provider: config.provider,
  database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected'
}));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/items', require('./routes/items'));
app.use('/api/campaigns', require('./routes/campaigns'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/donations', require('./routes/donations'));
app.use('/api/contact', require('./routes/contact'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', notFound);

app.use((req, res, next) => {
  res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.set('Pragma', 'no-cache');
  res.set('Expires', '0');
  next();
});

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
});

app.use(express.static(path.join(__dirname, '..', 'public')));
app.use(errorHandler);

connect()
  .then(() => app.listen(config.port, () => {
    console.log(`PFESD running at ${config.baseUrl} (payments: ${config.provider})`);
  }))
  .catch((err) => {
    console.error('Failed to start:', err.message);
    process.exit(1);
  });
