const rateLimit = require('express-rate-limit');
const config = require('../config');

/**
 * Rate limit global API
 */
const apiLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  message: { success: false, message: 'Trop de requêtes, réessayez plus tard' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limit auth (login, register, forgot password) - protection brute force
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: config.rateLimit.authMax || 5,
  message: { success: false, message: 'Trop de tentatives, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true, // Ne pas compter les succès
});

/**
 * Rate limit password reset / forgot password
 */
const passwordResetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1h
  max: 3,
  message: { success: false, message: 'Trop de demandes, réessayez dans 1 heure' },
  standardHeaders: true,
  legacyHeaders: false,
});

/** Rate limit admin API (plus strict) */
const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.rateLimit.adminMax || 200,
  message: { success: false, message: 'Trop de requêtes admin' },
  standardHeaders: true,
  legacyHeaders: false,
});

/** Rate limit IA (assistant) - par IP */
const aiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.rateLimit.aiMax || 20,
  message: { success: false, message: 'Trop de requêtes vers l’assistant, réessayez dans quelques minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});

/** Rate limit formulaire contact - anti-spam */
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { success: false, message: 'Trop de messages envoyés, réessayez dans 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  apiLimiter,
  authLimiter,
  passwordResetLimiter,
  adminLimiter,
  aiLimiter,
  contactLimiter,
};
