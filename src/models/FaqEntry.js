const mongoose = require('mongoose');

const localizedSchema = {
  fr: String,
  en: String,
  de: String,
};

const FAQ_CATEGORIES = ['delivery', 'payment', 'warranty', 'products', 'returns'];

/**
 * FAQ dynamique : entrées ajoutées par admin, seed ou Gemini.
 * slug: identifiant URL-friendly (optionnel, peut être commun ou par langue).
 * order: ordre d'affichage (tri croissant).
 * seo: meta title/description optionnels par langue.
 */
const faqEntrySchema = new mongoose.Schema(
  {
    question: { type: localizedSchema, required: true },
    answer: { type: localizedSchema, required: true },
    category: { type: String, enum: FAQ_CATEGORIES, default: 'products' },
    slug: { type: String, default: '' },
    order: { type: Number, default: 0 },
    seo: {
      title: { type: localizedSchema },
      description: { type: localizedSchema },
    },
    source: { type: String, enum: ['static', 'gemini', 'admin', 'seed'], default: 'admin' },
    hitCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

faqEntrySchema.index({ 'question.fr': 'text', 'question.en': 'text', 'question.de': 'text' });
faqEntrySchema.index({ isActive: 1, category: 1, order: 1 });
faqEntrySchema.index({ slug: 1 }, { sparse: true });

module.exports = mongoose.model('FaqEntry', faqEntrySchema);
