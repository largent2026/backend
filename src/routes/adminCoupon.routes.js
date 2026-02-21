const express = require('express');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { validateZod } = require('../middlewares/validateZod');
const adminCouponController = require('../controllers/adminCouponController');
const couponSchemas = require('../validators/schemas/coupon.schema');

const router = express.Router();

router.use(authAdmin, requirePermission(['coupons']));

router.get('/', adminCouponController.list);
router.get('/:id', adminCouponController.getById);
router.post('/', validateZod(couponSchemas.createCouponSchema), adminCouponController.create);
router.patch('/:id', validateZod(couponSchemas.updateCouponSchema), adminCouponController.update);
router.delete('/:id', adminCouponController.remove);

module.exports = router;
