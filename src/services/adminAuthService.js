const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Admin, RefreshToken } = require('../models');
const ApiError = require('../utils/ApiError');
const config = require('../config');
const { sendPasswordResetEmail } = require('./emailService');

const generateAccessToken = (adminId, role = 'admin') => {
  return jwt.sign(
    { sub: adminId, type: 'admin', role },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, config.jwt.secret);
};

/**
 * Login admin
 */
const login = async (email, password, meta = {}) => {
  const admin = await Admin.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!admin) throw new ApiError(401, 'Identifiants incorrects');
  if (!admin.isActive) throw new ApiError(403, 'Compte désactivé');

  const valid = await admin.comparePassword(password);
  if (!valid) throw new ApiError(401, 'Identifiants incorrects');

  await Admin.findByIdAndUpdate(admin._id, { lastLoginAt: new Date() });

  const accessToken = generateAccessToken(admin._id, admin.role);
  const { rawToken, expiresAt } = await RefreshToken.createToken(admin._id, 'admin', meta);

  admin.passwordHash = undefined;

  return {
    admin: admin.toJSON(),
    accessToken,
    refreshToken: rawToken,
    expiresAt,
    expiresIn: config.jwt.expiresIn,
  };
};

/**
 * Refresh token admin
 */
const refreshTokens = async (rawToken, meta = {}) => {
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const tokenDoc = await RefreshToken.findOne({
    token: hash,
    type: 'admin',
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).populate('admin');

  if (!tokenDoc) throw new ApiError(401, 'Refresh token invalide ou expiré');

  const admin = tokenDoc.admin;
  if (!admin || !admin.isActive) throw new ApiError(401, 'Admin invalide');

  await RefreshToken.updateOne({ _id: tokenDoc._id }, { revokedAt: new Date() });

  const accessToken = generateAccessToken(admin._id, admin.role);
  const { rawToken: newRawToken, expiresAt } = await RefreshToken.createToken(admin._id, 'admin', meta);

  return {
    admin: admin.toJSON(),
    accessToken,
    refreshToken: newRawToken,
    expiresAt,
    expiresIn: config.jwt.expiresIn,
  };
};

/**
 * Logout admin
 */
const logout = async (rawToken) => {
  if (!rawToken) return;
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
  await RefreshToken.updateOne(
    { token: hash, type: 'admin' },
    { revokedAt: new Date() }
  );
};

/**
 * Forgot password admin
 */
const forgotPassword = async (email, locale = 'fr') => {
  const admin = await Admin.findOne({ email: email.toLowerCase() });
  if (!admin) return;

  const resetToken = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(resetToken).digest('hex');
  await Admin.findByIdAndUpdate(admin._id, {
    passwordResetToken: hash,
    passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
  }).select('+passwordResetToken +passwordResetExpires');

  await sendPasswordResetEmail(admin.email, resetToken, locale);
  return { message: 'Email envoyé si le compte existe' };
};

/**
 * Reset password admin
 */
const resetPassword = async (token, newPassword) => {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const admin = await Admin.findOne({
    passwordResetToken: hash,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!admin) throw new ApiError(400, 'Token invalide ou expiré');

  const passwordHash = await Admin.hashPassword(newPassword);
  await Admin.findByIdAndUpdate(admin._id, {
    passwordHash,
    passwordResetToken: null,
    passwordResetExpires: null,
  });

  await RefreshToken.updateMany({ admin: admin._id, type: 'admin' }, { revokedAt: new Date() });

  return { message: 'Mot de passe réinitialisé' };
};

module.exports = {
  generateAccessToken,
  verifyAccessToken,
  login,
  refreshTokens,
  logout,
  forgotPassword,
  resetPassword,
};
