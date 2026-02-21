const { ORDER_STATUS, ORDER_STATUS_LIST } = require('./orderStatus');

const PAYMENT_PROVIDER = {
  STRIPE: 'stripe',
  COINBASE: 'coinbase',
  TWINT: 'twint',
};

const PAYMENT_STATUS = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  REFUNDED: 'refunded',
};

const SUPPORTED_LOCALES = ['fr', 'en', 'de'];

module.exports = {
  ORDER_STATUS,
  ORDER_STATUS_LIST,
  PAYMENT_PROVIDER,
  PAYMENT_STATUS,
  SUPPORTED_LOCALES,
};
