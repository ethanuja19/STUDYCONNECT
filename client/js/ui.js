import { API_BASE_URL, resolveAssetUrl } from './api.js';
import { getStoredUser, logoutUser } from './auth.js';

export function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return num === 0 ? 'Free' : `$${num.toFixed(num % 1 === 0 ? 0 : 2)}`;
}

export function formatBillingPeriod(period) {
  if (period === 'yearly') return '/yr';
  if (period === 'quarterly') return '/qtr';
  return '/mo';
}

export function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function getInitials(name) {
  return (name || 'U')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join('');
}

export function renderAvatar(user, sizeClass = '') {
  if (user?.profilePhoto) {
    return `<img src="${escapeHtml(user.profilePhoto)}" alt="${escapeHtml(user.name)}" class="avatar-circle ${sizeClass}" />`;
  }
  return `<span class="avatar-circle ${sizeClass}">${escapeHtml(getInitials(user?.name))}</span>`;
}

export function renderStars(rating) {
  const r = Number(rating || 0);
  if (!r) return '<span class="text-muted small">New</span>';
  return `<span class="text-warning fw-semibold"><i class="bi bi-star-fill me-1"></i>${r.toFixed(1)}</span>`;
}

export function renderNavbar(activePage = '', userOverride = undefined) {
  const container = document.getElementById('navbar-root');
  if (!container) return;

  const user = userOverride !== undefined ? userOverride : getStoredUser();

  const navLinks = [
    `<li class="nav-item"><a class="nav-link ${activePage === 'home' ? 'active fw-semibold' : ''}" href="/index.html">Home</a></li>`,
    `<li class="nav-item"><a class="nav-link ${activePage === 'courses' ? 'active fw-semibold' : ''}" href="/pages/courses.html">Browse Courses</a></li>`,
  ];

  if (user) {
    navLinks.push(
      `<li class="nav-item"><a class="nav-link ${activePage === 'learner' ? 'active fw-semibold' : ''}" href="/pages/learner-dashboard.html">My Learning</a></li>`
    );
    if (user.role === 'creator' || user.role === 'admin') {
      navLinks.push(
        `<li class="nav-item"><a class="nav-link ${activePage === 'creator' ? 'active fw-semibold' : ''}" href="/pages/creator-dashboard.html">Creator Studio</a></li>`
      );
    }
    if (user.role === 'admin') {
      navLinks.push(
        `<li class="nav-item"><a class="nav-link ${activePage === 'admin' ? 'active fw-semibold' : ''}" href="/pages/admin.html">Admin</a></li>`
      );
    }
  }

  const rightSection = user
    ? `
      <div class="dropdown">
        <button class="btn btn-light border dropdown-toggle d-flex align-items-center gap-2 rounded-pill px-3" type="button" data-bs-toggle="dropdown" aria-expanded="false">
          ${renderAvatar(user)}
          <span class="small fw-semibold d-none d-sm-inline">${escapeHtml(user.name)}</span>
          <span class="badge text-bg-secondary text-capitalize">${escapeHtml(user.role)}</span>
        </button>
        <ul class="dropdown-menu dropdown-menu-end shadow-sm">
          <li><a class="dropdown-item" href="/pages/learner-dashboard.html"><i class="bi bi-book me-2"></i>Learner Dashboard</a></li>
          ${
            user.role === 'creator' || user.role === 'admin'
              ? `<li><a class="dropdown-item" href="/pages/creator-dashboard.html"><i class="bi bi-easel2 me-2"></i>Creator Dashboard</a></li>`
              : ''
          }
          <li><a class="dropdown-item" href="/pages/subscriptions.html"><i class="bi bi-credit-card me-2"></i>Subscriptions</a></li>
          <li><a class="dropdown-item" href="/pages/profile.html"><i class="bi bi-person me-2"></i>My Profile</a></li>
          ${
            user.role === 'admin'
              ? `<li><hr class="dropdown-divider"></li><li><a class="dropdown-item text-danger" href="/pages/admin.html"><i class="bi bi-shield-lock me-2"></i>Admin Panel</a></li>`
              : ''
          }
          <li><hr class="dropdown-divider"></li>
          <li><button class="dropdown-item text-danger" id="navLogoutBtn" type="button"><i class="bi bi-box-arrow-right me-2"></i>Log Out</button></li>
        </ul>
      </div>
    `
    : `
      <div class="d-flex gap-2">
        <a href="/pages/login.html" class="btn btn-outline-secondary btn-sm px-3">Log In</a>
        <a href="/pages/register.html" class="btn btn-primary btn-sm px-3">Get Started</a>
      </div>
    `;

  container.innerHTML = `
    <nav class="navbar navbar-expand-lg bg-white border-bottom sticky-top">
      <div class="container py-1">
        <a class="navbar-brand d-flex align-items-center gap-2 text-dark" href="/index.html">
          <span class="badge bg-primary rounded-3 p-2"><i class="bi bi-mortarboard-fill"></i></span>
          <span>SkillConnect</span>
        </a>
        <button class="navbar-toggler" type="button" data-bs-toggle="collapse" data-bs-target="#mainNav" aria-controls="mainNav" aria-expanded="false" aria-label="Toggle navigation">
          <span class="navbar-toggler-icon"></span>
        </button>
        <div class="collapse navbar-collapse" id="mainNav">
          <ul class="navbar-nav me-auto mb-2 mb-lg-0 ms-lg-3">
            ${navLinks.join('')}
          </ul>
          <div class="d-flex align-items-center">
            ${rightSection}
          </div>
        </div>
      </div>
    </nav>
  `;

  const logoutBtn = document.getElementById('navLogoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', logoutUser);
  }
}

