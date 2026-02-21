const express = require('express');
const checkoutController = require('../controllers/checkoutController');
const { authOptional } = require('../middlewares/auth');
const { validateZod } = require('../middlewares/validateZod');
const checkoutSchemas = require('../validators/schemas/checkout.schema');

const router = express.Router();

router.post('/order', authOptional, validateZod(checkoutSchemas.createOrderSchema), checkoutController.createOrder);
router.post('/payment', authOptional, validateZod(checkoutSchemas.createPaymentSchema), checkoutController.createPaymentIntent);
router.get('/order/:orderNumber', authOptional, checkoutController.getOrder);

module.exports = router;
