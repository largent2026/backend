const mongoSanitize = require('mongo-sanitize');
const validator = require('validator');

/**
 * Sanitize NoSQL injection ($ and .)
 */
const sanitizeMongo = (req, res, next) => {
  if (req.body) req.body = mongoSanitize(req.body);
  if (req.query) req.query = mongoSanitize(req.query);
  if (req.params) req.params = mongoSanitize(req.params);
  next();
};

/**
 * Escape HTML entities in string (XSS) - for display contexts
 * Use on user-generated content before storing or outputting
 */
const escapeHtml = (str) => {
  if (str == null || typeof str !== 'string') return str;
  return validator.escape(str);
};

/**
 * Recursively sanitize strings in an object (escape HTML)
 * Use sparingly - Zod validation + mongo-sanitize is primary
 */
const sanitizeObjectStrings = (obj) => {
  if (obj == null) return obj;
  if (typeof obj === 'string') return escapeHtml(obj);
  if (Array.isArray(obj)) return obj.map(sanitizeObjectStrings);
  if (typeof obj === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(obj)) {
      out[k] = sanitizeObjectStrings(v);
    }
    return out;
  }
  return obj;
};

/**
 * Optional: sanitize req.body strings for XSS (on top of CSP)
 * Apply only to routes that store user-generated HTML/text
 */
const sanitizeBodyStrings = (req, res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeObjectStrings(req.body);
  }
  next();
};

module.exports = {
  sanitizeMongo,
  escapeHtml,
  sanitizeObjectStrings,
  sanitizeBodyStrings,
};
