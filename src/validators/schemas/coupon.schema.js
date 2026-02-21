const { z } = require('zod');

const createCouponSchema = z.object({
  body: z.object({
    code: z.string().min(1).max(50).transform((v) => v.toUpperCase().trim()),
    type: z.enum(['percentage', 'fixed']),
    value: z.coerce.number().min(0),
    minOrderAmount: z.coerce.number().min(0).optional(),
    maxDiscountAmount: z.coerce.number().min(0).optional(),
    maxUses: z.coerce.number().int().min(0).optional().nullable(),
    maxUsesPerUser: z.coerce.number().int().min(1).optional(),
    validFrom: z.union([z.string(), z.date()]).optional(),
    validTo: z.union([z.string(), z.date()]).optional(),
    isActive: z.boolean().optional(),
  }),
});

const updateCouponSchema = z.object({
  body: z.object({
    code: z.string().max(50).optional(),
    type: z.enum(['percentage', 'fixed']).optional(),
    value: z.coerce.number().min(0).optional(),
    minOrderAmount: z.coerce.number().min(0).optional(),
    maxDiscountAmount: z.coerce.number().min(0).optional().nullable(),
    maxUses: z.coerce.number().int().min(0).optional().nullable(),
    maxUsesPerUser: z.coerce.number().int().min(1).optional(),
    validFrom: z.string().optional(),
    validTo: z.string().optional(),
    isActive: z.boolean().optional(),
  }).refine((obj) => Object.keys(obj).length > 0, 'Aucune donnée à mettre à jour'),
});

module.exports = { createCouponSchema, updateCouponSchema };
