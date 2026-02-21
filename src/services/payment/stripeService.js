const Stripe = require('stripe');
const ApiError = require('../../utils/ApiError');

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
const stripe = stripeSecretKey ? new Stripe(stripeSecretKey, { apiVersion: '2024-11-20.acacia' }) : null;

/**
 * Crée un PaymentIntent Stripe.
 *
 * options.installments?: { enabled: boolean; count?: number }
 *   → active la fonctionnalité "paiement en plusieurs fois" pour les cartes éligibles
 */
async function createPaymentIntent(orderId, amount, currency = 'CHF', metadata = {}, options = {}) {
  if (!stripe) throw new ApiError(503, 'Stripe non configuré');
  const amountCents = Math.round(amount * 100);
  if (amountCents < 50) throw new ApiError(400, 'Montant minimum 0.50');

  const basePayload = {
    amount: amountCents,
    currency: currency.toLowerCase(),
    automatic_payment_methods: { enabled: true },
    metadata: { orderId, ...metadata },
  };

  // Paiement en plusieurs fois (cartes bancaires éligibles)
  if (options.installments?.enabled) {
    const count = options.installments.count && Number.isFinite(options.installments.count)
      ? Math.max(2, Math.round(options.installments.count))
      : undefined;

    basePayload.payment_method_options = {
      card: {
        installments: {
          enabled: true,
          ...(count ? { plan: { type: 'fixed_count', count } } : {}),
        },
      },
    };
  }

  const paymentIntent = await stripe.paymentIntents.create(basePayload);

  return {
    clientSecret: paymentIntent.client_secret,
    paymentIntentId: paymentIntent.id,
  };
}

function constructWebhookEvent(payload, signature, webhookSecret) {
  if (!stripe) throw new ApiError(503, 'Stripe non configuré');
  return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
}

/**
 * Refund Stripe pour un PaymentIntent donné.
 * amount est optionnel (en devise, pas en cents).
 */
async function refundPaymentIntent(paymentIntentId, amount = null, reason = 'requested_by_customer') {
  if (!stripe) throw new ApiError(503, 'Stripe non configuré');
  if (!paymentIntentId) throw new ApiError(400, 'paymentIntentId requis pour refund');

  const payload = {
    payment_intent: paymentIntentId,
    reason,
  };

  if (amount != null) {
    const cents = Math.round(Number(amount) * 100);
    if (Number.isNaN(cents) || cents <= 0) throw new ApiError(400, 'Montant de refund invalide');
    payload.amount = cents;
  }

  const refund = await stripe.refunds.create(payload);
  return refund;
}

module.exports = {
  createPaymentIntent,
  constructWebhookEvent,
  refundPaymentIntent,
  stripe,
};
