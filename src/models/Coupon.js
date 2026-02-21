const mongoose = require('mongoose');

/**
 * Coupon - Codes promo / réductions
 */
const couponSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['percentage', 'fixed'],
      required: true,
    },
    value: {
      type: Number,
      required: true,
      min: 0,
    },
    minOrderAmount: { type: Number, default: 0 },
    maxDiscountAmount: Number,
    maxUses: { type: Number, default: null },
    usedCount: { type: Number, default: 0 },
    maxUsesPerUser: { type: Number, default: 1 },
    validFrom: { type: Date, default: Date.now },
    validTo: Date,
    applicableProducts: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
    }],
    applicableCategories: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
    }],
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index (code déjà indexé via unique: true dans le schéma)
couponSchema.index({ isActive: 1, validFrom: 1, validTo: 1 });

module.exports = mongoose.model('Coupon', couponSchema);
