/**
 * Validation des variables d'environnement au démarrage.
 * En production, des vars critiques doivent être définies ; sinon le serveur refuse de démarrer.
 */

const logger = require('../utils/logger');

const REQUIRED_IN_PRODUCTION = [
  'MONGODB_URI',
  'JWT_SECRET',
  'JWT_REFRESH_SECRET',
  'FRONTEND_URL',
];

const WARN_IF_MISSING = [
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'GEMINI_API_KEY',
  'CSRF_SECRET',
];

/**
 * Valide l'environnement. En production, exit(1) si une var requise manque.
 * En dev, log un avertissement pour les vars recommandées.
 */
function validateEnv() {
  const isProd = process.env.NODE_ENV === 'production';

  if (isProd) {
    const missing = REQUIRED_IN_PRODUCTION.filter((key) => !process.env[key]?.trim());
    if (missing.length > 0) {
      logger.error('Variables d\'environnement manquantes (obligatoires en production):', missing.join(', '));
      process.exit(1);
    }
  }

  const warnMissing = WARN_IF_MISSING.filter((key) => !process.env[key]?.trim());
  if (warnMissing.length > 0) {
    logger.warn('Variables optionnelles non définies (certaines fonctionnalités désactivées):', warnMissing.join(', '));
  }

  if (isProd && (process.env.JWT_SECRET === 'dev-secret-change-in-production' || process.env.JWT_REFRESH_SECRET === 'dev-refresh-secret-change-in-production')) {
    logger.error('JWT_SECRET ou JWT_REFRESH_SECRET ne doivent pas rester les valeurs par défaut en production.');
    process.exit(1);
  }
}

module.exports = { validateEnv };
