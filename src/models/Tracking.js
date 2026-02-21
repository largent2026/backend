const mongoose = require('mongoose');

/**
 * Événement de suivi
 */
const trackingEventSchema = new mongoose.Schema(
  {
    date: { type: Date, required: true },
    location: String,
    description: String,
    status: String,
    raw: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { _id: true }
);

/**
 * Tracking - Suivi détaillé des expéditions
 */
const trackingSchema = new mongoose.Schema(
  {
    shipment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shipment',
      required: true,
    },
    events: {
      type: [trackingEventSchema],
      default: [],
    },
    lastEventAt: Date,
    lastStatus: String,
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index
trackingSchema.index({ shipment: 1 }, { unique: true });
trackingSchema.index({ lastEventAt: -1 });

module.exports = mongoose.model('Tracking', trackingSchema);
