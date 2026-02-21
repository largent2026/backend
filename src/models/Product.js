const mongoose = require('mongoose');

/**
 * Schéma multilingue
 */
const localizedSchema = {
  fr: String,
  en: String,
  de: String,
};

/**
 * Image produit
 */
const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: String,
    alt: localizedSchema,
    order: { type: Number, default: 0 },
  },
  { _id: true }
);

/**
 * Caractéristique dynamique (ex: Puissance: 300W, Couleur: Nickel)
 */
const characteristicSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    value: { type: mongoose.Schema.Types.Mixed, required: true },
  },
  { _id: true }
);

/**
 * Variante produit (ex: Dyson V11 - Nickel / Dyson V11 - Rouge)
 */
const variantSchema = new mongoose.Schema(
  {
    sku: { type: String, required: true },
    name: localizedSchema,
    attributes: {
      type: Map,
      of: String,
      default: {},
    },
    price: { type: Number, required: true },
    compareAtPrice: Number,
    stock: { type: Number, required: true, default: 0 },
    images: [productImageSchema],
    barcode: String,
  },
  { _id: true }
);

/**
 * Product - Produits Dyson reconditionnés
 */
const productSchema = new mongoose.Schema(
  {
    name: {
      type: localizedSchema,
      required: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: localizedSchema,
    shortDescription: localizedSchema,
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    images: {
      type: [productImageSchema],
      default: [],
    },
    characteristics: {
      type: [characteristicSchema],
      default: [],
    },
    variants: {
      type: [variantSchema],
      default: [],
    },
    price: { type: Number, required: true },
    compareAtPrice: Number,
    stock: { type: Number, default: 0 },
    sku: String,
    barcode: String,
    status: {
      type: String,
      enum: ['draft', 'active', 'archived'],
      default: 'draft',
    },
    isRefurbished: { type: Boolean, default: true },
    warrantyMonths: { type: Number, default: 12 },
    bulletPoints: {
      fr: [String],
      en: [String],
      de: [String],
    },
    seo: {
      metaTitle: localizedSchema,
      metaDescription: localizedSchema,
      canonicalUrl: localizedSchema,
      ogImage: String,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index (slug déjà indexé via unique: true dans le schéma)
productSchema.index({ category: 1 });
productSchema.index({ status: 1 });
productSchema.index({ 'name.fr': 'text', 'name.en': 'text', 'name.de': 'text', 'description.fr': 'text', 'description.en': 'text', 'description.de': 'text' });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });
productSchema.index({ 'variants.sku': 1 });

// Stock total = sum variants ou stock produit
productSchema.virtual('totalStock').get(function () {
  if (this.variants && this.variants.length > 0) {
    return this.variants.reduce((sum, v) => sum + (v.stock || 0), 0);
  }
  return this.stock || 0;
});

productSchema.virtual('inStock').get(function () {
  return this.totalStock > 0;
});

// Méthode : décrémenter stock
productSchema.methods.decrementStock = async function (quantity, variantId = null) {
  if (variantId && this.variants && this.variants.length > 0) {
    const variant = this.variants.id(variantId);
    if (variant && variant.stock >= quantity) {
      variant.stock -= quantity;
      return this.save();
    }
    throw new Error('Stock insuffisant pour cette variante');
  }
  if (this.stock >= quantity) {
    this.stock -= quantity;
    return this.save();
  }
  throw new Error('Stock insuffisant');
};

productSchema.methods.incrementStock = async function (quantity, variantId = null) {
  if (variantId && this.variants && this.variants.length > 0) {
    const variant = this.variants.id(variantId);
    if (variant) {
      variant.stock += quantity;
      return this.save();
    }
  }
  this.stock += quantity;
  return this.save();
};

module.exports = mongoose.model('Product', productSchema);
