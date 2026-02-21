const mongoose = require('mongoose');
const { PAYMENT_PROVIDER, PAYMENT_STATUS } = require('../constants');

/**
 * Payment - Paiements liés aux commandes
 */
const paymentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    provider: {
      type: String,
      enum: Object.values(PAYMENT_PROVIDER),
      required: true,
    },
    providerPaymentId: { type: String },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: 'pending',
    },
    amount: { type: Number, required: true },
    currency: { type: String, default: 'CHF' },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    paidAt: Date,
    refundedAt: Date,
    refundAmount: Number,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index
paymentSchema.index({ order: 1 });
paymentSchema.index({ provider: 1, providerPaymentId: 1 });
paymentSchema.index({ status: 1 });
paymentSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Payment', paymentSchema);
