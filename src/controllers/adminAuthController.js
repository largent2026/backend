const adminAuthService = require('../services/adminAuthService');
const asyncHandler = require('../utils/asyncHandler');

const getMeta = (req) => ({
  userAgent: req.headers['user-agent'],
  ip: req.ip || req.connection?.remoteAddress,
});

const createRefreshTokenCookie = (res, rawToken) => {
  const config = require('../config');
  res.cookie('adminRefreshToken', rawToken, {
    httpOnly: true,
    secure: config.env === 'production',
    sameSite: config.env === 'production' ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/api/v1/admin/auth',
  });
};

const clearRefreshTokenCookie = (res) => {
  res.clearCookie('adminRefreshToken', {
    httpOnly: true,
    path: '/api/v1/admin/auth',
  });
};

/**
 * Login admin
 */
const login = asyncHandler(async (req, res) => {
  const result = await adminAuthService.login(req.body.email, req.body.password, getMeta(req));

  createRefreshTokenCookie(res, result.refreshToken);

  res.json({
    success: true,
    admin: result.admin,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
  });
});

/**
 * Refresh token admin
 */
const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.adminRefreshToken;
  if (!rawToken) return res.status(401).json({ success: false, message: 'Refresh token manquant' });

  const result = await adminAuthService.refreshTokens(rawToken, getMeta(req));

  createRefreshTokenCookie(res, result.refreshToken);

  res.json({
    success: true,
    admin: result.admin,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
  });
});

/**
 * Logout admin
 */
const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.adminRefreshToken;
  await adminAuthService.logout(rawToken);
  clearRefreshTokenCookie(res);
  res.json({ success: true, message: 'Déconnecté' });
});

/**
 * Forgot password admin
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email, locale } = req.body;
  await adminAuthService.forgotPassword(email, locale || 'fr');
  res.json({ success: true, message: 'Si cet email existe, un lien de réinitialisation a été envoyé' });
});

/**
 * Reset password admin
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  await adminAuthService.resetPassword(token, password);
  clearRefreshTokenCookie(res);
  res.json({ success: true, message: 'Mot de passe réinitialisé' });
});

module.exports = {
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
};
