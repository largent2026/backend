const ApiError = require('../utils/ApiError');
const config = require('../config');
const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Erreur serveur';

  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors).map((e) => e.message).join(', ');
  }

  if (err.name === 'MongoError' && err.code === 11000) {
    statusCode = 409;
    message = 'Cette ressource existe déjà';
  }

  if (config.env === 'production' && statusCode === 500) {
    message = 'Erreur serveur';
    logger.error(err.message, { stack: err.stack });
  } else if (config.env !== 'production') {
    logger.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(config.env !== 'production' && { stack: err.stack }),
  });
};

module.exports = errorHandler;
