const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

/**
 * Admin - Utilisateurs back-office (staff)
 */
const adminSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    role: {
      type: String,
      enum: ['admin', 'super_admin'],
      default: 'admin',
    },
    permissions: {
      type: [String],
      default: ['products', 'orders', 'users', 'reviews', 'coupons'],
    },
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index (email déjà indexé via unique: true dans le schéma)
adminSchema.index({ role: 1 });
adminSchema.index({ isActive: 1 });

adminSchema.statics.hashPassword = async function (plainPassword) {
  return bcrypt.hash(plainPassword, 12);
};

adminSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

module.exports = mongoose.model('Admin', adminSchema);
