const ApiError = require('../utils/ApiError');

/**
 * Require admin role (utiliser après authAdmin)
 * @param {string[]} roles - Ex: ['admin', 'super_admin']
 */
const requireRole = (roles = []) => {
  return (req, res, next) => {
    if (!req.admin) return next(new ApiError(401, 'Non authentifié'));

    const allowed = Array.isArray(roles) ? roles : [roles];
    if (allowed.length && !allowed.includes(req.admin.role)) {
      return next(new ApiError(403, 'Accès non autorisé'));
    }

    next();
  };
};

/**
 * Require permission (utiliser après authAdmin)
 * @param {string[]} permissions - Ex: ['products', 'orders']
 */
const requirePermission = (permissions = []) => {
  return (req, res, next) => {
    if (!req.admin) return next(new ApiError(401, 'Non authentifié'));
    if (req.admin.role === 'super_admin') return next();

    const required = Array.isArray(permissions) ? permissions : [permissions];
    const hasAll = required.every((p) => req.admin.permissions?.includes(p));
    if (!hasAll) return next(new ApiError(403, 'Permissions insuffisantes'));

    next();
  };
};

module.exports = {
  requireRole,
  requirePermission,
};
