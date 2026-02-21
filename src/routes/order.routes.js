const express = require('express');
const { auth, authOptional } = require('../middlewares/auth');
const orderController = require('../controllers/orderController');

const router = express.Router();

router.get('/track', orderController.trackOrder);
router.get('/', auth, orderController.listMyOrders);
router.get('/:orderNumber', authOptional, orderController.getMyOrder);

module.exports = router;
