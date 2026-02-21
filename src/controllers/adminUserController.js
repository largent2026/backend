const userAdminService = require('../services/userAdminService');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const result = await userAdminService.list(req.query);
  res.json({ success: true, ...result });
});

const getById = asyncHandler(async (req, res) => {
  const user = await userAdminService.getById(req.params.id);
  res.json({ success: true, user });
});

const update = asyncHandler(async (req, res) => {
  const user = await userAdminService.update(req.params.id, req.body);
  res.json({ success: true, user });
});

const toggleActive = asyncHandler(async (req, res) => {
  const user = await userAdminService.toggleActive(req.params.id);
  res.json({ success: true, user });
});

module.exports = {
  list,
  getById,
  update,
  toggleActive,
};
