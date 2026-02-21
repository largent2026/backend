const { Category, Product } = require('../models');
const ApiError = require('../utils/ApiError');

const DEFAULT_LOCALE = 'fr';

const getLocalized = (obj, locale, key = 'name') => {
  if (!obj || !obj[key]) return null;
  return obj[key][locale] || obj[key].fr || obj[key].en || obj[key].de || Object.values(obj[key])[0];
};

const slugify = (text) =>
  String(text)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-');

/**
 * Liste catégories (public) actives
 */
const listPublic = async (locale = DEFAULT_LOCALE) => {
  const items = await Category.find({ isActive: true }).sort({ order: 1 }).lean();
  return items.map((c) => ({
    ...c,
    name: getLocalized(c, locale, 'name'),
    description: getLocalized(c, locale, 'description'),
  }));
};

/**
 * Liste catégories (admin) toutes
 */
const listAdmin = async () => {
  return Category.find({}).sort({ order: 1 }).lean();
};

/**
 * Admin: récupérer par ID
 */
const getById = async (id) => {
  const category = await Category.findById(id).lean();
  if (!category) throw new ApiError(404, 'Catégorie non trouvée');
  return category;
};

/**
 * Récupérer par slug
 */
const getBySlug = async (slug, locale = DEFAULT_LOCALE) => {
  const cat = await Category.findOne({ slug, isActive: true }).lean();
  if (!cat) throw new ApiError(404, 'Catégorie non trouvée');
  return {
    ...cat,
    name: getLocalized(cat, locale, 'name'),
    description: getLocalized(cat, locale, 'description'),
  };
};

/**
 * Admin: créer
 */
const create = async (data) => {
  const slug = data.slug?.trim() || slugify(getLocalized(data, 'fr', 'name') || `cat-${Date.now()}`);
  const existing = await Category.findOne({ slug });
  if (existing) throw new ApiError(409, 'Ce slug existe déjà');
  const category = await Category.create({ ...data, slug: slug.toLowerCase() });
  return category.toJSON();
};

/**
 * Admin: mettre à jour
 */
const update = async (id, data) => {
  const category = await Category.findById(id);
  if (!category) throw new ApiError(404, 'Catégorie non trouvée');
  if (data.slug?.trim() && data.slug !== category.slug) {
    const existing = await Category.findOne({ slug: data.slug.trim().toLowerCase() });
    if (existing) throw new ApiError(409, 'Ce slug existe déjà');
    category.slug = data.slug.trim().toLowerCase();
  }
  const allowed = ['name', 'description', 'parent', 'image', 'order', 'isActive', 'seo'];
  allowed.forEach((key) => {
    if (data[key] !== undefined) category[key] = data[key];
  });
  await category.save();
  return category.toJSON();
};

/**
 * Admin: supprimer
 */
const remove = async (id) => {
  const inUse = await Product.countDocuments({ category: id });
  if (inUse) throw new ApiError(400, 'Des produits utilisent cette catégorie');
  const category = await Category.findByIdAndDelete(id);
  if (!category) throw new ApiError(404, 'Catégorie non trouvée');
  return { deleted: true };
};

module.exports = {
  listPublic,
  listAdmin,
  getById,
  getBySlug,
  create,
  update,
  remove,
  getLocalized,
  slugify,
};
