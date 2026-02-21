const mongoose = require('mongoose');

/**
 * Log des questions posées (pour stats "questions fréquentes").
 */
const faqLogSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    locale: { type: String, enum: ['fr', 'en', 'de'], required: true },
    matchedEntryId: { type: mongoose.Schema.Types.ObjectId, ref: 'FaqEntry', default: null },
    answeredByGemini: { type: Boolean, default: false },
  },
  { timestamps: true }
);

faqLogSchema.index({ createdAt: -1 });
faqLogSchema.index({ question: 1, locale: 1 });

module.exports = mongoose.model('FaqLog', faqLogSchema);
