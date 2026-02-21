const { Coupon } = require('../models');
const ApiError = require('../utils/ApiError');

const list = async (query = {}) => {
  const { page = 1, limit = 20, isActive, search } = query;
  const filter = {};
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true' || isActive === true;
  }
  if (search?.trim()) {
    filter.code = { $regex: search.trim(), $options: 'i' };
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(50, Math.max(1, parseInt(limit, 10)));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));

  const [coupons, total] = await Promise.all([
    Coupon.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    Coupon.countDocuments(filter),
  ]);

  return {
    coupons,
    pagination: {
      page: Math.floor(skip / limitNum) + 1,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

const getById = async (id) => {
  const coupon = await Coupon.findById(id).lean();
  if (!coupon) throw new ApiError(404, 'Coupon non trouvé');
  return coupon;
};

const create = async (data) => {
  const code = (data.code || '').toUpperCase().trim();
  const existing = await Coupon.findOne({ code });
  if (existing) throw new ApiError(400, `Le code ${code} existe déjà`);

  const coupon = await Coupon.create({
    code,
    type: data.type || 'percentage',
    value: Number(data.value) ?? 0,
    minOrderAmount: data.minOrderAmount != null ? Number(data.minOrderAmount) : 0,
    maxDiscountAmount: data.maxDiscountAmount != null ? Number(data.maxDiscountAmount) : undefined,
    maxUses: data.maxUses != null && data.maxUses !== '' ? Number(data.maxUses) : null,
    maxUsesPerUser: data.maxUsesPerUser != null ? Number(data.maxUsesPerUser) : 1,
    validFrom: data.validFrom ? new Date(data.validFrom) : new Date(),
    validTo: data.validTo ? new Date(data.validTo) : undefined,
    isActive: data.isActive !== false,
  });

  return coupon.toJSON();
};

const update = async (id, data) => {
  const coupon = await Coupon.findById(id);
  if (!coupon) throw new ApiError(404, 'Coupon non trouvé');

  const allowed = [
    'type',
    'value',
    'minOrderAmount',
    'maxDiscountAmount',
    'maxUses',
    'maxUsesPerUser',
    'validFrom',
    'validTo',
    'isActive',
  ];
  for (const k of allowed) {
    if (data[k] !== undefined) {
      if (['validFrom', 'validTo'].includes(k) && data[k]) coupon[k] = new Date(data[k]);
      else if (k === 'isActive') coupon[k] = Boolean(data[k]);
      else if (k === 'maxUses' && (data[k] === '' || data[k] == null)) coupon[k] = null;
      else coupon[k] = data[k];
    }
  }
  if (data.code && data.code.trim().toUpperCase() !== coupon.code) {
    const existing = await Coupon.findOne({ code: data.code.toUpperCase().trim() });
    if (existing) throw new ApiError(400, 'Ce code existe déjà');
    coupon.code = data.code.toUpperCase().trim();
  }

  await coupon.save();
  return coupon.toJSON();
};

const remove = async (id) => {
  const coupon = await Coupon.findByIdAndDelete(id);
  if (!coupon) throw new ApiError(404, 'Coupon non trouvé');
  return { deleted: true };
};

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
};
