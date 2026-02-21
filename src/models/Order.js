const mongoose = require('mongoose');
const { ORDER_STATUS_LIST } = require('../constants');

/**
 * Adresse de commande (snapshot)
 */
const orderAddressSchema = new mongoose.Schema(
  {
    firstName: { type: String, required: true },
    lastName: { type: String, required: true },
    company: String,
    street: { type: String, required: true },
    street2: String,
    city: { type: String, required: true },
    postalCode: { type: String, required: true },
    state: String,
    country: { type: String, required: true },
    phone: { type: String, required: true },
  },
  { _id: false }
);

/**
 * Ligne de commande
 */
const orderItemSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variant: { type: mongoose.Schema.Types.ObjectId }, // optionnel, _id variante produit
    sku: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true },
    totalPrice: { type: Number, required: true },
    imageUrl: String,
  },
  { _id: true }
);

/**
 * Order - Commandes
 */
const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    guestEmail: String,
    guestFirstName: String,
    guestLastName: String,
    items: {
      type: [orderItemSchema],
      required: true,
    },
    subtotal: { type: Number, required: true },
    shippingCost: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    currency: { type: String, default: 'CHF' },
    coupon: { type: mongoose.Schema.Types.ObjectId, ref: 'Coupon' },
    couponCode: String,
    status: {
      type: String,
      enum: ORDER_STATUS_LIST,
      default: 'pending',
    },
    shippingAddress: { type: orderAddressSchema, required: true },
    billingAddress: orderAddressSchema,
    notes: String,
    adminNotes: String,
    /** Historique des statuts pour la timeline (statut, date, note optionnelle) */
    statusHistory: {
      type: [
        {
          status: { type: String, enum: ORDER_STATUS_LIST },
          at: { type: Date, default: Date.now },
          note: String,
        },
      ],
      default: undefined,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// Index (orderNumber déjà indexé via unique: true dans le schéma)
orderSchema.index({ user: 1 });
orderSchema.index({ status: 1 });
orderSchema.index({ createdAt: -1 });
orderSchema.index({ user: 1, createdAt: -1 });
orderSchema.index({ guestEmail: 1 });

module.exports = mongoose.model('Order', orderSchema);
