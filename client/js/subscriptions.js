import { apiRequest } from './api.js';
import { requireAuth } from './auth.js';
import {
  renderNavbar,
  renderFooter,
  escapeHtml,
  formatCurrency,
  formatBillingPeriod,
  formatDate,
  setAlert,
  showToast,
  showConfirmModal,
} from './ui.js';

async function initSubscriptions() {
  const user = await requireAuth();
  if (!user) return;

  renderNavbar('subscriptions', user);
  renderFooter();

  await loadPaymentBanner();
  await loadSubscriptions();
}

async function loadPaymentBanner() {
  const banner = document.getElementById('paymentModeNotice');
  try {
    const cfg = await apiRequest('/api/subscriptions/config');
    banner.innerHTML =
      cfg.paymentMode === 'stripe_test'
        ? `<i class="bi bi-shield-check text-primary me-2"></i><strong>Stripe Test Mode:</strong> ${escapeHtml(cfg.message)}`
        : `<i class="bi bi-info-circle text-warning me-2"></i><strong>Local Development Mock Checkout:</strong> ${escapeHtml(cfg.message)}`;
  } catch {
    banner.classList.add('d-none');
  }
}

async function loadSubscriptions() {
  const activeEl = document.getElementById('activeSubsContainer');
  const pastEl = document.getElementById('pastSubsContainer');

  try {
    const data = await apiRequest('/api/subscriptions/me');

    if (!data.active || data.active.length === 0) {
      activeEl.innerHTML = `
        <div class="stat-card p-4 text-center">
          <h5 class="fw-bold mb-1">No active subscriptions</h5>
          <p class="text-muted small mb-3">Explore published courses and subscribe whenever you're ready.</p>
          <a href="/pages/courses.html" class="btn btn-outline-primary btn-sm">Discover Courses</a>
        </div>
      `;
    } else {
      activeEl.innerHTML = data.active.map((sub) => renderSubscriptionCard(sub, true)).join('');
      activeEl.querySelectorAll('.cancel-sub-btn').forEach((btn) => {
        btn.addEventListener('click', () => handleCancel(btn.dataset.id));
      });
    }

    if (!data.past || data.past.length === 0) {
      pastEl.innerHTML = `<div class="text-muted small">No past or cancelled subscriptions.</div>`;
    } else {
      pastEl.innerHTML = data.past.map((sub) => renderSubscriptionCard(sub, false)).join('');
    }
  } catch (err) {
    setAlert('subsAlert', err.message, 'danger');
  }
}

function renderSubscriptionCard(sub, isActive) {
  const c = sub.course;
  const title = c ? c.title : 'Course removed';
  const creator = c?.createdBy?.name || 'Creator';

  return `
    <div class="stat-card p-3 p-md-4 d-flex flex-column flex-md-row justify-content-between align-items-md-center gap-3">
      <div>
        <div class="d-flex flex-wrap align-items-center gap-2 mb-1">
          <span class="badge ${isActive ? 'text-bg-success' : 'text-bg-secondary'} text-capitalize">${escapeHtml(sub.status)}</span>
          <span class="badge text-bg-light border text-secondary">${
            sub.paymentProvider === 'mock' ? 'Mock Checkout (Dev)' : 'Stripe Test'
          }</span>
        </div>
        <h3 class="h6 fw-bold mb-1">
          ${
            c
              ? `<a href="/pages/course.html?id=${escapeHtml(c._id)}" class="text-decoration-none text-dark">${escapeHtml(title)}</a>`
              : escapeHtml(title)
          }
        </h3>
        <div class="small text-muted">
          Creator: ${escapeHtml(creator)} &bull;
          Plan: <strong>${formatCurrency(sub.amountPaid)}${formatBillingPeriod(sub.billingPeriod)}</strong> &bull;
          Started: ${formatDate(sub.startDate)}
          ${
            isActive && sub.nextBillingDate
              ? ` &bull; Next billing: ${formatDate(sub.nextBillingDate)}`
              : sub.endDate
                ? ` &bull; Ended: ${formatDate(sub.endDate)}`
                : ''
          }
        </div>
      </div>
      <div class="d-flex gap-2 flex-shrink-0">
        ${
          c
            ? `<a href="/pages/course.html?id=${escapeHtml(c._id)}" class="btn btn-outline-primary btn-sm">Open Course</a>`
            : ''
        }
        ${
          isActive
            ? `<button type="button" class="btn btn-outline-danger btn-sm cancel-sub-btn" data-id="${escapeHtml(sub._id)}">Cancel Subscription</button>`
            : ''
        }
      </div>
    </div>
  `;
}

async function handleCancel(subId) {
  const confirmed = await showConfirmModal({
    title: 'Cancel Subscription',
    message: 'Cancelling will immediately end your access to subscriber-only lessons in this course. Continue?',
    confirmLabel: 'Yes, Cancel Subscription',
  });
  if (!confirmed) return;

  try {
    const res = await apiRequest(`/api/subscriptions/${encodeURIComponent(subId)}`, {
      method: 'DELETE',
    });
    showToast(res.message);
    await loadSubscriptions();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

initSubscriptions();
