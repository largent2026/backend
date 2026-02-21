const express = require('express');
const adminLegalController = require('../controllers/adminLegalController');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { adminLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();
router.use(adminLimiter, authAdmin, requirePermission(['products']));

router.get('/', adminLegalController.get);
router.patch('/', adminLegalController.update);

module.exports = router;
