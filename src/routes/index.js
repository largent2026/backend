const express = require('express');
const authRoutes = require('./auth.routes');
const adminAuthRoutes = require('./adminAuth.routes');
const productRoutes = require('./product.routes');
const categoryRoutes = require('./category.routes');
const reviewRoutes = require('./review.routes');
const cartRoutes = require('./cart.routes');
const checkoutRoutes = require('./checkout.routes');
const orderRoutes = require('./order.routes');
const adminOrderRoutes = require('./adminOrder.routes');
const adminDashboardRoutes = require('./adminDashboard.routes');
const adminUserRoutes = require('./adminUser.routes');
const adminCouponRoutes = require('./adminCoupon.routes');
const webhookRoutes = require('./webhook.routes');
const aiRoutes = require('./ai.routes');
const recommendationRoutes = require('./recommendation.routes');
const config = require('../config');
const { adminLimiter } = require('../middlewares/rateLimiter');
const mongoose = require('mongoose');

const router = express.Router();

router.use('/auth', authRoutes);
router.use('/products', productRoutes);
router.use('/categories', categoryRoutes);
router.use('/reviews', reviewRoutes);
router.use('/cart', cartRoutes);
router.use('/checkout', checkoutRoutes);
router.use('/orders', orderRoutes);
router.use('/webhooks', webhookRoutes);
router.use('/ai', aiRoutes);
router.use('/faq', require('./faq.routes'));
router.use('/legal', require('./legal.routes'));
router.use('/contact', require('./contact.routes'));
router.use('/recommendations', recommendationRoutes);

// Admin routes avec rate limit dédié
router.use('/admin/auth', adminLimiter, adminAuthRoutes);
router.use('/admin/orders', adminLimiter, adminOrderRoutes);
router.use('/admin/dashboard', adminLimiter, adminDashboardRoutes);
router.use('/admin/users', adminLimiter, adminUserRoutes);
router.use('/admin/coupons', adminLimiter, adminCouponRoutes);
router.use('/admin/faq', require('./adminFaq.routes'));
router.use('/admin/legal', require('./adminLegal.routes'));

/** Health check pour monitoring */
router.get('/health', (req, res) => {
  const mongoState = mongoose.connection.readyState;
  const dbOk = mongoState === 1;
  res.status(dbOk ? 200 : 503).json({
    success: dbOk,
    message: dbOk ? 'OK' : 'DB unavailable',
    version: config.apiVersion,
    uptime: process.uptime(),
    db: { mongodb: dbOk ? 'connected' : 'disconnected' },
    env: config.env,
  });
});

/** Endpoint minimal pour load balancer (sans DB check) */
router.get('/ping', (req, res) => {
  res.json({ pong: true });
});

module.exports = router;
