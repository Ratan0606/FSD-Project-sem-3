const { mongoose } = require('../db');

const donationSchema = new mongoose.Schema(
  {
    donor: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true, index: true },
    campaign: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign', default: null, index: true },
    amount: { type: Number, required: true, min: 1 }, // whole rupees
    currency: { type: String, default: 'INR' },
    provider: { type: String, enum: ['mock', 'razorpay', 'cashfree'], required: true },
    orderId: { type: String, index: true, sparse: true },
    paymentId: { type: String, default: '' },
    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created', index: true },
    receiptNo: { type: String, default: '' },
    paidAt: { type: Date }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Donation', donationSchema);
