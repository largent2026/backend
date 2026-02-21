const { Order, User, Product, Review, Coupon } = require('../models');

/** Statuts considérés comme "vendus" (revenus comptés) */
const PAID_STATUSES = ['paid', 'processing', 'shipped', 'delivered'];

function startOfDay(d) {
  const date = new Date(d);
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(d, days) {
  const date = new Date(d);
  date.setDate(date.getDate() + days);
  return date;
}

/**
 * Stats dashboard (revenus, ventes, produits vendus, etc.)
 */
const getStats = async (query = {}) => {
  const { from, to } = query;
  let start = from ? new Date(from) : addDays(new Date(), -30);
  let end = to ? new Date(to) : new Date();
  start = startOfDay(start);
  end = startOfDay(end);
  if (end < start) [start, end] = [end, start];

  const matchOrder = {
    status: { $in: PAID_STATUSES },
    createdAt: { $gte: start, $lte: addDays(end, 1) },
  };

  const [
    revenueResult,
    ordersCount,
    productsSoldResult,
    usersCount,
    reviewsCount,
    couponsCount,
    dailyData,
  ] = await Promise.all([
    Order.aggregate([
      { $match: matchOrder },
      { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } },
    ]),
    Order.countDocuments(matchOrder),
    Order.aggregate([
      { $match: matchOrder },
      { $unwind: '$items' },
      { $group: { _id: null, qty: { $sum: '$items.quantity' } } },
    ]),
    User.countDocuments({ isActive: true }),
    Review.countDocuments({ status: 'approved' }),
    Coupon.countDocuments({ isActive: true }),
    Order.aggregate([
      { $match: matchOrder },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const revenue = revenueResult[0]?.total ?? 0;
  const productsSold = productsSoldResult[0]?.qty ?? 0;

  return {
    revenue,
    ordersCount,
    productsSold,
    usersCount,
    reviewsCount,
    couponsCount,
    period: { from: start, to: end },
    dailyData,
  };
};

/**
 * Export ventes en CSV (pour téléchargement)
 */
const exportSalesCsv = async (query = {}) => {
  const { from, to } = query;
  let start = from ? new Date(from) : addDays(new Date(), -30);
  let end = to ? new Date(to) : new Date();
  if (end < start) [start, end] = [end, start];

  const orders = await Order.find({
    status: { $in: PAID_STATUSES },
    createdAt: { $gte: start, $lte: addDays(end, 1) },
  })
    .sort({ createdAt: 1 })
    .populate('user', 'email firstName lastName')
    .lean();

  const rows = [];
  rows.push(['Date', 'Commande', 'Statut', 'Total (CHF)', 'Client', 'Email']);

  for (const o of orders) {
    const clientName = o.user
      ? `${o.user.firstName || ''} ${o.user.lastName || ''}`.trim()
      : o.guestFirstName && o.guestLastName
      ? `${o.guestLastName} ${o.guestFirstName}`.trim()
      : 'Guest';
    const email = o.user?.email || o.guestEmail || '';
    rows.push([
      o.createdAt ? new Date(o.createdAt).toISOString().slice(0, 10) : '',
      o.orderNumber || '',
      o.status || '',
      String(o.total ?? 0),
      clientName,
      email,
    ]);
  }

  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  return csv;
};

module.exports = {
  getStats,
  exportSalesCsv,
};
