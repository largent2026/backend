const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config');
const routes = require('./routes');
const { apiLimiter } = require('./middlewares/rateLimiter');
const { getCsrfTokenHandler } = require('./middlewares/csrf');
const { sanitizeMongo } = require('./middlewares/sanitize');
const requestLogger = require('./middlewares/requestLogger');
const errorHandler = require('./middlewares/errorHandler');
const notFound = require('./middlewares/notFound');
const webhookController = require('./controllers/webhookController');

const app = express();

// Stripe webhook: raw body (doit être avant express.json())
app.use(
  `/api/${config.apiVersion}/webhooks/stripe`,
  express.raw({ type: 'application/json' }),
  webhookController.stripeWebhook
);

// Helmet - headers sécurité renforcés
app.use(
  helmet({
    contentSecurityPolicy: config.env === 'production',
    crossOriginEmbedderPolicy: false,
    hsts: { maxAge: 31536000, includeSubDomains: true, preload: true },
    xssFilter: true,
    noSniff: true,
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

// CORS
app.use(
  cors({
    origin: config.frontendUrl,
    credentials: true,
  })
);

// Body parser
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Cookie parser (requis pour refresh token httpOnly)
app.use(cookieParser());

// Trust proxy (pour rate limit IP derrière reverse proxy)
app.set('trust proxy', 1);

// Logging requêtes
app.use(requestLogger);

// Sanitization NoSQL injection (avant routes)
app.use(sanitizeMongo);

// Rate limit global
app.use(apiLimiter);

// Route CSRF token (GET - pas de protection CSRF sur GET)
app.get('/api/v1/csrf-token', getCsrfTokenHandler);

// API routes
app.use(`/api/${config.apiVersion}`, routes);

// 404
app.use(notFound);

// Error handler
app.use(errorHandler);

module.exports = app;
