const { mongoose } = require('../db');

const contactSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, trim: true, lowercase: true, maxlength: 200, default: '' },
    topic: { type: String, trim: true, maxlength: 60, default: 'Other' },
    message: { type: String, required: true, trim: true, maxlength: 2000 }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Contact', contactSchema);
