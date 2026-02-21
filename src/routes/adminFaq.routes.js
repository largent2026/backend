const express = require('express');
const adminFaqController = require('../controllers/adminFaqController');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { adminLimiter } = require('../middlewares/rateLimiter');

const router = express.Router();

router.use(adminLimiter, authAdmin, requirePermission(['products']));

router.get('/', adminFaqController.listEntries);
router.get('/frequent', adminFaqController.frequent);
router.post('/', adminFaqController.create);
router.post('/:id/generate-answer', adminFaqController.generateAnswer);
router.patch('/:id', adminFaqController.update);
router.delete('/:id', adminFaqController.remove);

module.exports = router;
