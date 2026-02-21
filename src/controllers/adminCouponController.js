const couponService = require('../services/couponService');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const result = await couponService.list(req.query);
  res.json({ success: true, ...result });
});

const getById = asyncHandler(async (req, res) => {
  const coupon = await couponService.getById(req.params.id);
  res.json({ success: true, coupon });
});

const create = asyncHandler(async (req, res) => {
  const coupon = await couponService.create(req.body);
  res.status(201).json({ success: true, coupon });
});

const update = asyncHandler(async (req, res) => {
  const coupon = await couponService.update(req.params.id, req.body);
  res.json({ success: true, coupon });
});

const remove = asyncHandler(async (req, res) => {
  await couponService.remove(req.params.id);
  res.json({ success: true, message: 'Coupon supprimé' });
});

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
