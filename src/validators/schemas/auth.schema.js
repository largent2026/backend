const { z } = require('zod');

const emailSchema = z.string().email('Email invalide').max(255).toLowerCase().trim();
const passwordSchema = z
  .string()
  .min(8, 'Mot de passe : minimum 8 caractères')
  .max(128, 'Mot de passe : maximum 128 caractères');
const nameSchema = z.string().min(2, 'Min 2 caractères').max(100).trim();

const registerSchema = z.object({
  body: z.object({
    email: emailSchema,
    password: passwordSchema,
    firstName: nameSchema,
    lastName: nameSchema,
    locale: z.enum(['fr', 'en', 'de']).optional(),
  }),
});

const loginSchema = z.object({
  body: z.object({
    email: emailSchema,
    password: z.string().min(1, 'Mot de passe requis'),
  }),
});

const forgotPasswordSchema = z.object({
  body: z.object({
    email: emailSchema,
  }),
});

const resetPasswordSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Token requis'),
    password: passwordSchema,
  }),
});

const verifyEmailSchema = z.object({
  body: z.object({
    token: z.string().min(1, 'Token requis'),
  }),
});

module.exports = {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
};
