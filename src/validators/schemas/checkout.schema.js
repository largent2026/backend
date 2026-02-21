const { z } = require('zod');

const addressSchema = z.object({
  firstName: z.string().min(1).max(100).trim(),
  lastName: z.string().min(1).max(100).trim(),
  company: z.string().max(200).optional(),
  street: z.string().min(1).max(300).trim(),
  street2: z.string().max(300).optional(),
  city: z.string().min(1).max(100).trim(),
  postalCode: z.string().min(1).max(20).trim(),
  state: z.string().max(100).optional(),
  country: z.string().min(1).max(2).trim(),
  phone: z.string().min(1).max(50).trim(),
});

const createOrderSchema = z.object({
  body: z.object({
    cartId: z.string().min(1, 'cartId requis'),
    shippingAddress: addressSchema,
    shippingOptionId: z.string().max(100).optional(),
    notes: z.string().max(2000).optional(),
    guestEmail: z.union([z.string().email(), z.literal('')]).optional(),
    guestFirstName: z.string().max(100).optional(),
    guestLastName: z.string().max(100).optional(),
  }),
});

const createPaymentSchema = z.object({
  body: z.object({
    orderId: z.string().min(1, 'orderId requis'),
    provider: z.enum(['stripe', 'coinbase', 'twint']),
  }),
});

module.exports = {
  createOrderSchema,
  createPaymentSchema,
};
