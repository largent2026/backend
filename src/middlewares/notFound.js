const ApiError = require('../utils/ApiError');

const notFound = (req, res, next) => {
  next(new ApiError(404, `Route non trouvée: ${req.originalUrl}`));
};

module.exports = notFound;
