const reviewService = require('../services/reviewService');
const reviewReplyService = require('../services/reviewReply.service');
const asyncHandler = require('../utils/asyncHandler');

const locale = (req) => req.query.locale || req.body.locale || 'fr';

const listByProduct = asyncHandler(async (req, res) => {
  const result = await reviewService.listByProduct(req.params.productId, req.query, locale(req));
  res.json({ success: true, ...result });
});

const create = asyncHandler(async (req, res) => {
  const review = await reviewService.create(req.userId, req.body);
  res.status(201).json({ success: true, review });
});

const listAdmin = asyncHandler(async (req, res) => {
  const result = await reviewService.listAdmin(req.query);
  res.json({ success: true, ...result });
});

const setStatus = asyncHandler(async (req, res) => {
  const review = await reviewService.setStatus(req.params.id, req.body.status);
  res.json({ success: true, review });
});

const generateReply = asyncHandler(async (req, res) => {
  const localeParam = req.body?.locale || req.query.locale || 'fr';
  const result = await reviewReplyService.generateReply(req.params.id, localeParam);
  res.json({ success: true, reply: result.reply });
});

module.exports = {
  listByProduct,
  create,
  listAdmin,
  setStatus,
  generateReply,
};
