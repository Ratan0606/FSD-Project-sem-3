const { mongoose } = require('../db');

const sessionSchema = new mongoose.Schema({
  tokenHash: { type: String, required: true },
  expiresAt: { type: Date, required: true }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 50 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  phone: { type: String, trim: true, maxlength: 20, default: '' },
  area: { type: String, trim: true, maxlength: 100, default: '' },
  sessions: { type: [sessionSchema], select: false, default: [] }
}, { timestamps: true });

module.exports = mongoose.model('User', userSchema);
