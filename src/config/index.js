require('dotenv').config();

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT, 10) || 5000,
  apiVersion: process.env.API_VERSION || 'v1',

  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',

  jwt: {
    secret: process.env.JWT_SECRET || 'dev-secret-change-in-production',
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'dev-refresh-secret-change-in-production',
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d',
  },

  rateLimit: {
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
    max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
    authMax: parseInt(process.env.RATE_LIMIT_AUTH_MAX, 10) || 5,
    adminMax: parseInt(process.env.RATE_LIMIT_ADMIN_MAX, 10) || 200,
    aiMax: parseInt(process.env.RATE_LIMIT_AI_MAX, 10) || 20,
  },

  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS, 10) || 12,
  csrfSecret: process.env.CSRF_SECRET || 'csrf-secret-change-in-production',

  stripeSecretKey: process.env.STRIPE_SECRET_KEY,
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET,

  gemini: {
    apiKey: process.env.GEMINI_API_KEY,
    timeoutMs: parseInt(process.env.GEMINI_TIMEOUT_MS, 10) || 25000,
    model: process.env.GEMINI_MODEL || 'gemini-1.5-flash',
  },
};
