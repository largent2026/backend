const mongoose = require('mongoose');

/**
 * Schéma multilingue (nom, description, etc.)
 */
const localizedSchema = {
  fr: String,
  en: String,
  de: String,
};

/**
 * Category - Catégories produits (arborescence)
 */
const categorySchema = new mongoose.Schema(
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
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
    },
    image: {
      url: String,
      alt: localizedSchema,
    },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    seo: {
      metaTitle: localizedSchema,
      metaDescription: localizedSchema,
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
categorySchema.index({ parent: 1 });
categorySchema.index({ isActive: 1, order: 1 });
categorySchema.index({ 'name.fr': 'text', 'name.en': 'text', 'name.de': 'text' });

// Virtual : enfants
categorySchema.virtual('children', {
  ref: 'Category',
  localField: '_id',
  foreignField: 'parent',
});

module.exports = mongoose.model('Category', categorySchema);
