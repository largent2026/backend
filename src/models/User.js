const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

// Note : hasher le mot de passe dans le service (authService) avant create/update

/**
 * Schéma d'adresse embarquée
 */
const addressSchema = new mongoose.Schema(
  {
    label: { type: String, default: 'default' },
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    company: String,
    street: { type: String, required: true },
    street2: String,
    city: { type: String, required: true },
    postalCode: { type: String, required: true },
    state: String,
    country: { type: String, required: true, default: 'CH' },
    phone: { type: String, required: true },
  },
  { _id: true }
);

/**
 * User - Clients e-commerce
 */
const userSchema = new mongoose.Schema(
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
    phone: { type: String, trim: true },
    locale: {
      type: String,
      enum: ['fr', 'en', 'de'],
      default: 'fr',
    },
    addresses: {
      type: [addressSchema],
      default: [],
    },
    defaultShippingAddress: { type: mongoose.Schema.Types.ObjectId }, // _id d'un élément de addresses[]
    defaultBillingAddress: { type: mongoose.Schema.Types.ObjectId },   // _id d'un élément de addresses[]
    isEmailVerified: { type: Boolean, default: false },
    emailVerifiedAt: Date,
    emailVerificationToken: { type: String, select: false },
    emailVerificationExpires: { type: Date, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpires: { type: Date, select: false },
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index (email déjà indexé via unique: true dans le schéma)
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 });

// Méthode utilitaire pour hasher (à appeler dans authService avant create)
userSchema.statics.hashPassword = async function (plainPassword) {
  return bcrypt.hash(plainPassword, 12);
};

userSchema.methods.comparePassword = async function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

module.exports = mongoose.model('User', userSchema);
