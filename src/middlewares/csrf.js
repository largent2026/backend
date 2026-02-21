const { doubleCsrf } = require('csrf-csrf');
const config = require('../config');
const ApiError = require('../utils/ApiError');

const {
  generateToken,
  doubleCsrfProtection,
} = doubleCsrf({
  getSecret: () => config.csrfSecret,
  getSessionIdentifier: (req) => req.ip || req.headers['user-agent'] || 'default',
  cookieName: config.env === 'production' ? '__Host-psifi.x-csrf-token' : 'csrf-token',
  cookieOptions: {
    sameSite: 'strict',
    path: '/',
    secure: config.env === 'production',
    httpOnly: true,
  },
  getTokenFromRequest: (req) => req.headers['x-csrf-token'] || req.body?._csrf,
  size: 64,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
});

/**
 * Middleware CSRF - protéger les mutations (POST, PUT, PATCH, DELETE)
 * Client doit envoyer X-CSRF-Token après avoir récupéré le token via GET /csrf-token
 */
const csrfProtection = (req, res, next) => {
  try {
    doubleCsrfProtection(req, res, next);
  } catch (err) {
    next(new ApiError(403, 'CSRF token invalide'));
  }
};

/**
 * Route handler pour obtenir le token CSRF
 */
const getCsrfTokenHandler = (req, res) => {
  const token = generateToken(req, res);
  res.json({ csrfToken: token });
};

module.exports = {
  csrfProtection,
  getCsrfTokenHandler,
  generateToken,
};
