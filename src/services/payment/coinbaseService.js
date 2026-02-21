const ApiError = require('../../utils/ApiError');

const COINBASE_API = 'https://api.commerce.coinbase.com';

async function createCharge(orderId, amount, currency = 'CHF', metadata = {}) {
  const apiKey = process.env.COINBASE_COMMERCE_API_KEY;
  if (!apiKey) throw new ApiError(503, 'Coinbase Commerce non configuré');

  const orderNumber = metadata?.orderNumber;
  const redirectUrl = `${process.env.FRONTEND_URL}/checkout/success${orderNumber ? `?orderNumber=${encodeURIComponent(orderNumber)}` : `?orderId=${orderId}`}`;
  const cancelUrl = `${process.env.FRONTEND_URL}/checkout?cancel=1`;

  const res = await fetch(`${COINBASE_API}/charges`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CC-Api-Key': apiKey,
      'X-CC-Version': '2018-03-22',
    },
    body: JSON.stringify({
      name: `Commande ${orderNumber || orderId}`,
      description: `Paiement commande ${orderNumber || orderId}`,
      pricing_type: 'fixed_price',
      local_price: { amount: String(amount), currency },
      metadata: { orderId, ...metadata },
      redirect_url: redirectUrl,
      cancel_url: cancelUrl,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new ApiError(res.status, err.error?.message || 'Coinbase Commerce error');
  }

  const data = await res.json();
  return {
    chargeId: data.data?.id,
    hostedUrl: data.data?.hosted_url,
    expiresAt: data.data?.expires_at,
  };
}

function verifyWebhookSignature(payload, signature) {
  const crypto = require('crypto');
  const secret = process.env.COINBASE_WEBHOOK_SECRET;
  if (!secret) return false;
  const hmac = crypto.createHmac('sha256', secret);
  hmac.update(payload);
  const expected = hmac.digest('hex');
  return crypto.timingSafeEqual(Buffer.from(signature, 'utf8'), Buffer.from(expected, 'utf8'));
}

module.exports = {
  createCharge,
  verifyWebhookSignature,
};