export function renderFooter() {
  const footer = document.getElementById('footer-root');
  if (!footer) return;
  footer.innerHTML = `
    <footer class="sc-footer py-4 mt-5">
      <div class="container d-flex flex-column flex-md-row justify-content-between align-items-center gap-3">
        <div class="text-muted small">
          <strong class="text-dark">SkillConnect</strong> &mdash; Share knowledge, preview lessons freely, and subscribe to learn deeper.
        </div>
        <div class="d-flex gap-3 small">
          <a href="/pages/courses.html" class="text-decoration-none text-muted">Browse Courses</a>
          <a href="/pages/register.html" class="text-decoration-none text-muted">Become a Creator</a>
          <a href="/pages/subscriptions.html" class="text-decoration-none text-muted">Subscriptions</a>
        </div>
      </div>
    </footer>
  `;
}

export function renderCourseCard(course) {
  const thumb = resolveAssetUrl(course.thumbnail);
  const creatorName = course.createdBy?.name || 'SkillConnect Creator';
  const ratingHtml =
    course.reviewCount > 0
      ? `<span class="text-warning small fw-semibold"><i class="bi bi-star-fill me-1"></i>${Number(course.averageRating).toFixed(1)} <span class="text-muted fw-normal">(${course.reviewCount})</span></span>`
      : `<span class="text-muted small">No reviews yet</span>`;

  const priceHtml =
    course.subscriptionPrice === 0
      ? `<span class="fw-bold text-success">Free</span>`
      : `<span class="fw-bold text-dark">${formatCurrency(course.subscriptionPrice)}<span class="text-muted fw-normal small">${formatBillingPeriod(course.billingPeriod)}</span></span>`;

  return `
    <div class="col-md-6 col-lg-4">
      <div class="course-card h-100 d-flex flex-column">
        <div class="position-relative">
          <img src="${escapeHtml(thumb)}" alt="${escapeHtml(course.title)}" class="course-card-img" onerror="this.src='/images/course-default.svg'" />
          <span class="badge bg-dark bg-opacity-75 position-absolute top-0 start-0 m-2">${escapeHtml(course.category)}</span>
          ${
            course.freePreviewCount > 0
              ? `<span class="badge bg-success position-absolute top-0 end-0 m-2"><i class="bi bi-play-circle me-1"></i>${course.freePreviewCount} Free Preview${course.freePreviewCount > 1 ? 's' : ''}</span>`
              : ''
          }
        </div>
        <div class="p-3 d-flex flex-column flex-grow-1">
          <div class="d-flex justify-content-between align-items-center mb-2">
            <span class="badge text-bg-light border text-secondary">${escapeHtml(course.skillLevel)}</span>
            ${ratingHtml}
          </div>
          <h5 class="fw-bold fs-6 mb-1">
            <a href="/pages/course.html?id=${escapeHtml(course._id)}" class="text-decoration-none text-dark stretched-link">${escapeHtml(course.title)}</a>
          </h5>
          <p class="text-muted small line-clamp-2 mb-3">${escapeHtml(course.shortDescription)}</p>
          <div class="mt-auto pt-2 border-top d-flex justify-content-between align-items-center">
            <div class="small text-muted text-truncate me-2">
              <i class="bi bi-person-circle me-1"></i>${escapeHtml(creatorName)}
            </div>
            <div>${priceHtml}</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function showToast(message, type = 'success') {
  let wrapper = document.getElementById('scToastContainer');
  if (!wrapper) {
    wrapper = document.createElement('div');
    wrapper.id = 'scToastContainer';
    wrapper.className = 'toast-container-custom d-flex flex-column gap-2';
    document.body.appendChild(wrapper);
  }

  const bgClass =
    type === 'danger' || type === 'error'
      ? 'text-bg-danger'
      : type === 'warning'
        ? 'text-bg-warning'
        : 'text-bg-success';

  const toastEl = document.createElement('div');
  toastEl.className = `toast align-items-center ${bgClass} border-0 shadow`;
  toastEl.setAttribute('role', 'alert');
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body">${escapeHtml(message)}</div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast" aria-label="Close"></button>
    </div>
  `;
  wrapper.appendChild(toastEl);

  const toast = new window.bootstrap.Toast(toastEl, { delay: 3800 });
  toast.show();
  toastEl.addEventListener('hidden.bs.toast', () => toastEl.remove());
}

