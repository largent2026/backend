const jwt = require('jsonwebtoken');
const { User, Admin } = require('../models');
const ApiError = require('../utils/ApiError');
const config = require('../config');
const authService = require('../services/authService');
const adminAuthService = require('../services/adminAuthService');

/**
 * Vérifier JWT access token (utilisateur)
 */
const auth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) throw new ApiError(401, 'Non authentifié');

    const decoded = authService.verifyAccessToken(token);
    if (decoded.type !== 'user') throw new ApiError(401, 'Token invalide');

    const user = await User.findById(decoded.sub);
    if (!user || !user.isActive) throw new ApiError(401, 'Utilisateur invalide');

    req.user = user;
    req.userId = user._id;
    req.authType = 'user';
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      next(new ApiError(401, 'Token invalide ou expiré'));
    } else {
      next(err);
    }
  }
};

/**
 * Vérifier JWT access token (admin)
 */
const authAdmin = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) throw new ApiError(401, 'Non authentifié');

    const decoded = adminAuthService.verifyAccessToken(token);
    if (decoded.type !== 'admin') throw new ApiError(401, 'Token invalide');

    const admin = await Admin.findById(decoded.sub);
    if (!admin || !admin.isActive) throw new ApiError(401, 'Admin invalide');

    req.admin = admin;
    req.adminId = admin._id;
    req.authType = 'admin';
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      next(new ApiError(401, 'Token invalide ou expiré'));
    } else {
      next(err);
    }
  }
};

/**
 * Vérifier JWT optionnel (user ou admin)
 */
const authOptional = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const token = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : null;

    if (!token) return next();

    try {
      const decoded = jwt.verify(token, config.jwt.secret);
      if (decoded.type === 'user') {
        const user = await User.findById(decoded.sub);
        if (user?.isActive) {
          req.user = user;
          req.userId = user._id;
          req.authType = 'user';
        }
      } else if (decoded.type === 'admin') {
        const admin = await Admin.findById(decoded.sub);
        if (admin?.isActive) {
          req.admin = admin;
          req.adminId = admin._id;
          req.authType = 'admin';
        }
      }
    } catch {
      // Token invalide, continuer sans auth
    }
    next();
  } catch (err) {
    next(err);
  }
};

module.exports = {
  auth,
  authAdmin,
  authOptional,
};
