const Course = require('../models/Course');
const Subscription = require('../models/Subscription');
const config = require('../config/env');
const { ApiError } = require('../middleware/errorHandler');
const {
  hasActiveSubscription,
  recalculateCourseStats,
  calculateNextBillingDate,
} = require('../services/accessService');
const {
  isPaymentProviderConfigured,
  createCheckoutSession,
  retrieveCheckoutSession,
  verifyStripeWebhookSignature,
} = require('../services/paymentService');

async function getPaymentConfig(_req, res) {
  const configured = isPaymentProviderConfigured();
  return res.status(200).json({
    paymentMode: configured ? 'stripe_test' : 'mock',
    provider: configured ? 'stripe' : 'mock',
    message: configured
      ? 'Payment provider configured in test mode.'
      : 'No external payment credentials configured. Using local development Mock Checkout.',
  });
}

async function subscribeToCourse(req, res, next) {
  try {
    const course = await Course.findById(req.params.courseId);
    if (!course || course.status !== 'Published') {
      throw new ApiError(404, 'Published course not found.');
    }

    if (course.createdBy.toString() === req.user._id.toString()) {
      throw new ApiError(400, 'You are the creator of this course and already have full access.');
    }

    const alreadyActive = await hasActiveSubscription(req.user._id, course._id);
    if (alreadyActive) {
      throw new ApiError(409, 'You already have an active subscription to this course.');
    }

    const baseUrl = config.clientUrl.replace(/\/$/, '');
    const session = await createCheckoutSession({
      user: req.user,
      course,
      successUrl: `${baseUrl}/pages/course.html?id=${course._id}&checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${baseUrl}/pages/course.html?id=${course._id}&checkout=cancelled`,
    });

    const now = new Date();
    const nextBillingDate = calculateNextBillingDate(now, course.billingPeriod);

    if (session.mode === 'mock') {
      const subscription = await Subscription.create({
        user: req.user._id,
        course: course._id,
        status: 'active',
        startDate: now,
        endDate: null,
        nextBillingDate,
        paymentProvider: 'mock',
        providerSessionId: session.sessionId,
        amountPaid: course.subscriptionPrice,
        billingPeriod: course.billingPeriod,
      });

      await recalculateCourseStats(course._id);

      return res.status(201).json({
        mode: 'mock',
        message: 'Development subscription activated via Mock Checkout (no real payment processed).',
        notice: session.notice,
        subscription,
      });
    }

    const pendingSub = await Subscription.create({
      user: req.user._id,
      course: course._id,
      status: 'pending',
      startDate: now,
      nextBillingDate,
      paymentProvider: 'stripe',
      providerSessionId: session.sessionId,
      amountPaid: course.subscriptionPrice,
      billingPeriod: course.billingPeriod,
    });

    return res.status(200).json({
      mode: 'stripe_test',
      message: 'Redirecting to payment provider test checkout...',
      checkoutUrl: session.checkoutUrl,
      sessionId: session.sessionId,
      subscriptionId: pendingSub._id,
    });
  } catch (err) {
    return next(err);
  }
}

async function confirmStripeSession(req, res, next) {
  try {
    const { sessionId } = req.body;
    if (!sessionId) throw new ApiError(400, 'Session ID is required.');

    const sub = await Subscription.findOne({
      providerSessionId: sessionId,
      user: req.user._id,
    });
    if (!sub) throw new ApiError(404, 'Subscription checkout session not found.');

    if (sub.status === 'active') {
      return res.status(200).json({ message: 'Subscription is already active.', subscription: sub });
    }

    const session = await retrieveCheckoutSession(sessionId);
    if (!session || session.payment_status !== 'paid') {
      throw new ApiError(400, 'Payment has not been completed yet.');
    }

    sub.status = 'active';
    sub.providerSubscriptionId = session.subscription || '';
    sub.startDate = new Date();
    sub.nextBillingDate = calculateNextBillingDate(sub.startDate, sub.billingPeriod);
    await sub.save();
    await recalculateCourseStats(sub.course);

    return res.status(200).json({
      message: 'Subscription confirmed and activated.',
      subscription: sub,
    });
  } catch (err) {
    return next(err);
  }
}

async function handleStripeWebhook(req, res, next) {
  try {
    const sig = req.headers['stripe-signature'];
    const rawBody = req.rawBody;
    if (!verifyStripeWebhookSignature(rawBody, sig)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const event = JSON.parse(rawBody);
    if (event.type === 'checkout.session.completed') {
      const sessionObj = event.data?.object;
      if (sessionObj?.id) {
        const sub = await Subscription.findOne({ providerSessionId: sessionObj.id });
        if (sub && sub.status !== 'active') {
          sub.status = 'active';
          sub.providerSubscriptionId = sessionObj.subscription || '';
          await sub.save();
          await recalculateCourseStats(sub.course);
        }
      }
    }

    return res.status(200).json({ received: true });
  } catch (err) {
    return next(err);
  }
}

async function getMySubscriptions(req, res, next) {
  try {
    const subscriptions = await Subscription.find({ user: req.user._id })
      .populate({
        path: 'course',
        select:
          'title shortDescription thumbnail category skillLevel subscriptionPrice billingPeriod status averageRating createdBy',
        populate: { path: 'createdBy', select: 'name profilePhoto' },
      })
      .sort({ createdAt: -1 })
      .lean();

    const active = subscriptions.filter((s) => s.status === 'active');
    const past = subscriptions.filter((s) => s.status !== 'active');

    return res.status(200).json({
      subscriptions,
      active,
      past,
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelSubscription(req, res, next) {
  try {
    const subscription = await Subscription.findById(req.params.id);
    if (!subscription) {
      throw new ApiError(404, 'Subscription not found.');
    }

    if (
      subscription.user.toString() !== req.user._id.toString() &&
      req.user.role !== 'admin'
    ) {
      throw new ApiError(403, 'You do not have permission to cancel this subscription.');
    }

    if (subscription.status === 'cancelled') {
      return res.status(200).json({
        message: 'Subscription is already cancelled.',
        subscription,
      });
    }

    subscription.status = 'cancelled';
    subscription.endDate = new Date();
    subscription.nextBillingDate = null;
    await subscription.save();

    await recalculateCourseStats(subscription.course);

    return res.status(200).json({
      message: 'Subscription cancelled successfully. Subscriber-only access has ended.',
      subscription,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPaymentConfig,
  subscribeToCourse,
  confirmStripeSession,
  handleStripeWebhook,
  getMySubscriptions,
  cancelSubscription,
};
