/**
 * Middleware sécurité pour les routes IA
 * - Vérification clé API configurée (réponse 503 si non)
 * - Pas d'exposition de la clé au client
 */

const config = require('../config');
const ApiError = require('../utils/ApiError');

const requireGeminiConfigured = (req, res, next) => {
  if (!config.gemini?.apiKey) {
    return next(new ApiError(503, 'Service assistant temporairement indisponible'));
  }
  next();
};

module.exports = { requireGeminiConfigured };
