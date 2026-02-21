/**
 * Export centralisé des modèles Mongoose
 * E-commerce Dyson Reconditionnés
 */

const User = require('./User');
const Admin = require('./Admin');
const Category = require('./Category');
const Product = require('./Product');
const Order = require('./Order');
const Payment = require('./Payment');
const Cart = require('./Cart');
const Review = require('./Review');
const Coupon = require('./Coupon');
const Shipment = require('./Shipment');
const Tracking = require('./Tracking');
const OrderReturn = require('./OrderReturn');
const RefreshToken = require('./RefreshToken');
const FaqEntry = require('./FaqEntry');
const FaqLog = require('./FaqLog');
const LegalConfig = require('./LegalConfig');

module.exports = {
  User,
  Admin,
  Category,
  Product,
  Order,
  Payment,
  Cart,
  Review,
  Coupon,
  Shipment,
  Tracking,
  OrderReturn,
  RefreshToken,
  FaqEntry,
  FaqLog,
  LegalConfig,
};
