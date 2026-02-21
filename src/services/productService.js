const { Product, Category, Review } = require('../models');
const ApiError = require('../utils/ApiError');

const DEFAULT_LOCALE = 'fr';
const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 12;
const SORT_OPTIONS = ['price_asc', 'price_desc', 'newest', 'popular'];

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
 * Liste produits (public) avec filtres, pagination, tri
 */
const listPublic = async (query = {}, locale = DEFAULT_LOCALE) => {
  const {
    page = DEFAULT_PAGE,
    limit = DEFAULT_LIMIT,
    sort = 'newest',
    category,
    minPrice,
    maxPrice,
    status = 'active',
    search,
  } = query;

  const filter = { status: status === 'active' ? 'active' : { $in: ['active', 'draft'] } };

  if (category) filter.category = category;
  if (minPrice != null || maxPrice != null) {
    filter.price = {};
    if (minPrice != null) filter.price.$gte = Number(minPrice);
    if (maxPrice != null) filter.price.$lte = Number(maxPrice);
  }
  if (search?.trim()) {
    filter.$text = { $search: search.trim() };
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(24, Math.max(1, parseInt(limit, 10)));
  const limitNum = Math.min(24, Math.max(1, parseInt(limit, 10)));

  let sortOption = { createdAt: -1 };
  if (SORT_OPTIONS.includes(sort)) {
    if (sort === 'price_asc') sortOption = { price: 1 };
    else if (sort === 'price_desc') sortOption = { price: -1 };
    else if (sort === 'newest') sortOption = { createdAt: -1 };
    else if (sort === 'popular') sortOption = { updatedAt: -1, createdAt: -1 };
  }

  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort(sortOption)
      .skip(skip)
      .limit(limitNum)
      .populate('category', 'name slug')
      .lean(),
    Product.countDocuments(filter),
  ]);

  const products = items.map((p) => ({
    ...p,
    name: getLocalized(p, locale, 'name'),
    shortDescription: getLocalized(p, locale, 'shortDescription'),
    categoryName: p.category ? getLocalized(p.category, locale, 'name') : null,
  }));

  return {
    products,
    pagination: {
      page: Math.ceil(skip / limitNum) + 1,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

/**
 * Détail produit par slug (public)
 */
const getBySlug = async (slug, locale = DEFAULT_LOCALE) => {
  const product = await Product.findOne({ slug, status: 'active' })
    .populate('category', 'name slug')
    .lean();
  if (!product) throw new ApiError(404, 'Produit non trouvé');

  return {
    ...product,
    name: getLocalized(product, locale, 'name'),
    description: getLocalized(product, locale, 'description'),
    shortDescription: getLocalized(product, locale, 'shortDescription'),
    categoryName: product.category ? getLocalized(product.category, locale, 'name') : null,
    totalStock: product.variants?.length
      ? product.variants.reduce((s, v) => s + (v.stock || 0), 0)
      : product.stock || 0,
    inStock:
      (product.variants?.length
        ? product.variants.reduce((s, v) => s + (v.stock || 0), 0)
        : product.stock || 0) > 0,
  };
};

/**
 * Produits similaires (même catégorie)
 */
const getSimilar = async (productId, categoryId, limit = 4, locale = DEFAULT_LOCALE) => {
  const items = await Product.find({
    _id: { $ne: productId },
    category: categoryId,
    status: 'active',
  })
    .limit(limit)
    .select('name slug price compareAtPrice images')
    .lean();

  return items.map((p) => ({
    ...p,
    name: getLocalized(p, locale, 'name'),
  }));
};

/**
 * Admin: liste tous produits
 */
const listAdmin = async (query = {}) => {
  const { page = 1, limit = 20, status, category } = query;
  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.max(1, parseInt(limit, 10));
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10)));

  const [items, total] = await Promise.all([
    Product.find(filter).sort({ updatedAt: -1 }).skip(skip).limit(limitNum).populate('category', 'name slug').lean(),
    Product.countDocuments(filter),
  ]);

  return {
    products: items,
    pagination: { page: Math.floor(skip / limitNum) + 1, limit: limitNum, total, totalPages: Math.ceil(total / limitNum) },
  };
};

/**
 * Admin: récupérer un produit par ID
 */
const getById = async (id) => {
  const product = await Product.findById(id).populate('category', 'name slug').lean();
  if (!product) throw new ApiError(404, 'Produit non trouvé');
  return product;
};

/**
 * Admin: créer produit
 */
const create = async (data) => {
  const slug = data.slug?.trim() || slugify(getLocalized(data, 'fr', 'name') || `product-${Date.now()}`);
  const existing = await Product.findOne({ slug });
  if (existing) throw new ApiError(409, 'Ce slug existe déjà');

  const product = await Product.create({
    ...data,
    slug: slug.toLowerCase(),
  });
  return product.toJSON();
};

/**
 * Admin: mettre à jour produit
 */
const update = async (id, data) => {
  const product = await Product.findById(id);
  if (!product) throw new ApiError(404, 'Produit non trouvé');

  if (data.slug?.trim() && data.slug !== product.slug) {
    const existing = await Product.findOne({ slug: data.slug.trim().toLowerCase() });
    if (existing) throw new ApiError(409, 'Ce slug existe déjà');
    product.slug = data.slug.trim().toLowerCase();
  }

  const allowed = [
    'name',
    'description',
    'shortDescription',
    'category',
    'images',
    'characteristics',
    'variants',
    'price',
    'compareAtPrice',
    'stock',
    'sku',
    'barcode',
    'status',
    'isRefurbished',
    'warrantyMonths',
    'bulletPoints',
    'seo',
  ];
  allowed.forEach((key) => {
    if (data[key] !== undefined) product[key] = data[key];
  });

  await product.save();
  return product.toJSON();
};

/**
 * Admin: supprimer produit
 */
const remove = async (id) => {
  const product = await Product.findByIdAndDelete(id);
  if (!product) throw new ApiError(404, 'Produit non trouvé');
  return { deleted: true };
};

/**
 * Admin: mise à jour stock (produit ou variante)
 */
const updateStock = async (id, payload) => {
  const product = await Product.findById(id);
  if (!product) throw new ApiError(404, 'Produit non trouvé');

  const { variantId, quantity } = payload;
  if (variantId && product.variants?.length) {
    const variant = product.variants.id(variantId);
    if (!variant) throw new ApiError(404, 'Variante non trouvée');
    variant.stock = Math.max(0, Number(quantity));
  } else {
    product.stock = Math.max(0, Number(quantity));
  }
  await product.save();
  return product.toJSON();
};

module.exports = {
  listPublic,
  getBySlug,
  getSimilar,
  listAdmin,
  getById,
  create,
  update,
  remove,
  updateStock,
  getLocalized,
  slugify,
};
