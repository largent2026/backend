const express = require('express');
const reviewController = require('../controllers/reviewController');
const { auth, authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { validateZod } = require('../middlewares/validateZod');
const productSchemas = require('../validators/schemas/product.schema');

const router = express.Router();

router.get('/product/:productId', reviewController.listByProduct);
router.post('/', auth, validateZod(productSchemas.validateReviewCreateSchema), reviewController.create);

const adminRouter = express.Router();
adminRouter.use(authAdmin, requirePermission(['reviews']));
adminRouter.get('/', reviewController.listAdmin);
adminRouter.patch('/:id/status', validateZod(productSchemas.validateReviewStatusSchema), reviewController.setStatus);
adminRouter.post('/:id/generate-reply', reviewController.generateReply);
router.use('/admin', adminRouter);

module.exports = router;
