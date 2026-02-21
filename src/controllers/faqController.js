const faqService = require('../services/faq.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/**
 * GET /faq?locale=fr
 * Liste la FAQ fusionnée (statique + DB) pour la locale.
 */
const list = asyncHandler(async (req, res) => {
  const locale = req.query.locale || 'fr';
  const faq = await faqService.getMergedFaq(locale);
  res.json({ success: true, faq });
});

/**
 * POST /faq/answer
 * Body: { question: string, locale?: string, saveAsLearned?: boolean }
 * Réponse FAQ ou Gemini, multilingue, naturelle.
 */
const answer = asyncHandler(async (req, res) => {
  const { question, locale = 'fr', saveAsLearned } = req.body || {};
  if (!question || typeof question !== 'string') {
    throw new ApiError(400, 'question requise');
  }
  const result = await faqService.getAnswer(question.trim(), locale, {
    saveAsLearned: Boolean(saveAsLearned),
  });
  res.json({ success: true, ...result });
});

module.exports = { list, answer };
