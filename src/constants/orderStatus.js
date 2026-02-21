/**
 * Statuts de commande
 */
const ORDER_STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  PROCESSING: 'processing',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
  REFUNDED: 'refunded',
};

const ORDER_STATUS_LIST = Object.values(ORDER_STATUS);

module.exports = {
  ORDER_STATUS,
  ORDER_STATUS_LIST,
};
