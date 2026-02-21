const ApiError = require('../utils/ApiError');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 128;

const validateEmail = (email) => {
  if (!email || typeof email !== 'string') return 'Email requis';
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(trimmed)) return 'Email invalide';
  return null;
};

const validatePassword = (password, fieldName = 'Mot de passe') => {
  if (!password || typeof password !== 'string') return `${fieldName} requis`;
  if (password.length < PASSWORD_MIN) return `${fieldName} : minimum ${PASSWORD_MIN} caractères`;
  if (password.length > PASSWORD_MAX) return `${fieldName} : maximum ${PASSWORD_MAX} caractères`;
  return null;
};

const validateRegister = (req, res, next) => {
  const { email, password, firstName, lastName } = req.body;
  const errors = [];

  const emailErr = validateEmail(email);
  if (emailErr) errors.push(emailErr);

  const pwdErr = validatePassword(password);
  if (pwdErr) errors.push(pwdErr);

  if (!firstName || typeof firstName !== 'string' || firstName.trim().length < 2) {
    errors.push('Prénom requis (min 2 caractères)');
  }
  if (!lastName || typeof lastName !== 'string' || lastName.trim().length < 2) {
    errors.push('Nom requis (min 2 caractères)');
  }

  if (errors.length) return next(new ApiError(400, errors.join('; ')));
  next();
};

const validateLogin = (req, res, next) => {
  const { email, password } = req.body;
  const emailErr = validateEmail(email);
  const pwdErr = validatePassword(password);
  if (emailErr || pwdErr) return next(new ApiError(400, 'Email et mot de passe requis'));
  next();
};

const validateForgotPassword = (req, res, next) => {
  const { email } = req.body;
  const emailErr = validateEmail(email);
  if (emailErr) return next(new ApiError(400, 'Email requis'));
  next();
};

const validateResetPassword = (req, res, next) => {
  const { token, password } = req.body;
  if (!token || typeof token !== 'string') return next(new ApiError(400, 'Token requis'));
  const pwdErr = validatePassword(password, 'Nouveau mot de passe');
  if (pwdErr) return next(new ApiError(400, pwdErr));
  next();
};

const validateVerifyEmail = (req, res, next) => {
  const { token } = req.body;
  if (!token || typeof token !== 'string') return next(new ApiError(400, 'Token requis'));
  next();
};

module.exports = {
  validateRegister,
  validateLogin,
  validateForgotPassword,
  validateResetPassword,
  validateVerifyEmail,
};
