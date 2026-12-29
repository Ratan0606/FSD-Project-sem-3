const crypto = require('crypto');
const User = require('../models/User');
const { HttpError, asyncHandler } = require('../errors');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.get('authorization') || '';
  const match = header.match(/^Bearer ([A-Za-z0-9_-]+)$/);
  if (!match) throw new HttpError(401, 'Please sign in to continue.');

  const tokenHash = hashToken(match[1]);
  const user = await User.findOne({
    sessions: { $elemMatch: { tokenHash, expiresAt: { $gt: new Date() } } }
  }).select('+sessions');
  if (!user) throw new HttpError(401, 'Your session has expired. Please sign in again.');

  req.user = user;
  req.sessionTokenHash = tokenHash;
  next();
});

module.exports = { authenticate, hashToken };
