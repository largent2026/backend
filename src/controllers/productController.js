const productService = require('../services/productService');
const productSearchService = require('../services/productSearch.service');
const cloudinaryService = require('../services/cloudinaryService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const locale = (req) => req.query.locale || req.body.locale || 'fr';

// ---------- Public ----------

const listPublic = asyncHandler(async (req, res) => {
  const { page, limit, sort, category, minPrice, maxPrice, search } = req.query;
  const result = await productService.listPublic(
    { page, limit, sort, category, minPrice, maxPrice, search, status: 'active' },
    locale(req)
  );
  res.json({ success: true, ...result });
});

/**
 * GET /products/search?q=...&locale=fr&page=1&limit=12
 * Recherche pilotée par Gemini (intention → MongoDB). Cache + fallback recherche classique.
 */
const search = asyncHandler(async (req, res) => {
  const q = req.query.q;
  if (q === undefined || q === null) {
    const list = await productService.listPublic(
      { page: req.query.page || 1, limit: req.query.limit || 12, sort: req.query.sort || 'newest', status: 'active', locale: locale(req) },
      locale(req)
    );
    return res.json({ success: true, ...list });
  }
  const result = await productSearchService.search(String(q), {
    locale: locale(req),
    page: req.query.page,
    limit: req.query.limit,
    sort: req.query.sort,
  });
  res.json({ success: true, ...result });
});

const getBySlug = asyncHandler(async (req, res) => {
  const product = await productService.getBySlug(req.params.slug, locale(req));
  res.json({ success: true, product });
});

const getSimilar = asyncHandler(async (req, res) => {
  const { slug } = req.params;
  const product = await productService.getBySlug(slug, locale(req));
  const similar = await productService.getSimilar(product._id, product.category?._id, 4, locale(req));
  res.json({ success: true, products: similar });
});

// ---------- Admin ----------

const listAdmin = asyncHandler(async (req, res) => {
  const result = await productService.listAdmin(req.query);
  res.json({ success: true, ...result });
});

const getById = asyncHandler(async (req, res) => {
  const product = await productService.getById(req.params.id);
  res.json({ success: true, product });
});

const create = asyncHandler(async (req, res) => {
  const product = await productService.create(req.body);
  res.status(201).json({ success: true, product });
});

const update = asyncHandler(async (req, res) => {
  const product = await productService.update(req.params.id, req.body);
  res.json({ success: true, product });
});

const remove = asyncHandler(async (req, res) => {
  await productService.remove(req.params.id);
  res.json({ success: true, message: 'Produit supprimé' });
});

const updateStock = asyncHandler(async (req, res) => {
  const product = await productService.updateStock(req.params.id, req.body);
  res.json({ success: true, product });
});

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file?.buffer) throw new ApiError(400, 'Aucun fichier');
  const result = await cloudinaryService.uploadFromBuffer(req.file.buffer, {
    folder: cloudinaryService.FOLDER_PRODUCTS,
  });
  res.json({
    success: true,
    image: {
      url: result.secure_url,
      publicId: result.public_id,
    },
  });
});

module.exports = {
  listPublic,
  search,
  getBySlug,
  getSimilar,
  listAdmin,
  getById,
  create,
  update,
  remove,
  updateStock,
  uploadImage,
};
