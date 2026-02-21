const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { User, RefreshToken } = require('../models');
const ApiError = require('../utils/ApiError');
const config = require('../config');
const { sendVerificationEmail, sendPasswordResetEmail } = require('./emailService');

const generateAccessToken = (userId, type = 'user') => {
  return jwt.sign(
    { sub: userId, type },
    config.jwt.secret,
    { expiresIn: config.jwt.expiresIn }
  );
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, config.jwt.secret);
};

const createRefreshTokenCookie = (res, rawToken, maxAge) => {
  res.cookie('refreshToken', rawToken, {
    httpOnly: true,
    secure: config.env === 'production',
    sameSite: config.env === 'production' ? 'strict' : 'lax',
    maxAge: maxAge || 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/auth',
  });
};

const clearRefreshTokenCookie = (res) => {
  res.clearCookie('refreshToken', {
    httpOnly: true,
    path: '/api/v1/auth',
  });
};

/**
 * Inscription utilisateur
 */
const register = async (data, meta = {}) => {
  const { email, password, firstName, lastName, locale = 'fr' } = data;
  const existing = await User.findOne({ email: email.toLowerCase() });
  if (existing) throw new ApiError(400, 'Cet email est déjà utilisé');

  const passwordHash = await User.hashPassword(password);
  const user = await User.create({
    email: email.toLowerCase(),
    passwordHash,
    firstName,
    lastName,
    locale,
  });

  const verificationToken = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(verificationToken).digest('hex');
  await User.findByIdAndUpdate(user._id, {
    emailVerificationToken: hash,
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await sendVerificationEmail(user.email, verificationToken, locale);

  const accessToken = generateAccessToken(user._id, 'user');
  const { rawToken, expiresAt } = await RefreshToken.createToken(user._id, 'user', meta);

  return {
    user: user.toJSON(),
    accessToken,
    refreshToken: rawToken,
    expiresAt,
    expiresIn: config.jwt.expiresIn,
  };
};

/**
 * Login utilisateur
 */
const login = async (email, password, meta = {}) => {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash');
  if (!user) throw new ApiError(401, 'Email ou mot de passe incorrect');
  if (!user.isActive) throw new ApiError(403, 'Compte désactivé');

  const valid = await user.comparePassword(password);
  if (!valid) throw new ApiError(401, 'Email ou mot de passe incorrect');

  await User.findByIdAndUpdate(user._id, { lastLoginAt: new Date() });

  const accessToken = generateAccessToken(user._id, 'user');
  const { rawToken, expiresAt } = await RefreshToken.createToken(user._id, 'user', meta);

  user.passwordHash = undefined;

  return {
    user: user.toJSON(),
    accessToken,
    refreshToken: rawToken,
    expiresAt,
    expiresIn: config.jwt.expiresIn,
  };
};

/**
 * Refresh token utilisateur
 */
const refreshTokens = async (rawToken, meta = {}) => {
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const tokenDoc = await RefreshToken.findOne({
    token: hash,
    type: 'user',
    revokedAt: null,
    expiresAt: { $gt: new Date() },
  }).populate('user');

  if (!tokenDoc) throw new ApiError(401, 'Refresh token invalide ou expiré');

  const user = tokenDoc.user;
  if (!user || !user.isActive) throw new ApiError(401, 'Utilisateur invalide');

  await RefreshToken.updateOne({ _id: tokenDoc._id }, { revokedAt: new Date() });

  const accessToken = generateAccessToken(user._id, 'user');
  const { rawToken: newRawToken, expiresAt } = await RefreshToken.createToken(user._id, 'user', meta);

  return {
    user: user.toJSON(),
    accessToken,
    refreshToken: newRawToken,
    expiresAt,
    expiresIn: config.jwt.expiresIn,
  };
};

/**
 * Logout utilisateur
 */
const logout = async (rawToken) => {
  if (!rawToken) return;
  const hash = crypto.createHash('sha256').update(rawToken).digest('hex');
  await RefreshToken.updateOne(
    { token: hash, type: 'user' },
    { revokedAt: new Date() }
  );
};

const logoutAll = async (userId) => {
  await RefreshToken.updateMany(
    { user: userId, type: 'user' },
    { revokedAt: new Date() }
  );
};

/**
 * Forgot password utilisateur
 */
const forgotPassword = async (email, locale = 'fr') => {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return; // Ne pas révéler si l'email existe

  const resetToken = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(resetToken).digest('hex');
  await User.findByIdAndUpdate(user._id, {
    passwordResetToken: hash,
    passwordResetExpires: new Date(Date.now() + 60 * 60 * 1000),
  });

  await sendPasswordResetEmail(user.email, resetToken, locale);
  return { message: 'Email envoyé si le compte existe' };
};

/**
 * Reset password utilisateur
 */
const resetPassword = async (token, newPassword) => {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    passwordResetToken: hash,
    passwordResetExpires: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) throw new ApiError(400, 'Token invalide ou expiré');

  const passwordHash = await User.hashPassword(newPassword);
  await User.findByIdAndUpdate(user._id, {
    passwordHash,
    passwordResetToken: null,
    passwordResetExpires: null,
  });

  await RefreshToken.updateMany({ user: user._id, type: 'user' }, { revokedAt: new Date() });

  return { message: 'Mot de passe réinitialisé' };
};

/**
 * Vérification email utilisateur
 */
const verifyEmail = async (token) => {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({
    emailVerificationToken: hash,
  }).select('+emailVerificationToken +emailVerificationExpires');

  if (!user) throw new ApiError(400, 'Token invalide');
  if (user.emailVerificationExpires && user.emailVerificationExpires < new Date()) {
    throw new ApiError(400, 'Token expiré');
  }

  await User.findByIdAndUpdate(user._id, {
    isEmailVerified: true,
    emailVerifiedAt: new Date(),
    emailVerificationToken: null,
    emailVerificationExpires: null,
  });

  return { message: 'Email vérifié' };
};

/**
 * Resend verification email
 */
const resendVerificationEmail = async (userId) => {
  const user = await User.findById(userId).select('+emailVerificationToken');
  if (!user) throw new ApiError(404, 'Utilisateur non trouvé');
  if (user.isEmailVerified) throw new ApiError(400, 'Email déjà vérifié');

  const verificationToken = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(verificationToken).digest('hex');
  await User.findByIdAndUpdate(user._id, {
    emailVerificationToken: hash,
    emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  await sendVerificationEmail(user.email, verificationToken, user.locale);
  return { message: 'Email envoyé' };
};

module.exports = {
  generateAccessToken,
  verifyAccessToken,
  createRefreshTokenCookie,
  clearRefreshTokenCookie,
  register,
  login,
  refreshTokens,
  logout,
  logoutAll,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerificationEmail,
};
