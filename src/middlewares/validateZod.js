const ApiError = require('../utils/ApiError');

/**
 * Middleware validation Zod - valide req.body, req.query, req.params
 * @param {import('zod').ZodObject} schema - ex: z.object({ body: z.object({...}) })
 */
const validateZod = (schema) => {
  return (req, res, next) => {
    try {
      const toValidate = {};
      if (schema.shape?.body) toValidate.body = req.body || {};
      if (schema.shape?.query) toValidate.query = req.query || {};
      if (schema.shape?.params) toValidate.params = req.params || {};

      const result = schema.safeParse(toValidate);

      if (result.success) {
        const parsed = result.data;
        if (parsed.body) req.body = parsed.body;
        if (parsed.query) req.query = parsed.query;
        if (parsed.params) req.params = parsed.params;
        next();
      } else {
        const errors = result.error.errors.map((e) => e.path.join('.') + ': ' + e.message).join('; ');
        next(new ApiError(400, errors));
      }
    } catch (err) {
      next(err);
    }
  };
};

module.exports = { validateZod };
