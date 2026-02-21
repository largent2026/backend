/**
 * Service Gemini - IA pour e-commerce Dyson reconditionnés
 * Contexte RAG : base produits, commandes, FAQ, politique de retour (anti-hallucination).
 */

const config = require('../../config');
const logger = require('../../utils/logger');
const ragService = require('./rag.service');

const DEFAULT_TIMEOUT_MS = 25000;
const DEFAULT_MODEL = 'gemini-1.5-flash';
const FALLBACK_MODELS = ['gemini-1.5-pro', 'gemini-2.0-flash'];

let aiClient = null;

function getClient() {
  if (aiClient) return aiClient;
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) throw new Error('GEMINI_API_KEY non configurée');
  const { GoogleGenAI } = require('@google/genai');
  aiClient = new GoogleGenAI({ apiKey });
  return aiClient;
}

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetry(fn, maxRetries = 2) {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const retryable = [503, 429, 'UNAVAILABLE'].some(
        (c) => err?.code === c || err?.status === c || err?.message?.includes('overloaded')
      );
      if (attempt === maxRetries || !retryable) throw err;
      await delay(1000 * Math.pow(2, attempt));
      logger.warn('Gemini retry', { attempt: attempt + 1 });
    }
  }
}

/**
 * Construit le contexte RAG (produits, commandes, FAQ, politique de retour).
 * Une seule source de vérité pour limiter les hallucinations.
 */
async function buildContext(options = {}) {
  const { locale = 'fr', userId = null, productIds = [], maxProducts = 15, maxOrders = 5 } = options;
  return ragService.buildRagContext({
    locale: ['fr', 'en', 'de'].includes(locale) ? locale : 'fr',
    userId: userId || null,
    productIds: Array.isArray(productIds) ? productIds : [],
    maxProducts,
    maxOrders,
  });
}

/**
 * Génère une réponse Gemini à partir d'un prompt et d'un contexte.
 * @param {string} prompt - Question ou message utilisateur
 * @param {object} context - Contexte (produits, commandes, langue, faq)
 * @param {Array<{role,content?>}>} history - Historique conversation (optionnel)
 * @param {object} options - { timeoutMs, model }
 * @returns {Promise<string>} Réponse texte
 */
async function generateResponse(prompt, context = {}, history = [], options = {}) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) {
    logger.error('Gemini: GEMINI_API_KEY manquante');
    throw new Error('Service IA non configurée');
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const model = options.model ?? DEFAULT_MODEL;

  const systemInstruction = buildSystemInstruction(context);
  const userContent = buildUserContent(prompt, context, history);

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
  });

  try {
    const result = await Promise.race([
      withRetry(async () => {
        const client = getClient();
        const response = await client.models.generateContent({
          model,
          contents: userContent,
          config: {
            systemInstruction,
            maxOutputTokens: 1024,
            temperature: 0.4,
          },
        });

        const text = (response?.text ?? '').trim();
        if (!text) throw new Error('Réponse Gemini vide');
        return text;
      }),
      timeoutPromise,
    ]);
    return result;
  } catch (err) {
    if (err?.message === 'TIMEOUT') {
      logger.warn('Gemini timeout', { model, timeoutMs });
      throw new Error('Délai dépassé. Réessayez.');
    }
    logger.error('Gemini error', { message: err.message, model });
    throw err;
  }
}

function buildSystemInstruction(context) {
  const prefix = ragService.getRagSystemInstructionPrefix(context.locale || 'fr');
  return `${prefix}

Comportement additionnel:
- Pour comparer des produits: utilise uniquement les fiches de la BASE PRODUITS. Propose des comparaisons factuelles (nom, prix, description courte).
- Pour le suivi de commande: si la BASE COMMANDES est fournie, utilise-la; sinon indique d'utiliser la page "Suivi de commande" avec numéro et email, ou de se connecter.
- Propose toujours une issue concrète (lien, action ou contact support). Reste courtois et concis.`;
}

function buildUserContent(prompt, context, history = []) {
  return ragService.buildRagUserContent(context, history, prompt);
}

/**
 * Génère une réponse en streaming (AsyncGenerator de chunks texte).
 * @param {string} prompt
 * @param {object} context
 * @param {Array<{role:string,content?:string,text?:string}>} history
 * @param {object} options - { timeoutMs, model }
 */
async function* generateResponseStream(prompt, context = {}, history = [], options = {}) {
  const apiKey = config.gemini?.apiKey;
  if (!apiKey) {
    logger.error('Gemini: GEMINI_API_KEY manquante');
    throw new Error('Service IA non configurée');
  }

  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const model = options.model ?? DEFAULT_MODEL;
  const systemInstruction = buildSystemInstruction(context);
  const userContent = buildUserContent(prompt, context, history);

  const client = getClient();
  const streamPromise = (async function* () {
    const stream = await client.models.generateContentStream({
      model,
      contents: userContent,
      config: {
        systemInstruction,
        maxOutputTokens: 1024,
        temperature: 0.5,
      },
    });
    for await (const chunk of stream) {
      const text = chunk?.text;
      if (text && typeof text === 'string') yield text;
    }
  })();

  const timeoutPromise = new Promise((_, reject) => {
    setTimeout(() => reject(new Error('TIMEOUT')), timeoutMs);
  });

  const streamWithTimeout = (async function* () {
    const it = streamPromise[Symbol.asyncIterator]();
    let done = false;
    while (!done) {
      const next = Promise.race([
        it.next(),
        timeoutPromise.then(() => ({ done: true, value: null })),
      ]);
      const result = await next;
      if (result.done) break;
      if (result.value) yield result.value;
    }
  })();

  yield* streamWithTimeout;
}

module.exports = {
  generateResponse,
  generateResponseStream,
  buildContext,
  buildUserContent,
  getClient,
};
