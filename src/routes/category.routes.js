const express = require('express');
const categoryController = require('../controllers/categoryController');
const { authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { uploadSingle } = require('../middlewares/upload');

const router = express.Router();

router.get('/', categoryController.listPublic);
router.get('/slug/:slug', categoryController.getBySlug);

const adminRouter = express.Router();
adminRouter.use(authAdmin, requirePermission(['products']));
adminRouter.get('/', categoryController.listAdmin);
adminRouter.post('/', categoryController.create);
adminRouter.post('/upload', uploadSingle, categoryController.uploadImage);
adminRouter.get('/:id', categoryController.getById);
adminRouter.patch('/:id', categoryController.update);
adminRouter.delete('/:id', categoryController.remove);
router.use('/admin', adminRouter);

module.exports = router;
