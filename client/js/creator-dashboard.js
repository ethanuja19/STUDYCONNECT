import { apiRequest } from './api.js';
import { requireAuth } from './auth.js';
import {
  renderNavbar,
  renderFooter,
  escapeHtml,
  formatCurrency,
  formatBillingPeriod,
  setAlert,
  showToast,
  showConfirmModal,
} from './ui.js';

async function initCreatorDashboard() {
  const user = await requireAuth({ roles: ['creator', 'admin'] });
  if (!user) return;

  renderNavbar('creator', user);
  renderFooter();

  await loadCreatorDashboard();
}

async function loadCreatorDashboard() {
  const container = document.getElementById('creatorCoursesContainer');
  try {
    const data = await apiRequest('/api/courses/creator/dashboard');
    const s = data.summary || {};

    document.getElementById('statTotalCourses').textContent = s.totalCourses ?? 0;
    document.getElementById('statPublishedCourses').textContent = s.publishedCourses ?? 0;
    document.getElementById('statActiveSubscribers').textContent = s.totalActiveSubscribers ?? 0;
    document.getElementById('statLessonCompletions').textContent = s.totalLessonCompletions ?? 0;

    if (!data.courses || data.courses.length === 0) {
      container.innerHTML = `
        <div class="text-center py-5">
          <i class="bi bi-easel fs-1 text-primary d-block mb-2"></i>
          <h5 class="fw-bold">You haven't created any courses yet</h5>
          <p class="text-muted small mb-3">Start by creating a course draft, adding free preview lessons, and publishing when ready.</p>
          <a href="/pages/course-editor.html" class="btn btn-primary btn-sm">Create Your First Course</a>
        </div>
      `;
      return;
    }

    container.innerHTML = `
      <div class="table-responsive">
        <table class="table align-middle mb-0">
          <thead class="table-light small">
            <tr>
              <th>Course</th>
              <th>Status</th>
              <th>Pricing</th>
              <th>Lessons</th>
              <th>Subscribers</th>
              <th>Engagement</th>
              <th class="text-end">Actions</th>
            </tr>
          </thead>
          <tbody>
            ${data.courses.map(renderCourseRow).join('')}
          </tbody>
        </table>
      </div>
    `;

    container.querySelectorAll('.toggle-publish-btn').forEach((btn) => {
      btn.addEventListener('click', () =>
        handlePublishToggle(btn.dataset.id, btn.dataset.nextStatus)
      );
    });

    container.querySelectorAll('.delete-course-btn').forEach((btn) => {
      btn.addEventListener('click', () => handleDeleteCourse(btn.dataset.id, btn.dataset.title));
    });
  } catch (err) {
    setAlert('creatorAlert', err.message, 'danger');
    container.innerHTML = '';
  }
}

function renderCourseRow(c) {
  const statusBadge =
    c.status === 'Published'
      ? 'text-bg-success'
      : c.status === 'Draft'
        ? 'text-bg-warning'
        : 'text-bg-secondary';

  const nextStatus = c.status === 'Published' ? 'Unpublished' : 'Published';
  const publishBtnLabel = c.status === 'Published' ? 'Unpublish' : 'Publish';

  return `
    <tr>
      <td>
        <div class="fw-bold">${escapeHtml(c.title)}</div>
        <div class="small text-muted">${escapeHtml(c.category)} &bull; ${escapeHtml(c.skillLevel)}</div>
      </td>
      <td><span class="badge ${statusBadge}">${escapeHtml(c.status)}</span></td>
      <td class="small fw-semibold">${formatCurrency(c.subscriptionPrice)}${formatBillingPeriod(c.billingPeriod)}</td>
      <td class="small">
        ${c.totalLessons} total
        <div class="text-muted">${c.freePreviewCount} free preview</div>
      </td>
      <td class="small fw-semibold">${c.activeSubscribers}</td>
      <td class="small">
        <div>${c.lessonCompletions} completions</div>
        <div class="text-muted">${c.reviewCount > 0 ? `${Number(c.averageRating).toFixed(1)} ★ (${c.reviewCount})` : 'No reviews'}</div>
      </td>
      <td class="text-end">
        <div class="btn-group btn-group-sm">
          <a href="/pages/course.html?id=${escapeHtml(c._id)}" class="btn btn-outline-secondary" title="View Course">View</a>
          <a href="/pages/course-editor.html?id=${escapeHtml(c._id)}" class="btn btn-outline-primary">Edit</a>
          <button type="button" class="btn btn-outline-${c.status === 'Published' ? 'warning' : 'success'} toggle-publish-btn" data-id="${escapeHtml(c._id)}" data-next-status="${nextStatus}">
            ${publishBtnLabel}
          </button>
          <button type="button" class="btn btn-outline-danger delete-course-btn" data-id="${escapeHtml(c._id)}" data-title="${escapeHtml(c.title)}">
            Delete
          </button>
        </div>
      </td>
    </tr>
  `;
}

async function handlePublishToggle(id, nextStatus) {
  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(id)}/publish`, {
      method: 'POST',
      body: { status: nextStatus },
    });
    showToast(res.message);
    await loadCreatorDashboard();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handleDeleteCourse(id, title) {
  const confirmed = await showConfirmModal({
    title: 'Delete Course',
    message: `Are you sure you want to permanently delete "${title}"? Active subscriptions and reviews for this course will also be affected.`,
    confirmLabel: 'Delete Course',
  });
  if (!confirmed) return;

  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    showToast(res.message);
    await loadCreatorDashboard();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

initCreatorDashboard();
