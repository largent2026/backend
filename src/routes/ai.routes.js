const express = require('express');
const aiController = require('../controllers/aiController');
const productDescriptionController = require('../controllers/productDescriptionController');
const { authOptional, authAdmin } = require('../middlewares/auth');
const { requirePermission } = require('../middlewares/requireRole');
const { aiLimiter } = require('../middlewares/rateLimiter');
const { requireGeminiConfigured } = require('../middlewares/aiSecurity');
const { validateZod } = require('../middlewares/validateZod');
const { z } = require('zod');

const router = express.Router();

const productDescriptionSchema = z.object({
  body: z.object({
    name: z.object({
      fr: z.string().optional(),
      en: z.string().optional(),
      de: z.string().optional(),
    }).optional(),
    categoryName: z.string().max(200).optional(),
  }),
});

const chatSchema = z.object({
  body: z.object({
    message: z.string().min(1, 'message requis').max(2000),
    locale: z.enum(['fr', 'en', 'de']).optional(),
    productIds: z.array(z.string()).optional(),
    history: z
      .array(
        z.object({
          role: z.enum(['user', 'assistant', 'model']),
          content: z.string().optional(),
          text: z.string().optional(),
        })
      )
      .optional(),
  }),
});

router.post(
  '/chat',
  aiLimiter,
  requireGeminiConfigured,
  authOptional,
  validateZod(chatSchema),
  aiController.chat
);

router.post(
  '/chat/stream',
  aiLimiter,
  requireGeminiConfigured,
  authOptional,
  validateZod(chatSchema),
  aiController.chatStream
);

router.post(
  '/product-description',
  aiLimiter,
  requireGeminiConfigured,
  authAdmin,
  requirePermission(['products']),
  validateZod(productDescriptionSchema),
  productDescriptionController.generate
);

module.exports = router;
