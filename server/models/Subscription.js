const mongoose = require('mongoose');

const subscriptionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    course: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'cancelled', 'expired', 'pending'],
      default: 'active',
    },
    startDate: {
      type: Date,
      default: Date.now,
    },
    endDate: {
      type: Date,
      default: null,
    },
    nextBillingDate: {
      type: Date,
      default: null,
    },
    paymentProvider: {
      type: String,
      enum: ['mock', 'stripe'],
      default: 'mock',
    },
    providerSessionId: {
      type: String,
      default: '',
    },
    providerSubscriptionId: {
      type: String,
      default: '',
    },
    amountPaid: {
      type: Number,
      default: 0,
    },
    billingPeriod: {
      type: String,
      enum: ['monthly', 'quarterly', 'yearly'],
      default: 'monthly',
    },
  },
  { timestamps: true }
);

subscriptionSchema.index({ user: 1, course: 1, status: 1 });

module.exports = mongoose.model('Subscription', subscriptionSchema);
