const express = require('express');
const cartController = require('../controllers/cartController');
const { authOptional } = require('../middlewares/auth');

const router = express.Router();

router.use(authOptional);

router.get('/', cartController.getOrCreate);
router.post('/items', cartController.addItem);
router.patch('/items', cartController.updateItem);
router.delete('/items/:itemIndex', cartController.removeItem);
router.post('/coupon', cartController.applyCoupon);
router.delete('/coupon', cartController.removeCoupon);
router.get('/totals', cartController.getTotals);

module.exports = router;
