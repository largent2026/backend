const express = require('express');
const productController = require('../controllers/productController');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { uploadSingle } = require('../middlewares/upload');
const { validateZod } = require('../middlewares/validateZod');
const productSchemas = require('../validators/schemas/product.schema');

const router = express.Router();

router.get('/', productController.listPublic);
router.get('/search', productController.search);
router.get('/slug/:slug', productController.getBySlug);
router.get('/similar/:slug', productController.getSimilar);

const adminRouter = express.Router();
adminRouter.use(authAdmin, requirePermission(['products']));
adminRouter.get('/', productController.listAdmin);
adminRouter.post('/upload', uploadSingle, productController.uploadImage);
adminRouter.get('/:id', productController.getById);
adminRouter.post('/', validateZod(productSchemas.validateProductCreateSchema), productController.create);
adminRouter.patch('/:id', validateZod(productSchemas.validateProductUpdateSchema), productController.update);
adminRouter.delete('/:id', productController.remove);
adminRouter.patch('/:id/stock', validateZod(productSchemas.validateStockSchema), productController.updateStock);

router.use('/admin', adminRouter);

module.exports = router;
