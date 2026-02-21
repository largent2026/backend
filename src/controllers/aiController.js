const geminiService = require('../services/ai/gemini.service');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');

function parseHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-10).map((m) => ({
    role: m.role === 'user' || m.role === 'assistant' || m.role === 'model' ? m.role : 'user',
    content: typeof m.content === 'string' ? m.content.slice(0, 1000) : '',
    text: typeof m.text === 'string' ? m.text.slice(0, 1000) : undefined,
  }));
}

/**
 * POST /ai/chat
 * Body: { message: string, locale?: string, productIds?: string[], history?: { role, content }[] }
 * Authentifié ou anonyme - si userId, contexte commandes injecté. JWT vérifié si fourni.
 */
const chat = asyncHandler(async (req, res) => {
  const { message, locale = 'fr', productIds, history } = req.body || {};
  if (!message || typeof message !== 'string') {
    throw new ApiError(400, 'message requis');
  }
  const trimmed = message.trim();
  if (trimmed.length > 2000) {
    throw new ApiError(400, 'Message trop long (max 2000 caractères)');
  }

  const context = await geminiService.buildContext({
    locale: ['fr', 'en', 'de'].includes(locale) ? locale : 'fr',
    userId: req.userId || null,
    productIds: Array.isArray(productIds) ? productIds.slice(0, 20) : [],
    maxProducts: 15,
    maxOrders: 5,
  });

  const config = require('../config');
  const response = await geminiService.generateResponse(
    trimmed,
    context,
    parseHistory(history),
    { timeoutMs: config.gemini?.timeoutMs ?? 25000 }
  );

  res.json({ success: true, response });
});

/**
 * POST /ai/chat/stream
 * Body: { message, locale?, productIds?, history? }
 * Réponse: Server-Sent Events (text/event-stream), événements "chunk" avec data: <texte>
 */
const chatStream = asyncHandler(async (req, res) => {
  const { message, locale = 'fr', productIds, history } = req.body || {};
  if (!message || typeof message !== 'string') {
    throw new ApiError(400, 'message requis');
  }
  const trimmed = message.trim();
  if (trimmed.length > 2000) {
    throw new ApiError(400, 'Message trop long (max 2000 caractères)');
  }

  const context = await geminiService.buildContext({
    locale: ['fr', 'en', 'de'].includes(locale) ? locale : 'fr',
    userId: req.userId || null,
    productIds: Array.isArray(productIds) ? productIds.slice(0, 20) : [],
    maxProducts: 15,
    maxOrders: 5,
  });

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const config = require('../config');
  try {
    const stream = geminiService.generateResponseStream(
      trimmed,
      context,
      parseHistory(history),
      { timeoutMs: config.gemini?.timeoutMs ?? 25000 }
    );
    for await (const chunk of stream) {
      if (chunk && typeof chunk === 'string') {
        const escaped = chunk.replace(/\n/g, '\ndata: ');
        res.write(`data: ${escaped}\n\n`);
        res.flush?.();
      }
    }
    res.write('data: [DONE]\n\n');
  } catch (err) {
    res.write(`data: [ERROR] ${err?.message || 'Erreur'}\n\n`);
  } finally {
    res.end();
  }
});

module.exports = { chat, chatStream };
