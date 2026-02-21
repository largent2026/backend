const mongoose = require('mongoose');
const { Order, Cart, Product, Payment, Coupon, Shipment, Tracking, OrderReturn } = require('../models');
const ApiError = require('../utils/ApiError');
const cartService = require('./cartService');
const paymentService = require('./payment');
const { getShippingCost } = require('../constants/shipping');
const { sendOrderStatusChange } = require('./emailService');

async function generateOrderNumber() {
  const prefix = 'DY';
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = await Order.countDocuments({ createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } });
  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}-${date}-${seq}`;
}

function addressFromBody(body) {
  return {
    firstName: body.firstName,
    lastName: body.lastName,
    company: body.company,
    street: body.street,
    street2: body.street2,
    city: body.city,
    postalCode: body.postalCode,
    state: body.state,
    country: body.country || 'CH',
    phone: body.phone,
  };
}

async function createOrderFromCart(cartId, payload, userId = null, sessionId = null) {
  const cart = await cartService.getCartById(cartId, userId, sessionId);
  const { shippingAddress, shippingOptionId = 'standard', notes, guestEmail, guestFirstName, guestLastName } = payload;

  if (!cart.items?.length) throw new ApiError(400, 'Panier vide');

  const totals = cartService.getTotals(cart, shippingOptionId);
  const shippingCost = getShippingCost(shippingOptionId, totals.afterDiscount);

  const orderItems = totals.items.map((i) => ({
    product: new mongoose.Types.ObjectId(i.productId),
    variant: i.variantId || undefined,
    sku: i.sku,
    name: i.name,
    quantity: i.quantity,
    unitPrice: i.unitPrice,
    totalPrice: i.totalPrice,
    imageUrl: i.imageUrl,
  }));

  const orderNumber = await generateOrderNumber();
  const address = addressFromBody(shippingAddress);
  if (!address.firstName || !address.lastName || !address.street || !address.city || !address.postalCode || !address.phone) {
    throw new ApiError(400, 'Adresse de livraison incomplète');
  }

  const order = await Order.create({
    orderNumber,
    user: userId || undefined,
    guestEmail: guestEmail || undefined,
    guestFirstName: guestFirstName || undefined,
    guestLastName: guestLastName || undefined,
    items: orderItems,
    subtotal: totals.subtotal,
    shippingCost,
    tax: 0,
    discount: totals.discount,
    total: totals.total,
    currency: 'CHF',
    coupon: cart.coupon?._id,
    couponCode: totals.couponCode,
    status: 'pending',
    shippingAddress: address,
    notes: notes || undefined,
    statusHistory: [{ status: 'pending', at: new Date() }],
  });

  return order.toJSON();
}

async function getOrderById(orderId, userId = null) {
  const order = await Order.findById(orderId).lean();
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  if (userId && order.user?.toString() !== userId.toString()) throw new ApiError(403, 'Accès refusé');
  return order;
}

async function getOrderByOrderNumber(orderNumber, userId = null, guestEmail = null) {
  const order = await Order.findOne({ orderNumber: orderNumber.toUpperCase() }).lean();
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  if (userId && order.user?.toString() !== userId.toString()) throw new ApiError(403, 'Accès refusé');
  if (!userId && order.user) throw new ApiError(403, 'Accès refusé');
  if (!userId && order.guestEmail && guestEmail && order.guestEmail.toLowerCase() !== guestEmail.trim().toLowerCase()) {
    throw new ApiError(403, 'Accès refusé');
  }
  return order;
}

async function updateOrderStatus(orderId, status, note = null) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  order.status = status;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({ status, at: new Date(), note: note || undefined });
  await order.save();
  return order.toJSON();
}

async function updateOrderStatusAndNotify(orderId, status, note = null) {
  const order = await Order.findById(orderId).lean();
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  await updateOrderStatus(orderId, status, note);
  const toEmail = order.user
    ? (await require('../models').User.findById(order.user).select('email').lean())?.email
    : order.guestEmail;
  if (toEmail) await sendOrderStatusChange(order, status, toEmail).catch(() => {});
  return getOrderById(orderId);
}

async function listOrdersByUser(userId, options = {}) {
  const { limit = 20, page = 1 } = options;
  const skip = (Math.max(1, page) - 1) * limit;
  const [orders, total] = await Promise.all([
    Order.find({ user: userId }).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Order.countDocuments({ user: userId }),
  ]);
  return { orders, total, page: Math.max(1, page), limit, totalPages: Math.ceil(total / limit) };
}

async function getOrderWithShipments(orderIdOrOrderNumber, userId = null, guestEmail = null, options = {}) {
  const isAdmin = options.admin === true;
  let order;
  if (mongoose.Types.ObjectId.isValid(orderIdOrOrderNumber) && String(orderIdOrOrderNumber).length === 24) {
    order = await Order.findById(orderIdOrOrderNumber).lean();
  } else {
    order = await Order.findOne({ orderNumber: String(orderIdOrOrderNumber).toUpperCase() }).lean();
  }
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  if (!isAdmin) {
    if (userId && order.user?.toString() !== userId.toString()) throw new ApiError(403, 'Accès refusé');
    if (!userId && order.user) throw new ApiError(403, 'Accès refusé');
    if (!userId && order.guestEmail && guestEmail && order.guestEmail.toLowerCase() !== guestEmail.trim().toLowerCase()) {
      throw new ApiError(403, 'Accès refusé');
    }
  }
  const shipments = await Shipment.find({ order: order._id })
    .sort({ createdAt: -1 })
    .lean();
  const trackingIds = shipments.map((s) => s._id);
  const trackings = await Tracking.find({ shipment: { $in: trackingIds } }).lean();
  const trackingByShipment = {};
  trackings.forEach((t) => {
    trackingByShipment[t.shipment.toString()] = t;
  });
  const shipmentsWithTracking = shipments.map((s) => ({
    ...s,
    tracking: trackingByShipment[s._id.toString()] || null,
  }));
  return { ...order, shipments: shipmentsWithTracking };
}

async function addShipment(orderId, data) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  const { carrier, carrierService, trackingNumber, estimatedDeliveryAt } = data;
  const shipment = await Shipment.create({
    order: orderId,
    carrier: carrier || 'Standard',
    carrierService: carrierService || undefined,
    trackingNumber: trackingNumber || undefined,
    status: trackingNumber ? 'label_created' : 'pending',
    shippedAt: data.shippedAt ? new Date(data.shippedAt) : new Date(),
    estimatedDeliveryAt: estimatedDeliveryAt ? new Date(estimatedDeliveryAt) : undefined,
  });
  if (order.status === 'processing') {
    await updateOrderStatus(orderId, 'shipped', `Tracking: ${trackingNumber || shipment._id}`);
  }
  return shipment.toJSON();
}

async function cancelOrder(orderId) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  if (['cancelled', 'refunded'].includes(order.status)) throw new ApiError(400, 'Commande déjà annulée ou remboursée');
  await updateOrderStatus(orderId, 'cancelled', 'Annulation par l’admin');
  await incrementStockForOrder(orderId);
  return getOrderById(orderId);
}

async function incrementStockForOrder(orderId) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (product && typeof product.incrementStock === 'function') await product.incrementStock(item.quantity, item.variant);
  }
}

async function refundOrder(orderId, amount = null) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  if (order.status === 'refunded') throw new ApiError(400, 'Commande déjà remboursée');
  await paymentService.refundPayment(orderId, amount);
  await Payment.updateMany({ order: orderId }, { status: 'refunded', refundedAt: new Date(), refundAmount: amount ?? order.total });
  await updateOrderStatus(orderId, 'refunded', amount ? `Remboursement partiel: ${amount}` : 'Remboursement total');
  await incrementStockForOrder(orderId);
  return getOrderById(orderId);
}

async function generateReturnNumber() {
  const prefix = 'RET';
  const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const count = await OrderReturn.countDocuments({ createdAt: { $gte: new Date(new Date().setHours(0, 0, 0, 0)) } });
  const seq = String(count + 1).padStart(4, '0');
  return `${prefix}-${date}-${seq}`;
}

async function createReturn(orderId, data) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  const returnNumber = await generateReturnNumber();
  const ret = await OrderReturn.create({
    order: orderId,
    returnNumber,
    reason: data.reason,
    customerComment: data.customerComment,
    items: data.items || [],
  });
  return ret.toJSON();
}

async function listReturnsByOrder(orderId) {
  return OrderReturn.find({ order: orderId }).sort({ createdAt: -1 }).lean();
}

async function updateReturnStatus(returnId, status, adminNotes = null, refundAmount = null) {
  const ret = await OrderReturn.findByIdAndUpdate(
    returnId,
    {
      status,
      ...(adminNotes != null && { adminNotes }),
      ...(refundAmount != null && { refundAmount }),
      ...(status === 'refunded' && { refundedAt: new Date(), processedAt: new Date() }),
    },
    { new: true }
  );
  if (!ret) throw new ApiError(404, 'Retour non trouvé');
  return ret.toJSON();
}

async function decrementStockForOrder(orderId) {
  const order = await Order.findById(orderId);
  if (!order) throw new ApiError(404, 'Commande non trouvée');
  for (const item of order.items) {
    const product = await Product.findById(item.product);
    if (product) await product.decrementStock(item.quantity, item.variant);
  }
}

async function incrementCouponUsed(couponId) {
  if (!couponId) return;
  await Coupon.findByIdAndUpdate(couponId, { $inc: { usedCount: 1 } });
}

module.exports = {
  generateOrderNumber,
  createOrderFromCart,
  getOrderById,
  getOrderByOrderNumber,
  updateOrderStatus,
  updateOrderStatusAndNotify,
  decrementStockForOrder,
  incrementCouponUsed,
  listOrdersByUser,
  getOrderWithShipments,
  addShipment,
  cancelOrder,
  refundOrder,
  incrementStockForOrder,
  createReturn,
  listReturnsByOrder,
  updateReturnStatus,
  generateReturnNumber,
};
