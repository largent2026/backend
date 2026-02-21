const productDescriptionService = require('../services/ai/productDescription.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/**
 * POST /ai/product-description
 * Body: { name?: { fr?, en?, de? }, categoryName?: string }
 * Admin only. Génère description, shortDescription, seo (metaTitle, metaDescription), bulletPoints en FR/EN/DE.
 */
const generate = asyncHandler(async (req, res) => {
  const { name, categoryName } = req.body || {};
  const content = await productDescriptionService.generateProductContent({
    name: name && typeof name === 'object' ? name : undefined,
    categoryName: typeof categoryName === 'string' ? categoryName.trim().slice(0, 200) : undefined,
  });
  res.json({ success: true, ...content });
});

module.exports = { generate };
