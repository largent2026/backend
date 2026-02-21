const faqService = require('../services/faq.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/**
 * GET /admin/faq
 * Liste des entrées FAQ (DB), avec pagination.
 */
const listEntries = asyncHandler(async (req, res) => {
  const page = parseInt(req.query.page, 10) || 1;
  const limit = Math.min(50, parseInt(req.query.limit, 10) || 20);
  const source = req.query.source || undefined;
  const result = await faqService.listEntries({ page, limit, source });
  res.json({ success: true, ...result });
});

/**
 * GET /admin/faq/frequent
 * Questions les plus fréquentes (agrégation des logs).
 */
const frequent = asyncHandler(async (req, res) => {
  const limit = Math.min(100, parseInt(req.query.limit, 10) || 30);
  const locale = req.query.locale || undefined;
  const list = await faqService.getFrequentQuestions(limit, locale);
  res.json({ success: true, questions: list });
});

/**
 * POST /admin/faq
 * Body: { question: { fr?, en?, de? }, answer: { fr?, en?, de? }, source?: 'admin'|'gemini' }
 */
const create = asyncHandler(async (req, res) => {
  const entry = await faqService.createEntry(req.body);
  res.status(201).json({ success: true, entry });
});

/**
 * PATCH /admin/faq/:id
 */
const update = asyncHandler(async (req, res) => {
  const entry = await faqService.updateEntry(req.params.id, req.body);
  res.json({ success: true, entry });
});

/**
 * DELETE /admin/faq/:id
 */
const remove = asyncHandler(async (req, res) => {
  await faqService.deleteEntry(req.params.id);
  res.json({ success: true, message: 'Entrée supprimée' });
});

/**
 * POST /admin/faq/:id/generate-answer
 * Body: { locale?: string }
 * Génère une réponse via Gemini à partir de la question de l'entrée.
 */
const generateAnswer = asyncHandler(async (req, res) => {
  const locale = req.body?.locale || 'fr';
  const result = await faqService.generateAnswerForEntry(req.params.id, locale);
  res.json({ success: true, ...result });
});

module.exports = {
  listEntries,
  frequent,
  create,
  update,
  remove,
  generateAnswer,
};
