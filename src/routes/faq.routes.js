const express = require('express');
const faqController = require('../controllers/faqController');
const { z } = require('zod');
const { validateZod } = require('../middlewares/validateZod');

const router = express.Router();

const answerSchema = z.object({
  body: z.object({
    question: z.string().min(1).max(500),
    locale: z.enum(['fr', 'en', 'de']).optional(),
    saveAsLearned: z.boolean().optional(),
  }),
});

router.get('/', faqController.list);
router.post('/answer', validateZod(answerSchema), faqController.answer);

module.exports = router;
