const { Cart, Product, Coupon } = require('../models');
const ApiError = require('../utils/ApiError');
const { getShippingOptions, getShippingCost } = require('../constants/shipping');

async function getOrCreateCart(userId = null, sessionId = null) {
  if (userId) {
    let cart = await Cart.findOne({ user: userId }).populate('items.product').populate('coupon');
    if (cart) return cart;
    cart = await Cart.create({ user: userId });
    return cart.populate('items.product');
  }
  if (sessionId) {
    let cart = await Cart.findOne({ sessionId }).populate('items.product').populate('coupon');
    if (cart) return cart;
    cart = await Cart.create({ sessionId });
    return cart.populate('items.product');
  }
  const cart = await Cart.create({});
  return cart.populate('items.product');
}

async function getCartById(cartId, userId = null, sessionId = null) {
  const cart = await Cart.findById(cartId).populate('items.product').populate('coupon');
  if (!cart) throw new ApiError(404, 'Panier non trouvé');
  if (userId && cart.user?.toString() !== userId.toString()) throw new ApiError(403, 'Accès refusé');
  if (sessionId && cart.sessionId !== sessionId) throw new ApiError(403, 'Accès refusé');
  return cart;
}

async function addItem(cartId, productId, quantity = 1, variantId = null, userId = null, sessionId = null) {
  const cart = await getCartById(cartId, userId, sessionId);
  const product = await Product.findById(productId);
  if (!product || product.status !== 'active') throw new ApiError(404, 'Produit non disponible');

  const qty = Math.max(1, parseInt(quantity, 10));
  const totalStock = product.variants?.length
    ? product.variants.reduce((s, v) => s + (v.stock || 0), 0)
    : product.stock || 0;
  if (qty > totalStock) throw new ApiError(400, 'Stock insuffisant');

  const existing = cart.items.find(
    (i) => i.product._id.toString() === productId && (variantId ? i.variant?.toString() === variantId : !i.variant)
  );
  if (existing) {
    existing.quantity = Math.min(existing.quantity + qty, totalStock);
  } else {
    cart.items.push({ product: productId, variant: variantId || undefined, quantity: qty });
  }
  await cart.save();
  return cart.populate('items.product').populate('coupon');
}

async function updateQuantity(cartId, itemIndex, quantity, userId = null, sessionId = null) {
  const cart = await getCartById(cartId, userId, sessionId);
  const item = cart.items[itemIndex];
  if (!item) throw new ApiError(404, 'Ligne non trouvée');

  const qty = Math.max(0, parseInt(quantity, 10));
  if (qty === 0) {
    cart.items.splice(itemIndex, 1);
  } else {
    const product = await Product.findById(item.product);
    const maxStock = product?.variants?.length
      ? product.variants.reduce((s, v) => s + (v.stock || 0), 0)
      : product?.stock || 0;
    item.quantity = Math.min(qty, maxStock);
  }
  await cart.save();
  return cart.populate('items.product').populate('coupon');
}

async function removeItem(cartId, itemIndex, userId = null, sessionId = null) {
  return updateQuantity(cartId, itemIndex, 0, userId, sessionId);
}

function computeDiscount(coupon, subtotal, productIds = []) {
  if (!coupon || !coupon.isActive) return 0;
  const now = new Date();
  if (coupon.validFrom && now < coupon.validFrom) return 0;
  if (coupon.validTo && now > coupon.validTo) return 0;
  if (subtotal < (coupon.minOrderAmount || 0)) return 0;
  if (coupon.applicableProducts?.length && !productIds.some((id) => coupon.applicableProducts.some((p) => p.toString() === id))) {
    const applicable = productIds.filter((id) => coupon.applicableProducts.some((p) => p.toString() === id));
    if (applicable.length === 0) return 0;
  }

  let discount = 0;
  if (coupon.type === 'percentage') {
    discount = (subtotal * coupon.value) / 100;
  } else {
    discount = coupon.value;
  }
  if (coupon.maxDiscountAmount && discount > coupon.maxDiscountAmount) discount = coupon.maxDiscountAmount;
  return Math.round(discount * 100) / 100;
}

async function applyCoupon(cartId, code, userId = null, sessionId = null) {
  const cart = await getCartById(cartId, userId, sessionId);
  const coupon = await Coupon.findOne({ code: (code || '').toUpperCase().trim(), isActive: true });
  if (!coupon) throw new ApiError(400, 'Code promo invalide');

  const now = new Date();
  if (coupon.validFrom && now < coupon.validFrom) throw new ApiError(400, 'Code pas encore valide');
  if (coupon.validTo && now > coupon.validTo) throw new ApiError(400, 'Code expiré');
  if (coupon.maxUses != null && coupon.usedCount >= coupon.maxUses) throw new ApiError(400, 'Code épuisé');

  const subtotal = cart.items.reduce((sum, i) => {
    const p = i.product;
    const price = p?.variants?.length && i.variant ? p.variants.id(i.variant)?.price : p?.price;
    return sum + (price || 0) * (i.quantity || 0);
  }, 0);
  if (subtotal < (coupon.minOrderAmount || 0)) throw new ApiError(400, `Montant minimum: ${coupon.minOrderAmount}`);

  cart.coupon = coupon._id;
  await cart.save();
  return cart.populate('items.product').populate('coupon');
}

async function removeCoupon(cartId, userId = null, sessionId = null) {
  const cart = await getCartById(cartId, userId, sessionId);
  cart.coupon = undefined;
  await cart.save();
  return cart.populate('items.product').populate('coupon');
}

function getTotals(cart, shippingOptionId = null, locale = 'fr') {
  const items = (cart.items || []).map((i) => {
    const p = i.product;
    if (!p) return null;
    const price = p.variants?.length && i.variant ? (p.variants.id(i.variant)?.price ?? p.price) : p.price;
    const qty = i.quantity || 0;
    const lineTotal = (price || 0) * qty;
    const name = p.name?.[locale] || p.name?.fr || p.name?.en || p.name?.de || 'Produit';
    const imageUrl = p.images?.[0]?.url;
    const sku = p.variants?.length && i.variant ? (p.variants.id(i.variant)?.sku ?? p.sku) : p.sku;
    return {
      productId: p._id.toString(),
      variantId: i.variant,
      sku: sku || p._id.toString(),
      name,
      quantity: qty,
      unitPrice: price,
      totalPrice: lineTotal,
      imageUrl,
    };
  }).filter(Boolean);

  const subtotal = items.reduce((s, i) => s + i.totalPrice, 0);
  const productIds = items.map((i) => i.productId.toString());
  const discount = computeDiscount(cart.coupon, subtotal, productIds);
  const afterDiscount = Math.max(0, subtotal - discount);
  const shippingCost = getShippingCost(shippingOptionId || 'standard', afterDiscount);
  const total = Math.round((afterDiscount + shippingCost) * 100) / 100;

  const shippingOptions = getShippingOptions(afterDiscount);

  return {
    items,
    subtotal,
    discount,
    afterDiscount,
    shippingCost,
    shippingOptions,
    total,
    couponCode: cart.coupon?.code,
  };
}

module.exports = {
  getOrCreateCart,
  getCartById,
  addItem,
  updateQuantity,
  removeItem,
  applyCoupon,
  removeCoupon,
  getTotals,
  computeDiscount,
};
