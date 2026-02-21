const orderService = require('../services/orderService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** Liste des commandes (admin) */
const listOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20, status } = req.query;
  const { Order } = require('../models');
  const filter = status ? { status } : {};
  const skip = (Math.max(1, page) - 1) * limit;
  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)).lean(),
    Order.countDocuments(filter),
  ]);
  res.json({
    success: true,
    orders,
    pagination: { page: Number(page), limit: Number(limit), total, totalPages: Math.ceil(total / limit) },
  });
});

/** Détail commande admin (avec expéditions et retours) */
const getOrder = asyncHandler(async (req, res) => {
  const id = req.params.id;
  const order = await orderService.getOrderWithShipments(id, null, null, { admin: true });
  const returns = await orderService.listReturnsByOrder(order._id);
  res.json({ success: true, order: { ...order, returns } });
});

/** Mise à jour du statut + email client */
const updateStatus = asyncHandler(async (req, res) => {
  const orderId = req.params.id;
  const { status, note } = req.body;
  if (!status) throw new ApiError(400, 'status requis');
  const order = await orderService.updateOrderStatusAndNotify(orderId, status, note);
  res.json({ success: true, order });
});

/** Ajout d'un envoi / numéro de tracking */
const addShipment = asyncHandler(async (req, res) => {
  const orderId = req.params.id;
  const { carrier, carrierService, trackingNumber, estimatedDeliveryAt, shippedAt } = req.body;
  const shipment = await orderService.addShipment(orderId, {
    carrier,
    carrierService,
    trackingNumber,
    estimatedDeliveryAt,
    shippedAt,
  });
  res.status(201).json({ success: true, shipment });
});

/** Annulation commande */
const cancelOrder = asyncHandler(async (req, res) => {
  const orderId = req.params.id;
  const order = await orderService.cancelOrder(orderId);
  res.json({ success: true, order });
});

/** Remboursement */
const refundOrder = asyncHandler(async (req, res) => {
  const orderId = req.params.id;
  const amount = req.body.amount ? Number(req.body.amount) : null;
  const order = await orderService.refundOrder(orderId, amount);
  res.json({ success: true, order });
});

/** Liste des retours d'une commande */
const listReturns = asyncHandler(async (req, res) => {
  const orderId = req.params.id;
  const returns = await orderService.listReturnsByOrder(orderId);
  res.json({ success: true, returns });
});

/** Créer une demande de retour (admin peut créer au nom du client) */
const createReturn = asyncHandler(async (req, res) => {
  const orderId = req.params.id;
  const { reason, customerComment, items } = req.body;
  const ret = await orderService.createReturn(orderId, { reason, customerComment, items });
  res.status(201).json({ success: true, return: ret });
});

/** Mettre à jour le statut d'un retour */
const updateReturnStatus = asyncHandler(async (req, res) => {
  const returnId = req.params.returnId;
  const { status, adminNotes, refundAmount } = req.body;
  if (!status) throw new ApiError(400, 'status requis');
  const ret = await orderService.updateReturnStatus(returnId, status, adminNotes, refundAmount);
  res.json({ success: true, return: ret });
});

module.exports = {
  listOrders,
  getOrder,
  updateStatus,
  addShipment,
  cancelOrder,
  refundOrder,
  listReturns,
  createReturn,
  updateReturnStatus,
};
