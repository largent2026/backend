const express = require('express');
const webhookController = require('../controllers/webhookController');

const router = express.Router();

// Stripe is mounted in app.js with raw body

// Coinbase: body can be JSON
router.post('/coinbase', webhookController.coinbaseWebhook);

// TWINT: body JSON
router.post('/twint', webhookController.twintWebhook);

module.exports = router;
