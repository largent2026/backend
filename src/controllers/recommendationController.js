const recommendationService = require('../services/recommendation.service');
const asyncHandler = require('../utils/asyncHandler');

/**
 * GET /recommendations?locale=fr&limit=12&recentProductIds=id1,id2&recentCategoryIds=id1
 * Optionnel : Authorization Bearer (userId) pour historique achats.
 */
const getRecommendations = asyncHandler(async (req, res) => {
  const locale = req.query.locale || 'fr';
  const limit = req.query.limit ? parseInt(req.query.limit, 10) : 12;
  const recentProductIds = req.query.recentProductIds
    ? req.query.recentProductIds.split(',').map((s) => s.trim()).filter(Boolean)
    : [];
  const recentCategoryIds = req.query.recentCategoryIds
    ? req.query.recentCategoryIds.split(',').map((s) => s.trim()).filter(Boolean)
    : [];

  const userId = req.userId || null;
  const products = await recommendationService.getRecommendations(
    userId,
    recentProductIds,
    recentCategoryIds,
    locale,
    limit
  );
  res.json({ success: true, products });
});

module.exports = { getRecommendations };
