const authService = require('../services/authService');
const asyncHandler = require('../utils/asyncHandler');

const getMeta = (req) => ({
  userAgent: req.headers['user-agent'],
  ip: req.ip || req.connection?.remoteAddress,
});

/**
 * Inscription utilisateur
 */
const register = asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, getMeta(req));

  authService.createRefreshTokenCookie(res, result.refreshToken, 7 * 24 * 60 * 60 * 1000);

  res.status(201).json({
    success: true,
    user: result.user,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
  });
});

/**
 * Login utilisateur
 */
const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.email, req.body.password, getMeta(req));

  authService.createRefreshTokenCookie(res, result.refreshToken, 7 * 24 * 60 * 60 * 1000);

  res.json({
    success: true,
    user: result.user,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
  });
});

/**
 * Refresh token utilisateur (cookie httpOnly)
 */
const refresh = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.refreshToken;
  if (!rawToken) return res.status(401).json({ success: false, message: 'Refresh token manquant' });

  const result = await authService.refreshTokens(rawToken, getMeta(req));

  authService.createRefreshTokenCookie(res, result.refreshToken, 7 * 24 * 60 * 60 * 1000);

  res.json({
    success: true,
    user: result.user,
    accessToken: result.accessToken,
    expiresIn: result.expiresIn,
  });
});

/**
 * Logout utilisateur
 */
const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.refreshToken;
  await authService.logout(rawToken);
  authService.clearRefreshTokenCookie(res);
  res.json({ success: true, message: 'Déconnecté' });
});

/**
 * Forgot password
 */
const forgotPassword = asyncHandler(async (req, res) => {
  const { email, locale } = req.body;
  await authService.forgotPassword(email, locale || 'fr');
  res.json({ success: true, message: 'Si cet email existe, un lien de réinitialisation a été envoyé' });
});

/**
 * Reset password
 */
const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  await authService.resetPassword(token, password);
  authService.clearRefreshTokenCookie(res);
  res.json({ success: true, message: 'Mot de passe réinitialisé' });
});

/**
 * Vérification email
 */
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;
  await authService.verifyEmail(token);
  res.json({ success: true, message: 'Email vérifié' });
});

/**
 * Renvoyer email de vérification (auth requise)
 */
const resendVerificationEmail = asyncHandler(async (req, res) => {
  await authService.resendVerificationEmail(req.userId);
  res.json({ success: true, message: 'Email envoyé' });
});

module.exports = {
  register,
  login,
  refresh,
  logout,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerificationEmail,
};
