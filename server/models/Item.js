const { mongoose } = require('../db');

const itemSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 60 },
  category: { type: String, required: true, enum: ['Food', 'Clothes', 'Household', 'Books', 'Other'] },
  quantity: { type: String, required: true, trim: true, maxlength: 40 },
  location: { type: String, required: true, trim: true, maxlength: 100 },
  expires: { type: Date, required: true },
  foodExpiresAt: { type: Date, default: null },
  contact: { type: String, required: true, trim: true, maxlength: 20 },
  description: { type: String, trim: true, maxlength: 240, default: '' },
  status: { type: String, enum: ['available', 'collected'], default: 'available', required: true }
}, { timestamps: true });

module.exports = mongoose.model('Item', itemSchema);