export function showConfirmModal({
  title = 'Confirm Action',
  message = 'Are you sure you want to continue?',
  confirmLabel = 'Confirm',
  confirmVariant = 'danger',
}) {
  return new Promise((resolve) => {
    let modalEl = document.getElementById('scConfirmModal');
    if (modalEl) modalEl.remove();

    modalEl = document.createElement('div');
    modalEl.id = 'scConfirmModal';
    modalEl.className = 'modal fade';
    modalEl.tabIndex = -1;
    modalEl.innerHTML = `
      <div class="modal-dialog modal-dialog-centered">
        <div class="modal-content">
          <div class="modal-header">
            <h5 class="modal-title fw-bold">${escapeHtml(title)}</h5>
            <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
          </div>
          <div class="modal-body text-secondary">${escapeHtml(message)}</div>
          <div class="modal-footer">
            <button type="button" class="btn btn-light border" data-bs-dismiss="modal">Cancel</button>
            <button type="button" class="btn btn-${escapeHtml(confirmVariant)}" id="scConfirmModalBtn">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modalEl);

    const modal = new window.bootstrap.Modal(modalEl);
    let resolved = false;

    document.getElementById('scConfirmModalBtn').addEventListener('click', () => {
      resolved = true;
      modal.hide();
      resolve(true);
    });

    modalEl.addEventListener('hidden.bs.modal', () => {
      modalEl.remove();
      if (!resolved) resolve(false);
    });

    modal.show();
  });
}

export function setAlert(containerId, message, type = 'danger') {
  const el = document.getElementById(containerId);
  if (!el) return;
  if (!message) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `<div class="alert alert-${escapeHtml(type)} alert-dismissible fade show" role="alert">
    ${escapeHtml(message)}
    <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
  </div>`;
}
