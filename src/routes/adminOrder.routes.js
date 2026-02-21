const express = require('express');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const adminOrderController = require('../controllers/adminOrderController');

const router = express.Router();

router.use(authAdmin, requirePermission(['orders']));

router.get('/', adminOrderController.listOrders);
router.get('/:id', adminOrderController.getOrder);
router.patch('/:id/status', adminOrderController.updateStatus);
router.post('/:id/shipments', adminOrderController.addShipment);
router.post('/:id/cancel', adminOrderController.cancelOrder);
router.post('/:id/refund', adminOrderController.refundOrder);
router.get('/:id/returns', adminOrderController.listReturns);
router.post('/:id/returns', adminOrderController.createReturn);
router.patch('/:id/returns/:returnId', adminOrderController.updateReturnStatus);

module.exports = router;
