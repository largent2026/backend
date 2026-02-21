/**
 * Options de livraison (frais dynamiques)
 */
const SHIPPING_OPTIONS = [
  { id: 'standard', name: 'Livraison standard', price: 9.9, minDays: 3, maxDays: 5 },
  { id: 'express', name: 'Livraison express', price: 14.9, minDays: 1, maxDays: 2 },
  { id: 'free', name: 'Livraison offerte', price: 0, minDays: 4, maxDays: 7 },
];

const FREE_SHIPPING_MIN_AMOUNT = 200;

function getShippingOptions(subtotal) {
  return SHIPPING_OPTIONS.map((opt) => ({
    ...opt,
    price: opt.id === 'free' && subtotal >= FREE_SHIPPING_MIN_AMOUNT ? 0 : (opt.id === 'free' ? null : opt.price),
  })).filter((opt) => opt.price !== null);
}

function getShippingCost(optionId, subtotal) {
  if (optionId === 'free' && subtotal >= FREE_SHIPPING_MIN_AMOUNT) return 0;
  const opt = SHIPPING_OPTIONS.find((o) => o.id === optionId);
  return opt ? opt.price : SHIPPING_OPTIONS[0].price;
}

module.exports = {
  SHIPPING_OPTIONS,
  FREE_SHIPPING_MIN_AMOUNT,
  getShippingOptions,
  getShippingCost,
};
