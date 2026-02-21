const express = require('express');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const dashboardController = require('../controllers/dashboardController');

const router = express.Router();

router.use(authAdmin, requirePermission(['orders']));

router.get('/stats', dashboardController.getStats);
router.get('/export', dashboardController.exportSales);
router.get('/insights', dashboardController.getInsights);

module.exports = router;
