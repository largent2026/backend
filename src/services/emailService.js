/**
 * Email Service - Interface pour envoi emails
 * À connecter à Resend, Nodemailer, etc.
 */

const sendEmail = async ({ to, subject, html, text }) => {
  // TODO: Implémenter avec Resend ou Nodemailer
  if (process.env.RESEND_API_KEY) {
    // const resend = new Resend(process.env.RESEND_API_KEY);
    // await resend.emails.send({ from, to, subject, html });
    console.log(`[Email] To: ${to}, Subject: ${subject}`);
    return { success: true };
  }
  console.log(`[Email stub] To: ${to}, Subject: ${subject}`);
  return { success: true };
};

const sendVerificationEmail = async (email, token, locale = 'fr') => {
  const verifyUrl = `${process.env.FRONTEND_URL}/${locale}/auth/verify-email?token=${token}`;
  return sendEmail({
    to: email,
    subject: 'Vérifiez votre adresse email',
    html: `<p>Cliquez pour vérifier : <a href="${verifyUrl}">${verifyUrl}</a></p>`,
  });
};

const sendPasswordResetEmail = async (email, token, locale = 'fr') => {
  const resetUrl = `${process.env.FRONTEND_URL}/${locale}/auth/reset-password?token=${token}`;
  return sendEmail({
    to: email,
    subject: 'Réinitialisation de votre mot de passe',
    html: `<p>Cliquez pour réinitialiser : <a href="${resetUrl}">${resetUrl}</a></p>`,
  });
};

const sendOrderConfirmation = async (order, toEmail) => {
  const orderUrl = `${process.env.FRONTEND_URL}/compte/commandes/${order.orderNumber}`;
  return sendEmail({
    to: toEmail,
    subject: `Confirmation de commande ${order.orderNumber}`,
    html: `
      <p>Votre commande <strong>${order.orderNumber}</strong> a bien été enregistrée.</p>
      <p>Total: ${order.total} ${order.currency}</p>
      <p><a href="${orderUrl}">Voir ma commande</a></p>
    `,
  });
};

const STATUS_LABELS = {
  pending: 'En attente de paiement',
  paid: 'Payée',
  processing: 'En préparation',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
  refunded: 'Remboursée',
};

const sendOrderStatusChange = async (order, newStatus, toEmail) => {
  const label = STATUS_LABELS[newStatus] || newStatus;
  const orderUrl = `${process.env.FRONTEND_URL}/compte/commandes/${order.orderNumber}`;
  const trackUrl = `${process.env.FRONTEND_URL}/commandes/suivi?orderNumber=${order.orderNumber}&email=${encodeURIComponent(toEmail)}`;
  return sendEmail({
    to: toEmail,
    subject: `Commande ${order.orderNumber} – Statut : ${label}`,
    html: `
      <p>Votre commande <strong>${order.orderNumber}</strong> a été mise à jour.</p>
      <p><strong>Nouveau statut :</strong> ${label}</p>
      <p><a href="${orderUrl}">Voir ma commande</a> | <a href="${trackUrl}">Suivre ma commande</a></p>
    `,
  });
};

module.exports = {
  sendEmail,
  sendVerificationEmail,
  sendPasswordResetEmail,
  sendOrderConfirmation,
  sendOrderStatusChange,
};
