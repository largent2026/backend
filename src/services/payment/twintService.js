const crypto = require('crypto');
const ApiError = require('../../utils/ApiError');

async function createPaymentRequest(orderId, amount, currency = 'CHF', metadata = {}) {
  const merchantId = process.env.TWINT_MERCHANT_ID;
  const apiKey = process.env.TWINT_API_KEY;
  const apiBase = process.env.TWINT_API_BASE_URL; // URL de l’API officielle ou PSP

  if (!merchantId || !apiKey || !apiBase) {
    // Mode mock pour le dev sans API TWINT connectée.
    return {
      paymentUrl: `${process.env.FRONTEND_URL}/checkout/twint?orderId=${orderId}${metadata?.orderNumber ? `&orderNumber=${encodeURIComponent(metadata.orderNumber)}` : ''}`,
      twintPaymentId: `twint_mock_${orderId}`,
      message: 'TWINT non configuré: mode simulation',
    };
  }

  // Squelette appel API TWINT / PSP (adapter endpoint et payload selon la doc officielle).
  const body = {
    merchantId,
    orderId,
    amount: Number(amount),
    currency,
    reference: metadata?.orderNumber || orderId,
    successUrl: `${process.env.FRONTEND_URL}/checkout/success${metadata?.orderNumber ? `?orderNumber=${encodeURIComponent(metadata.orderNumber)}` : `?orderId=${orderId}`}`,
    cancelUrl: `${process.env.FRONTEND_URL}/checkout?cancel=1`,
    webhookUrl: `${process.env.FRONTEND_URL}/api/webhooks/twint-placeholder`,
  };

  const res = await fetch(`${apiBase}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Api-Key': apiKey,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(res.status, err.message || 'TWINT payment error');
  }

  const data = await res.json();

  return {
    paymentUrl: data.deeplinkUrl || data.qrUrl || `${process.env.FRONTEND_URL}/checkout/twint?orderId=${orderId}`,
    twintPaymentId: data.paymentId || `twint_${orderId}`,
    amount,
    currency,
  };
}

function verifyWebhookSignature(rawBody, signature) {
  const secret = process.env.TWINT_WEBHOOK_SECRET;
  if (!secret) return false;
  if (!signature || typeof signature !== 'string') return false;
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  if (signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature, 'utf8'), Buffer.from(expected, 'utf8'));
}

function assertConfiguredForWebhook() {
  if (!process.env.TWINT_WEBHOOK_SECRET) {
    throw new ApiError(503, 'TWINT webhook non configuré');
  }
}

module.exports = {
  createPaymentRequest,
  verifyWebhookSignature,
  assertConfiguredForWebhook,
};

