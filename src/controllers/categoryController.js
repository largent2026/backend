const categoryService = require('../services/categoryService');
const cloudinaryService = require('../services/cloudinaryService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const locale = (req) => req.query.locale || req.body.locale || 'fr';

const listPublic = asyncHandler(async (req, res) => {
  const categories = await categoryService.listPublic(locale(req));
  res.json({ success: true, categories });
});

const listAdmin = asyncHandler(async (req, res) => {
  const categories = await categoryService.listAdmin();
  res.json({ success: true, categories });
});

const getById = asyncHandler(async (req, res) => {
  const category = await categoryService.getById(req.params.id);
  res.json({ success: true, category });
});

const getBySlug = asyncHandler(async (req, res) => {
  const category = await categoryService.getBySlug(req.params.slug, locale(req));
  res.json({ success: true, category });
});

const create = asyncHandler(async (req, res) => {
  const category = await categoryService.create(req.body);
  res.status(201).json({ success: true, category });
});

const update = asyncHandler(async (req, res) => {
  const category = await categoryService.update(req.params.id, req.body);
  res.json({ success: true, category });
});

const remove = asyncHandler(async (req, res) => {
  await categoryService.remove(req.params.id);
  res.json({ success: true, message: 'Catégorie supprimée' });
});

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file?.buffer) throw new ApiError(400, 'Aucun fichier');
  const result = await cloudinaryService.uploadFromBuffer(req.file.buffer, {
    folder: cloudinaryService.FOLDER_CATEGORIES,
  });
  res.json({
    success: true,
    image: { url: result.secure_url, publicId: result.public_id },
  });
});

module.exports = {
  listPublic,
  listAdmin,
  getById,
  getBySlug,
  create,
  update,
  remove,
  uploadImage,
};
