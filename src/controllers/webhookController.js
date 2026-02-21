const checkoutController = require('./checkoutController');
const { Payment } = require('../models');
const stripeService = require('../services/payment/stripeService');
const coinbaseService = require('../services/payment/coinbaseService');
const twintService = require('../services/payment/twintService');

// Stripe webhook: body raw pour signature
const stripeWebhook = async (req, res) => {
  const sig = req.headers['stripe-signature'];
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) return res.status(503).send('Webhook non configuré');

  let event;
  try {
    event = stripeService.constructWebhookEvent(req.body, sig, webhookSecret);
  } catch (err) {
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  if (event.type === 'payment_intent.succeeded') {
    const paymentIntent = event.data.object;
    const orderId = paymentIntent.metadata?.orderId;
    if (orderId) {
      try {
        await Payment.findOneAndUpdate(
          { order: orderId, providerPaymentId: paymentIntent.id },
          { status: 'completed', paidAt: new Date() },
          { new: true }
        );
        await checkoutController.onPaymentSuccess(orderId);
      } catch (e) {
        console.error('Stripe webhook onPaymentSuccess:', e);
      }
    }
  }

  res.json({ received: true });
};

// Coinbase Commerce webhook
const coinbaseWebhook = async (req, res) => {
  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  const sig = req.headers['x-cc-webhook-signature'];
  if (!coinbaseService.verifyWebhookSignature(rawBody, sig)) {
    return res.status(400).send('Invalid signature');
  }

  const event = typeof req.body === 'object' ? req.body : JSON.parse(rawBody);
  const type = event.event?.type;
  const chargeId = event.event?.data?.id;

  if (type === 'charge:confirmed' || type === 'charge:completed') {
    const payment = await Payment.findOne({ providerPaymentId: chargeId });
    if (payment?.order) {
      try {
        await Payment.findByIdAndUpdate(payment._id, { status: 'completed', paidAt: new Date() });
        await checkoutController.onPaymentSuccess(payment.order.toString());
      } catch (e) {
        console.error('Coinbase webhook onPaymentSuccess:', e);
      }
    }
  }

  res.json({ received: true });
};

// TWINT webhook (stub PSP): signature HMAC SHA256 hex sur le raw JSON stringifié
// Header: x-twint-signature
// Body example:
// { "eventType": "payment.paid", "orderId": "<mongoId>", "twintPaymentId": "twint_...", "amount": 123.45, "currency": "CHF" }
const twintWebhook = async (req, res) => {
  twintService.assertConfiguredForWebhook();

  const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
  const sig = req.headers['x-twint-signature'];
  if (!twintService.verifyWebhookSignature(rawBody, sig)) {
    return res.status(400).send('Invalid signature');
  }

  const event = typeof req.body === 'object' ? req.body : JSON.parse(rawBody);
  const type = event.eventType;
  const orderId = event.orderId;
  const twintPaymentId = event.twintPaymentId;

  if ((type === 'payment.paid' || type === 'payment.completed') && orderId) {
    try {
      if (twintPaymentId) {
        await Payment.findOneAndUpdate(
          { order: orderId, provider: 'twint', providerPaymentId: twintPaymentId },
          { status: 'completed', paidAt: new Date(), metadata: { ...event } },
          { upsert: false, new: true }
        );
      }
      await checkoutController.onPaymentSuccess(orderId);
    } catch (e) {
      console.error('TWINT webhook onPaymentSuccess:', e);
    }
  }

  res.json({ received: true });
};

module.exports = {
  stripeWebhook,
  coinbaseWebhook,
  twintWebhook,
};
