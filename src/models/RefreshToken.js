const mongoose = require('mongoose');
const crypto = require('crypto');

/**
 * RefreshToken - Tokens de rafraîchissement (user ou admin)
 * Stockés en DB pour révocation au logout
 */
const refreshTokenSchema = new mongoose.Schema(
  {
    token: {
      type: String,
      required: true,
      unique: true,
    },
    type: {
      type: String,
      enum: ['user', 'admin'],
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Admin',
      default: null,
    },
    userAgent: String,
    ip: String,
    expiresAt: { type: Date, required: true },
    revokedAt: Date,
  },
  {
    timestamps: true,
  }
);

// token déjà indexé via unique: true dans le schéma
refreshTokenSchema.index({ user: 1, type: 1 });
refreshTokenSchema.index({ admin: 1, type: 1 });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

refreshTokenSchema.statics.createToken = async function (subjectId, type, meta = {}) {
  const token = crypto.randomBytes(64).toString('hex');
  const expiresIn = process.env.JWT_REFRESH_EXPIRES_IN || '7d';
  const match = expiresIn.match(/^(\d+)([dhm])$/);
  const value = match ? parseInt(match[1], 10) : 7;
  const unit = match ? match[2] : 'd';
  const multipliers = { d: 86400000, h: 3600000, m: 60000 };
  const ms = value * (multipliers[unit] || multipliers.d);
  const expiresAt = new Date(Date.now() + ms);

  const doc = {
    token: crypto.createHash('sha256').update(token).digest('hex'),
    type,
    expiresAt,
    ...meta,
  };

  if (type === 'user') {
    doc.user = subjectId;
  } else {
    doc.admin = subjectId;
  }

  await this.create(doc);
  return { rawToken: token, expiresAt };
};

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);
