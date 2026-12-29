# PFESD website

Static frontend (HTML5 / CSS3 / JavaScript, hash routing) served by a Node.js + Express API, with MongoDB for donors, campaigns, donations, and ShareKind accounts/listings, and Razorpay or Cashfree for payments.

```
public/            frontend  (index.html, css/styles.css, js/app.js)
server/            backend   (Express, Mongoose models, payment providers)
```

## Run it locally (5 minutes)

1. Install Node 18+ and MongoDB (or run `docker compose up -d` to start MongoDB).
2. `npm install`
3. `cp .env.example .env` (the default `PAYMENT_PROVIDER=mock` needs no keys)
4. `npm run seed` adds 3 sample campaigns
5. `npm start`, then open http://localhost:3000

With the mock provider, clicking Contribute shows a "simulate payment" prompt so you can test the whole flow (donor saved, receipt number, campaign progress bar, impact stats) before getting gateway keys.

## Going live with real payments

Set `PAYMENT_PROVIDER` in `.env` and `NODE_ENV=production` (mock is refused in production).

**Razorpay**: add `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`. In Dashboard > Webhooks add `https://YOUR-DOMAIN/api/webhooks/razorpay`, events `payment.captured` and `order.paid`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`.

**Cashfree**: add `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, and `CASHFREE_ENV=sandbox` (or `production`). In Developers > Webhooks add `https://YOUR-DOMAIN/api/webhooks/cashfree` for the payment success event.

Payments are confirmed two ways, whichever arrives first: the browser calls `/api/donations/verify` (signature check for Razorpay, direct order lookup for Cashfree), and the gateway calls the webhook. Marking a donation paid is idempotent, so totals never double count. The site must be served over HTTPS in production.

## How the flow works

1. `POST /api/donations` validates input, upserts the donor (by email), creates a donation and a gateway order.
2. The browser opens the Razorpay / Cashfree payment window.
3. `POST /api/donations/verify` and/or the webhook mark it paid, assign a receipt number and update donor and campaign totals.

## API

Public: `GET /api/campaigns`, `GET /api/campaigns/:slug`, `GET /api/stats`, `POST /api/donations`, `POST /api/donations/verify`, `POST /api/contact`, `GET /api/health`.

ShareKind:

```
POST /api/auth/signup     {"name":"...","email":"...","password":"..."}
POST /api/auth/signin     {"email":"...","password":"..."}
GET  /api/auth/me         PUT /api/auth/me     (Bearer token)
POST /api/auth/signout    (Bearer token)
GET  /api/items           GET /api/items/mine  (Bearer token for /mine)
POST /api/items           PATCH /api/items/:id/status     DELETE /api/items/:id (Bearer token)
```

ShareKind passwords are hashed with Node.js `scrypt`; random bearer tokens are stored as hashes in MongoDB and expire after 30 days. Demo listings remain available in the browser if the API cannot be reached; account and listing changes require the API.

Admin (set `ADMIN_TOKEN`, send `Authorization: Bearer <token>`):

```
GET  /api/admin/donations?status=paid&limit=100
GET  /api/admin/donors        GET /api/admin/contacts        GET /api/admin/campaigns
POST /api/admin/campaigns     {"title":"...","description":"...","goalAmount":100000,"imageUrl":"https://..."}
PUT  /api/admin/campaigns/:id {"goalAmount":150000,"active":false}
```

## Things to do before launch

- Replace the sample campaigns (seed data) and fill the yellow `[placeholder]` text in `public/index.html` (mission, bank/UPI details, FAQs, contact info).
- PAN numbers are stored in MongoDB for 80G receipts. Use a database with access control and encryption at rest (MongoDB Atlas does this) and never expose `/api/admin` without a strong token.
- 80G / 10BE certificate generation is not automated: the admin donations list gives you the data to issue them.
- Foreign contributions (FCRA) are offline-only, as in the original design.
