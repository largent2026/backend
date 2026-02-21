const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendContactEmail } = require('../services/contactEmail.service');
const logger = require('../utils/logger');

const contactSchema = {
  firstName: (v) => typeof v === 'string' && v.trim().length >= 1 && v.trim().length <= 100,
  lastName: (v) => typeof v === 'string' && v.trim().length <= 100,
  email: (v) => typeof v === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  message: (v) => typeof v === 'string' && v.trim().length >= 10 && v.trim().length <= 5000,
  website: (v) => v === undefined || v === '' || (typeof v === 'string' && v.length === 0), // honeypot
};

/**
 * POST /contact
 * Body: { firstName, lastName?, email, message, website? (honeypot) }
 */
const submit = asyncHandler(async (req, res) => {
  const body = req.body || {};
  if (body.website && body.website.length > 0) {
    return res.json({ success: true, message: 'Message reçu' });
  }
  const firstName = (body.firstName || '').trim();
  const lastName = (body.lastName || '').trim();
  const email = (body.email || '').trim();
  const message = (body.message || '').trim();

  if (!contactSchema.firstName(firstName)) throw new ApiError(400, 'Prénom invalide');
  if (!contactSchema.email(email)) throw new ApiError(400, 'Email invalide');
  if (!contactSchema.message(message)) throw new ApiError(400, 'Message invalide (10 à 5000 caractères)');

  const contactEmail = process.env.CONTACT_EMAIL || process.env.EMAIL_FROM || 'contact@dyson-reconditionnes.local';
  const subject = `[Contact] ${firstName} ${lastName}`.trim();
  const html = `
    <p><strong>De :</strong> ${firstName} ${lastName} &lt;${email}&gt;</p>
    <p><strong>Message :</strong></p>
    <pre style="white-space:pre-wrap;font-family:sans-serif;">${message.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>
  `;

  const result = await sendContactEmail({
    to: contactEmail,
    subject,
    html,
  });

  if (!result.sent && result.error) {
    logger.warn('Contact form email failed', { error: result.error });
  }

  res.json({ success: true, message: 'Message envoyé. Nous vous répondrons sous peu.' });
});

module.exports = { submit };
