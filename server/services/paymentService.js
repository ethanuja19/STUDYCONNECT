const crypto = require('crypto');
const config = require('../config/env');

function isPaymentProviderConfigured() {
  return Boolean(config.paymentSecretKey && config.paymentSecretKey.startsWith('sk_'));
}

function getBillingIntervalForStripe(billingPeriod) {
  if (billingPeriod === 'yearly') return { interval: 'year', interval_count: 1 };
  if (billingPeriod === 'quarterly') return { interval: 'month', interval_count: 3 };
  return { interval: 'month', interval_count: 1 };
}

async function createCheckoutSession({ user, course, successUrl, cancelUrl }) {
  if (!isPaymentProviderConfigured()) {
    return {
      mode: 'mock',
      provider: 'mock',
      sessionId: `mock_sess_${crypto.randomBytes(10).toString('hex')}`,
      checkoutUrl: null,
      notice:
        'Local development Mock Checkout active. No real payment or card data is processed.',
    };
  }

  const intervalConfig = getBillingIntervalForStripe(course.billingPeriod);
  const params = new URLSearchParams();
  params.append('mode', 'subscription');
  params.append('success_url', successUrl);
  params.append('cancel_url', cancelUrl);
  params.append('customer_email', user.email);
  params.append('metadata[userId]', user._id.toString());
  params.append('metadata[courseId]', course._id.toString());
  params.append('line_items[0][quantity]', '1');
  params.append('line_items[0][price_data][currency]', 'usd');
  params.append('line_items[0][price_data][unit_amount]', String(Math.round(course.subscriptionPrice * 100)));
  params.append('line_items[0][price_data][product_data][name]', course.title);
  params.append('line_items[0][price_data][recurring][interval]', intervalConfig.interval);
  params.append(
    'line_items[0][price_data][recurring][interval_count]',
    String(intervalConfig.interval_count)
  );

  const response = await fetch('https://studyconnect-backend-wyh2.onrender.com', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.paymentSecretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Failed to create Stripe test checkout session.');
  }

  return {
    mode: 'stripe_test',
    provider: 'stripe',
    sessionId: data.id,
    checkoutUrl: data.url,
    notice: 'Stripe Test Mode Checkout session created.',
  };
}

async function retrieveCheckoutSession(sessionId) {
  if (!isPaymentProviderConfigured()) {
    return null;
  }
  const response = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
    {
      headers: {
        Authorization: `Bearer ${config.paymentSecretKey}`,
      },
    }
  );
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error?.message || 'Unable to verify payment session.');
  }
  return data;
}

function verifyStripeWebhookSignature(rawBody, signatureHeader) {
  if (!config.paymentWebhookSecret || !signatureHeader) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((pair) => {
      const [k, v] = pair.split('=');
      return [k, v];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const payload = `${parts.t}.${rawBody}`;
  const expected = crypto
    .createHmac('sha256', config.paymentWebhookSecret)
    .update(payload, 'utf8')
    .digest('hex');

  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
  } catch {
    return false;
  }
}

module.exports = {
  isPaymentProviderConfigured,
  createCheckoutSession,
  retrieveCheckoutSession,
  verifyStripeWebhookSignature,
};
