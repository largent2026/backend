const { User } = require('../models');
const ApiError = require('../utils/ApiError');

const list = async (query = {}) => {
  const { page = 1, limit = 20, search, isActive } = query;
  const filter = {};
  if (isActive !== undefined && isActive !== '') {
    filter.isActive = isActive === 'true' || isActive === true;
  }
  if (search?.trim()) {
    const s = search.trim();
    filter.$or = [
      { email: { $regex: s, $options: 'i' } },
      { firstName: { $regex: s, $options: 'i' } },
      { lastName: { $regex: s, $options: 'i' } },
    ];
  }

  const skip = (Math.max(1, parseInt(page, 10)) - 1) * Math.min(50, Math.max(1, parseInt(limit, 10)));
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10)));

  const [users, total] = await Promise.all([
    User.find(filter)
      .select('-passwordHash')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limitNum)
      .lean(),
    User.countDocuments(filter),
  ]);

  return {
    users,
    pagination: {
      page: Math.floor(skip / limitNum) + 1,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum),
    },
  };
};

const getById = async (id) => {
  const user = await User.findById(id).select('-passwordHash').lean();
  if (!user) throw new ApiError(404, 'Utilisateur non trouvé');
  return user;
};

const update = async (id, data) => {
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, 'Utilisateur non trouvé');

  const allowed = ['firstName', 'lastName', 'locale', 'isActive', 'phone'];
  for (const k of allowed) {
    if (data[k] !== undefined) user[k] = data[k];
  }
  await user.save();
  return user.toJSON();
};

const toggleActive = async (id) => {
  const user = await User.findById(id);
  if (!user) throw new ApiError(404, 'Utilisateur non trouvé');
  user.isActive = !user.isActive;
  await user.save();
  return user.toJSON();
};

module.exports = {
  list,
  getById,
  update,
  toggleActive,
};
