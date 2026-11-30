import { apiRequest, resolveAssetUrl } from './api.js';
import { requireAuth } from './auth.js';
import {
  renderNavbar,
  renderFooter,
  renderCourseCard,
  escapeHtml,
  formatDate,
  setAlert,
} from './ui.js';

async function initLearnerDashboard() {
  const user = await requireAuth();
  if (!user) return;

  renderNavbar('learner', user);
  renderFooter();
  document.getElementById('learnerGreeting').textContent = `Welcome back, ${user.name}. Continue where you left off.`;

  try {
    const data = await apiRequest('/api/users/me/dashboard');

    const totalCompleted = (data.coursesLearning || []).reduce(
      (sum, item) => sum + (item.progress?.completedCount || 0),
      0
    );

    document.getElementById('statActiveSubs').textContent = data.activeSubscriptionsCount ?? 0;
    document.getElementById('statCoursesLearning').textContent = (data.coursesLearning || []).length;
    document.getElementById('statLessonsCompleted').textContent = totalCompleted;

    renderCoursesLearning(data.coursesLearning || []);
    renderRecentlyViewed(data.recentlyViewed || []);
    renderRecommended(data.recommendedCourses || []);
  } catch (err) {
    setAlert('learnerAlert', err.message, 'danger');
  }
}

function renderCoursesLearning(items) {
  const container = document.getElementById('learningCoursesContainer');
  if (items.length === 0) {
    container.innerHTML = `
      <div class="col-12">
        <div class="stat-card p-5 text-center">
          <i class="bi bi-journal-bookmark fs-1 text-primary d-block mb-2"></i>
          <h5 class="fw-bold">No active course subscriptions yet</h5>
          <p class="text-muted small mb-3">Preview courses for free and subscribe to unlock full curricula and progress tracking.</p>
          <a href="/pages/courses.html" class="btn btn-primary btn-sm">Browse Courses</a>
        </div>
      </div>
    `;
    return;
  }

  container.innerHTML = items
    .map((item) => {
      const c = item.course;
      const p = item.progress;
      const thumb = resolveAssetUrl(c.thumbnail);
      return `
        <div class="col-md-6">
          <div class="stat-card overflow-hidden h-100 d-flex flex-column">
            <div class="row g-0 h-100">
              <div class="col-sm-4">
                <img src="${escapeHtml(thumb)}" alt="${escapeHtml(c.title)}" class="w-100 h-100" style="min-height: 150px; object-fit: cover;" onerror="this.src='/images/course-default.svg'" />
              </div>
              <div class="col-sm-8 p-3 d-flex flex-column">
                <div class="d-flex justify-content-between align-items-center mb-1">
                  <span class="badge text-bg-light border text-secondary">${escapeHtml(c.category)}</span>
                  <span class="badge text-bg-success">${escapeHtml(item.paymentProvider === 'mock' ? 'Mock Dev Sub' : 'Active')}</span>
                </div>
                <h3 class="h6 fw-bold mb-1">${escapeHtml(c.title)}</h3>
                <div class="small text-muted mb-2">By ${escapeHtml(c.createdBy?.name || 'Creator')}</div>
                <div class="mb-2 mt-auto">
                  <div class="d-flex justify-content-between small fw-semibold mb-1">
                    <span>Progress</span>
                    <span>${p.completedCount}/${p.totalLessons} lessons (${p.percentage}%)</span>
                  </div>
                  <div class="progress" style="height: 7px;">
                    <div class="progress-bar bg-success" style="width: ${p.percentage}%"></div>
                  </div>
                </div>
                <div class="d-flex justify-content-between align-items-center mt-2">
                  <span class="small text-muted">Next billing: ${formatDate(item.nextBillingDate)}</span>
                  <a href="/pages/course.html?id=${escapeHtml(c._id)}" class="btn btn-primary btn-sm">Continue</a>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderRecentlyViewed(items) {
  const container = document.getElementById('recentlyViewedContainer');
  if (items.length === 0) {
    container.innerHTML = `<div class="col-12 text-muted small">Courses you visit will appear here for quick access.</div>`;
    return;
  }
  container.innerHTML = items.map((item) => renderCourseCard(item.course)).join('');
}

function renderRecommended(courses) {
  const container = document.getElementById('recommendedContainer');
  if (courses.length === 0) {
    container.innerHTML = `<div class="col-12 text-muted small">No additional published courses to recommend right now.</div>`;
    return;
  }
  container.innerHTML = courses.map(renderCourseCard).join('');
}

initLearnerDashboard();
