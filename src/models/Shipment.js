const mongoose = require('mongoose');

/**
 * Shipment - Expéditions par commande
 */
const shipmentSchema = new mongoose.Schema(
  {
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    carrier: {
      type: String,
      required: true,
    },
    carrierService: String,
    trackingNumber: String,
    status: {
      type: String,
      enum: ['pending', 'label_created', 'in_transit', 'out_for_delivery', 'delivered', 'exception'],
      default: 'pending',
    },
    shippedAt: Date,
    estimatedDeliveryAt: Date,
    deliveredAt: Date,
    shippingLabelUrl: String,
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index
shipmentSchema.index({ order: 1 });
shipmentSchema.index({ trackingNumber: 1 });
shipmentSchema.index({ status: 1 });
shipmentSchema.index({ shippedAt: -1 });

module.exports = mongoose.model('Shipment', shipmentSchema);
