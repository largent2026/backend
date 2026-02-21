const mongoose = require('mongoose');

/**
 * Statuts possibles pour un retour
 */
const RETURN_STATUS = {
  REQUESTED: 'requested',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  PICKED_UP: 'picked_up',
  RECEIVED: 'received',
  REFUNDED: 'refunded',
};

const RETURN_STATUS_LIST = Object.values(RETURN_STATUS);

/**
 * Ligne de retour (optionnel - retour partiel)
 */
const returnItemSchema = new mongoose.Schema(
  {
    orderItemIndex: { type: Number, required: true },
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' },
    sku: String,
    name: String,
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: Number,
  },
  { _id: true }
);

/**
 * OrderReturn - Demandes de retour
 */
const orderReturnSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    returnNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    status: {
      type: String,
      enum: RETURN_STATUS_LIST,
      default: RETURN_STATUS.REQUESTED,
    },
    reason: String,
    customerComment: String,
    adminNotes: String,
    items: {
      type: [returnItemSchema],
      default: [],
    },
    refundAmount: Number,
    refundedAt: Date,
    requestedAt: { type: Date, default: Date.now },
    processedAt: Date,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// returnNumber déjà indexé via unique: true dans le schéma
orderReturnSchema.index({ order: 1 });
orderReturnSchema.index({ status: 1 });

module.exports = mongoose.model('OrderReturn', orderReturnSchema);
module.exports.RETURN_STATUS = RETURN_STATUS;
module.exports.RETURN_STATUS_LIST = RETURN_STATUS_LIST;
