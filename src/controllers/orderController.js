const orderService = require('../services/orderService');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

/** Liste des commandes de l'utilisateur connecté */
const listMyOrders = asyncHandler(async (req, res) => {
  const userId = req.userId;
  if (!userId) throw new ApiError(401, 'Authentification requise');
  const { page, limit } = req.query;
  const result = await orderService.listOrdersByUser(userId, { page, limit });
  res.json({ success: true, ...result });
});

/** Détail d'une commande (avec expéditions + tracking) - user connecté */
const getMyOrder = asyncHandler(async (req, res) => {
  const orderNumber = req.params.orderNumber;
  const userId = req.userId || null;
  const guestEmail = req.query.email || null;
  const order = await orderService.getOrderWithShipments(orderNumber, userId, guestEmail);
  res.json({ success: true, order });
});

/** Suivi commande invité : orderNumber + email en query */
const trackOrder = asyncHandler(async (req, res) => {
  const { orderNumber, email } = req.query;
  if (!orderNumber || !email) throw new ApiError(400, 'orderNumber et email requis');
  const order = await orderService.getOrderWithShipments(orderNumber, null, email);
  res.json({ success: true, order });
});

module.exports = {
  listMyOrders,
  getMyOrder,
  trackOrder,
};
