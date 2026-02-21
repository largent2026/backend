const ApiError = require('../utils/ApiError');

const validateProductCreate = (req, res, next) => {
  const { name, category, price } = req.body;
  if (!name || (typeof name !== 'object' && !name.fr)) return next(new ApiError(400, 'Nom (name.fr) requis'));
  if (!category) return next(new ApiError(400, 'Catégorie requise'));
  if (price == null || isNaN(Number(price))) return next(new ApiError(400, 'Prix requis'));
  next();
};

const validateProductUpdate = (req, res, next) => {
  // Champs optionnels, au moins un corps
  if (!req.body || Object.keys(req.body).length === 0) return next(new ApiError(400, 'Aucune donnée à mettre à jour'));
  next();
};

const validateStock = (req, res, next) => {
  const { quantity } = req.body;
  if (quantity == null || isNaN(Number(quantity)) || Number(quantity) < 0)
    return next(new ApiError(400, 'Quantité invalide'));
  next();
};

const validateReviewCreate = (req, res, next) => {
  const { productId, rating } = req.body;
  if (!productId) return next(new ApiError(400, 'productId requis'));
  const r = Number(rating);
  if (isNaN(r) || r < 1 || r > 5) return next(new ApiError(400, 'Rating entre 1 et 5'));
  next();
};

const validateReviewStatus = (req, res, next) => {
  const { status } = req.body;
  if (!['approved', 'rejected'].includes(status)) return next(new ApiError(400, 'status: approved ou rejected'));
  next();
};

module.exports = {
  validateProductCreate,
  validateProductUpdate,
  validateStock,
  validateReviewCreate,
  validateReviewStatus,
};
