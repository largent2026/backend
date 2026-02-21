const express = require('express');
const authController = require('../controllers/authController');
const { auth } = require('../middlewares/auth');
const { authLimiter, passwordResetLimiter } = require('../middlewares/rateLimiter');
const { csrfProtection } = require('../middlewares/csrf');
const { validateZod } = require('../middlewares/validateZod');
const authSchemas = require('../validators/schemas/auth.schema');

const router = express.Router();

router.use(authLimiter);

router.post('/register', csrfProtection, validateZod(authSchemas.registerSchema), authController.register);
router.post('/login', csrfProtection, validateZod(authSchemas.loginSchema), authController.login);
router.post('/refresh', csrfProtection, authController.refresh);
router.post('/logout', csrfProtection, authController.logout);

router.post('/forgot-password', passwordResetLimiter, validateZod(authSchemas.forgotPasswordSchema), authController.forgotPassword);
router.post('/reset-password', passwordResetLimiter, validateZod(authSchemas.resetPasswordSchema), authController.resetPassword);

router.post('/verify-email', validateZod(authSchemas.verifyEmailSchema), authController.verifyEmail);

// Resend verification email (auth requise)
router.post('/resend-verification', auth, authController.resendVerificationEmail);

module.exports = router;
