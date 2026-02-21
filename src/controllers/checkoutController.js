const { Payment } = require('../models');
const orderService = require('../services/orderService');
const paymentService = require('../services/payment');
const { sendOrderConfirmation } = require('../services/emailService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

const createOrder = asyncHandler(async (req, res) => {
  const cartId = req.body.cartId;
  const userId = req.userId || null;
  const sessionId = req.headers['x-session-id'] || req.body.sessionId;

  if (!cartId) throw new ApiError(400, 'cartId requis');

  const order = await orderService.createOrderFromCart(
    cartId,
    {
      shippingAddress: req.body.shippingAddress,
      shippingOptionId: req.body.shippingOptionId,
      notes: req.body.notes,
      guestEmail: req.body.guestEmail,
      guestFirstName: req.body.guestFirstName,
      guestLastName: req.body.guestLastName,
    },
    userId,
    sessionId
  );

  res.status(201).json({ success: true, order });
});

const createPaymentIntent = asyncHandler(async (req, res) => {
  const { orderId, provider } = req.body;
  if (!orderId || !provider) throw new ApiError(400, 'orderId et provider requis');

  const order = await orderService.getOrderById(orderId, req.userId || null);
  if (order.status !== 'pending') throw new ApiError(400, 'Commande déjà traitée');

  const result = await paymentService.createPayment(
    provider,
    orderId,
    order.total,
    order.currency || 'CHF',
    { orderNumber: order.orderNumber }
  );

  const providerPaymentId = result.paymentIntentId || result.chargeId || result.twintPaymentId;
  if (providerPaymentId) {
    await Payment.create({
      order: orderId,
      provider,
      providerPaymentId,
      status: 'pending',
      amount: order.total,
      currency: order.currency || 'CHF',
      metadata: result,
    });
  }

  res.json({ success: true, ...result });
});

const getOrder = asyncHandler(async (req, res) => {
  const orderNumber = req.params.orderNumber;
  const order = await orderService.getOrderByOrderNumber(orderNumber, req.userId || null);
  res.json({ success: true, order });
});

async function onPaymentSuccess(orderId) {
  const current = await orderService.getOrderById(orderId);
  if (current.status === 'paid') return; // idempotence (webhooks peuvent être rejoués)

  await orderService.updateOrderStatus(orderId, 'paid');
  await orderService.decrementStockForOrder(orderId);
  const order = await orderService.getOrderById(orderId);
  if (order.coupon) await orderService.incrementCouponUsed(order.coupon);
  const toEmail = order.user ? (await require('../models').User.findById(order.user).select('email').lean())?.email : order.guestEmail;
  if (toEmail) await sendOrderConfirmation(order, toEmail);
}

module.exports = {
  createOrder,
  createPaymentIntent,
  getOrder,
  onPaymentSuccess,
};
