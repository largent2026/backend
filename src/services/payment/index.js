const { stripeService } = require('./stripeService') ? require('./stripeService') : require('./stripeService'); // just to keep path hints
const stripeServiceReal = require('./stripeService');
const coinbaseService = require('./coinbaseService');
const twintService = require('./twintService');
const { Payment } = require('../../models');

const PROVIDERS = {
  stripe: stripeServiceReal,
  coinbase: coinbaseService,
  twint: twintService,
};

/**
 * Crée un paiement pour un provider donné.
 * options permet de passer des paramètres spécifiques (ex: installments Stripe).
 */
async function createPayment(provider, orderId, amount, currency = 'CHF', metadata = {}, options = {}) {
  const handler = PROVIDERS[provider];
  if (!handler) throw new Error(`Provider ${provider} non supporté`);

  if (provider === 'stripe') {
    return stripeServiceReal.createPaymentIntent(orderId, amount, currency, metadata, options);
  }
  if (provider === 'coinbase') {
    return coinbaseService.createCharge(orderId, amount, currency, metadata);
  }
  if (provider === 'twint') {
    return twintService.createPaymentRequest(orderId, amount, currency, metadata);
  }

  throw new Error(`Provider ${provider} non implémenté`);
}

/**
 * Refund d'un paiement existant à partir de l'id de commande.
 * - Pour Stripe: refund PaymentIntent partiel ou total.
 * - Pour les autres providers: à implémenter plus tard (erreur si tenté).
 */
async function refundPayment(orderId, amount = null, reason = 'requested_by_customer') {
  const payment = await Payment.findOne({ order: orderId }).sort({ createdAt: -1 }).lean();
  if (!payment) {
    throw new Error(`Aucun paiement trouvé pour la commande ${orderId}`);
  }

  if (payment.provider === 'stripe') {
    const stripe = require('./stripeService');
    const refund = await stripe.refundPaymentIntent(payment.providerPaymentId, amount ?? payment.amount, reason);
    return {
      provider: payment.provider,
      providerRefundId: refund.id,
      amount: refund.amount / 100,
      currency: refund.currency,
      raw: refund,
    };
  }

  // CoinBase Commerce refunds et TWINT refunds: dépendent de la config marchande.
  throw new Error(`Refund non implémenté pour le provider ${payment.provider}`);
}

module.exports = {
  createPayment,
  refundPayment,
  stripeService: stripeServiceReal,
  coinbaseService,
  PROVIDERS,
};
