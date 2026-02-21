const cartService = require('../services/cartService');
const asyncHandler = require('../utils/asyncHandler');

function getCartId(req) {
  return req.body.cartId || req.query.cartId || req.params.cartId;
}

function getUserId(req) {
  return req.userId || null;
}

function getSessionId(req) {
  return req.headers['x-session-id'] || req.body.sessionId || req.query.sessionId || null;
}

const getOrCreate = asyncHandler(async (req, res) => {
  const userId = getUserId(req);
  const sessionId = getSessionId(req);
  const cart = await cartService.getOrCreateCart(userId, sessionId);
  const totals = cartService.getTotals(cart, null, req.query.locale || 'fr');
  res.json({
    success: true,
    cart: {
      _id: cart._id,
      items: cart.items,
      coupon: cart.coupon,
      ...totals,
    },
  });
});

const addItem = asyncHandler(async (req, res) => {
  const cartId = getCartId(req) || (await cartService.getOrCreateCart(getUserId(req), getSessionId(req)))._id;
  const { productId, quantity = 1, variantId } = req.body;
  if (!productId) return res.status(400).json({ success: false, message: 'productId requis' });
  const cart = await cartService.addItem(cartId, productId, quantity, variantId, getUserId(req), getSessionId(req));
  const totals = cartService.getTotals(cart, null, req.query.locale || 'fr');
  res.json({
    success: true,
    cart: { _id: cart._id, items: cart.items, coupon: cart.coupon, ...totals },
  });
});

const updateItem = asyncHandler(async (req, res) => {
  const cartId = getCartId(req);
  const { itemIndex, quantity } = req.body;
  if (cartId == null) return res.status(400).json({ success: false, message: 'cartId requis' });
  if (itemIndex == null) return res.status(400).json({ success: false, message: 'itemIndex requis' });
  const cart = await cartService.updateQuantity(cartId, parseInt(itemIndex, 10), quantity, getUserId(req), getSessionId(req));
  const totals = cartService.getTotals(cart, null, req.query.locale || 'fr');
  res.json({
    success: true,
    cart: { _id: cart._id, items: cart.items, coupon: cart.coupon, ...totals },
  });
});

const removeItem = asyncHandler(async (req, res) => {
  const cartId = getCartId(req);
  const itemIndex = parseInt(req.params.itemIndex, 10);
  if (cartId == null) return res.status(400).json({ success: false, message: 'cartId requis' });
  const cart = await cartService.removeItem(cartId, itemIndex, getUserId(req), getSessionId(req));
  const totals = cartService.getTotals(cart, null, req.query.locale || 'fr');
  res.json({
    success: true,
    cart: { _id: cart._id, items: cart.items, coupon: cart.coupon, ...totals },
  });
});

const applyCoupon = asyncHandler(async (req, res) => {
  const cartId = getCartId(req);
  const { code } = req.body;
  if (!cartId || !code) return res.status(400).json({ success: false, message: 'cartId et code requis' });
  const cart = await cartService.applyCoupon(cartId, code, getUserId(req), getSessionId(req));
  const totals = cartService.getTotals(cart, null, req.query.locale || 'fr');
  res.json({
    success: true,
    cart: { _id: cart._id, items: cart.items, coupon: cart.coupon, ...totals },
  });
});

const removeCoupon = asyncHandler(async (req, res) => {
  const cartId = getCartId(req);
  if (!cartId) return res.status(400).json({ success: false, message: 'cartId requis' });
  const cart = await cartService.removeCoupon(cartId, getUserId(req), getSessionId(req));
  const totals = cartService.getTotals(cart, null, req.query.locale || 'fr');
  res.json({
    success: true,
    cart: { _id: cart._id, items: cart.items, coupon: cart.coupon, ...totals },
  });
});

const getTotals = asyncHandler(async (req, res) => {
  const cartId = getCartId(req);
  const shippingOptionId = req.query.shippingOptionId || req.body.shippingOptionId;
  if (!cartId) return res.status(400).json({ success: false, message: 'cartId requis' });
  const cart = await cartService.getCartById(cartId, getUserId(req), getSessionId(req));
  const totals = cartService.getTotals(cart, shippingOptionId, req.query.locale || 'fr');
  res.json({ success: true, ...totals });
});

module.exports = {
  getOrCreate,
  addItem,
  updateItem,
  removeItem,
  applyCoupon,
  removeCoupon,
  getTotals,
};
