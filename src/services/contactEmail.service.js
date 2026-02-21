const logger = require('../utils/logger');

/**
 * Envoie l'email de contact (Resend si configuré, sinon log).
 * @param {{ to: string; from: string; fromName?: string; subject: string; html: string }} options
 */
async function sendContactEmail(options) {
  const { to, subject, html } = options;
  const from = options.from || process.env.EMAIL_FROM || 'noreply@localhost';
  const fromName = options.fromName || process.env.EMAIL_FROM_NAME || 'Dyson Reconditionnés';

  if (process.env.RESEND_API_KEY) {
    try {
      const { Resend } = require('resend');
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: `${fromName} <${from}>`,
        to: [to],
        subject,
        html,
      });
      if (error) {
        logger.warn('Contact email Resend error', { error: error.message });
        return { sent: false, error: error.message };
      }
      return { sent: true };
    } catch (err) {
      logger.warn('Contact email Resend exception', { message: err?.message });
      return { sent: false, error: err?.message };
    }
  }

  logger.info('Contact email (no Resend): would send', { to, subject });
  return { sent: true };
}

module.exports = { sendContactEmail };
