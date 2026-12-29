const { mongoose } = require('../db');

const donorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    // Needed for 80G receipts. Treat as sensitive: never returned by public endpoints.
    pan: { type: String, uppercase: true, trim: true, default: '' },
    totalDonated: { type: Number, default: 0 },
    donationCount: { type: Number, default: 0 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Donor', donorSchema);
