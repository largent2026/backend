const express = require('express');
const adminAuthController = require('../controllers/adminAuthController');
const { authLimiter, passwordResetLimiter } = require('../middlewares/rateLimiter');
const { csrfProtection } = require('../middlewares/csrf');
const { validateZod } = require('../middlewares/validateZod');
const authSchemas = require('../validators/schemas/auth.schema');

const router = express.Router();

router.use(authLimiter);

router.post('/login', csrfProtection, validateZod(authSchemas.loginSchema), adminAuthController.login);
router.post('/refresh', csrfProtection, adminAuthController.refresh);
router.post('/logout', csrfProtection, adminAuthController.logout);

router.post('/forgot-password', passwordResetLimiter, validateZod(authSchemas.forgotPasswordSchema), adminAuthController.forgotPassword);
router.post('/reset-password', passwordResetLimiter, validateZod(authSchemas.resetPasswordSchema), adminAuthController.resetPassword);

module.exports = router;
