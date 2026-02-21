const express = require('express');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const adminUserController = require('../controllers/adminUserController');

const router = express.Router();

router.use(authAdmin, requirePermission(['users']));

router.get('/', adminUserController.list);
router.get('/:id', adminUserController.getById);
router.patch('/:id', adminUserController.update);
router.post('/:id/toggle-active', adminUserController.toggleActive);

module.exports = router;
