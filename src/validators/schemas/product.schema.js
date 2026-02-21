const { z } = require('zod');

const localizedSchema = z.record(z.string(), z.string().max(2000)).or(z.string().max(500));

const localizedObject = z.object({ fr: z.string().optional(), en: z.string().optional(), de: z.string().optional() });
const bulletPointsSchema = z.object({ fr: z.array(z.string()).optional(), en: z.array(z.string()).optional(), de: z.array(z.string()).optional() });

const validateProductCreateSchema = z.object({
  body: z.object({
    name: z.union([
      z.object({ fr: z.string().min(1), en: z.string().optional(), de: z.string().optional() }),
      z.string().min(1),
    ]).refine((v) => (typeof v === 'object' ? v?.fr : v), { message: 'Nom (name.fr) requis' }),
    category: z.string().min(1, 'Catégorie requise'),
    price: z.coerce.number().min(0, 'Prix invalide'),
    description: localizedSchema.optional(),
    shortDescription: localizedSchema.optional(),
    slug: z.string().max(200).optional(),
    status: z.enum(['active', 'draft']).optional(),
    seo: z.object({
      metaTitle: localizedObject.optional(),
      metaDescription: localizedObject.optional(),
    }).optional(),
    bulletPoints: bulletPointsSchema.optional(),
  }),
});

const validateProductUpdateSchema = z.object({
  body: z.record(z.string(), z.any()).refine((obj) => obj && Object.keys(obj).length > 0, 'Aucune donnée à mettre à jour'),
});

const validateStockSchema = z.object({
  body: z.object({
    quantity: z.coerce.number().int().min(0, 'Quantité invalide'),
    variantId: z.string().optional(),
  }),
});

const validateReviewCreateSchema = z.object({
  body: z.object({
    productId: z.string().min(1, 'productId requis'),
    rating: z.coerce.number().int().min(1).max(5),
    title: localizedSchema.optional(),
    comment: localizedSchema.optional(),
    orderId: z.string().optional(),
  }),
});

const validateReviewStatusSchema = z.object({
  body: z.object({
    status: z.enum(['approved', 'rejected']),
  }),
});

module.exports = {
  validateProductCreateSchema,
  validateProductUpdateSchema,
  validateStockSchema,
  validateReviewCreateSchema,
  validateReviewStatusSchema,
};
