import { apiRequest } from './api.js';
import { requireAuth } from './auth.js';
import {
  renderNavbar,
  renderFooter,
  escapeHtml,
  formatDate,
  setAlert,
  showToast,
  showConfirmModal,
} from './ui.js';

let currentUser = null;

async function initAdmin() {
  currentUser = await requireAuth({ roles: ['admin'] });
  if (!currentUser) return;

  renderNavbar('admin', currentUser);
  renderFooter();

  await refreshAllAdminData();
}

async function refreshAllAdminData() {
  try {
    const [overview, reportsData, coursesData, usersData] = await Promise.all([
      apiRequest('/api/admin/overview'),
      apiRequest('/api/admin/reports'),
      apiRequest('/api/admin/courses'),
      apiRequest('/api/admin/users'),
    ]);

    const s = overview.stats || {};
    document.getElementById('statUsers').textContent = s.totalUsers ?? 0;
    document.getElementById('statCourses').textContent = `${s.publishedCourses ?? 0} / ${s.totalCourses ?? 0}`;
    document.getElementById('statSubs').textContent = s.activeSubscriptions ?? 0;
    document.getElementById('statPendingReports').textContent = s.pendingReports ?? 0;

    renderReports(reportsData.reports || []);
    renderAdminCourses(coursesData.courses || []);
    renderAdminUsers(usersData.users || []);
  } catch (err) {
    setAlert('adminAlert', err.message, 'danger');
  }
}

function renderReports(reports) {
  const container = document.getElementById('reportsContainer');
  if (reports.length === 0) {
    container.innerHTML = `<div class="text-muted text-center py-4">No course reports submitted.</div>`;
    return;
  }

  container.innerHTML = `
    <div class="table-responsive">
      <table class="table align-middle mb-0">
        <thead class="table-light small">
          <tr>
            <th>Course</th>
            <th>Reason &amp; Details</th>
            <th>Reported By</th>
            <th>Status</th>
            <th class="text-end">Actions</th>
          </tr>
        </thead>
        <tbody>
          ${reports
            .map((r) => {
              const badge =
                r.status === 'pending'
                  ? 'text-bg-danger'
                  : r.status === 'resolved'
                    ? 'text-bg-success'
                    : 'text-bg-secondary';

              return `
                <tr>
                  <td>
                    <div class="fw-bold small">${escapeHtml(r.course?.title || 'Deleted Course')}</div>
                    <div class="small text-muted">Status: ${escapeHtml(r.course?.status || 'N/A')}</div>
                  </td>
                  <td class="small">
                    <div class="fw-semibold">${escapeHtml(r.reason)}</div>
                    <div class="text-muted">${escapeHtml(r.details || 'No extra details')}</div>
                  </td>
                  <td class="small">
                    <div>${escapeHtml(r.reportedBy?.name || 'User')}</div>
                    <div class="text-muted">${formatDate(r.createdAt)}</div>
                  </td>
                  <td><span class="badge ${badge} text-capitalize">${escapeHtml(r.status)}</span></td>
                  <td class="text-end">
                    <div class="btn-group btn-group-sm">
                      ${
                        r.course && r.course.status === 'Published'
                          ? `<button type="button" class="btn btn-outline-danger unpublish-reported-btn" data-course-id="${escapeHtml(r.course._id)}">Unpublish Course</button>`
                          : ''
                      }
                      <button type="button" class="btn btn-outline-success resolve-report-btn" data-id="${escapeHtml(r._id)}" data-status="resolved">Resolve</button>
                      <button type="button" class="btn btn-outline-secondary resolve-report-btn" data-id="${escapeHtml(r._id)}" data-status="dismissed">Dismiss</button>
                    </div>
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('.unpublish-reported-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleCourseStatusChange(btn.dataset.courseId, 'Unpublished'));
  });

  container.querySelectorAll('.resolve-report-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleReportStatus(btn.dataset.id, btn.dataset.status));
  });
}

function renderAdminCourses(courses) {
  const container = document.getElementById('adminCoursesContainer');
  if (courses.length === 0) {
    container.innerHTML = `<div class="text-muted text-center py-4">No courses on the platform yet.</div>`;
    return;
  }

  container.innerHTML = `
    <div class="table-responsive">
      <table class="table align-middle mb-0">
        <thead class="table-light small">
          <tr>
            <th>Title</th>
            <th>Creator</th>
            <th>Status</th>
            <th>Subscribers</th>
            <th>Featured</th>
            <th class="text-end">Moderation</th>
          </tr>
        </thead>
        <tbody>
          ${courses
            .map((c) => {
              const badge =
                c.status === 'Published'
                  ? 'text-bg-success'
                  : c.status === 'Draft'
                    ? 'text-bg-warning'
                    : 'text-bg-secondary';

              return `
                <tr>
                  <td>
                    <a href="/pages/course.html?id=${escapeHtml(c._id)}" class="fw-bold text-decoration-none text-dark small">${escapeHtml(c.title)}</a>
                    <div class="small text-muted">${escapeHtml(c.category)} &bull; ${escapeHtml(c.skillLevel)}</div>
                  </td>
                  <td class="small">${escapeHtml(c.createdBy?.name || 'Unknown')}</td>
                  <td><span class="badge ${badge}">${escapeHtml(c.status)}</span></td>
                  <td class="small">${c.subscriberCount || 0}</td>
                  <td>
                    <button type="button" class="btn btn-sm ${c.isFeatured ? 'btn-warning' : 'btn-outline-secondary'} toggle-featured-btn" data-id="${escapeHtml(c._id)}" data-featured="${!c.isFeatured}">
                      ${c.isFeatured ? 'Featured' : 'Set Featured'}
                    </button>
                  </td>
                  <td class="text-end">
                    ${
                      c.status === 'Published'
                        ? `<button type="button" class="btn btn-sm btn-outline-danger admin-course-status-btn" data-id="${escapeHtml(c._id)}" data-status="Unpublished">Unpublish</button>`
                        : `<button type="button" class="btn btn-sm btn-outline-success admin-course-status-btn" data-id="${escapeHtml(c._id)}" data-status="Published">Publish</button>`
                    }
                  </td>
                </tr>
              `;
            })
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('.admin-course-status-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleCourseStatusChange(btn.dataset.id, btn.dataset.status));
  });

  container.querySelectorAll('.toggle-featured-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      handleToggleFeatured(btn.dataset.id, btn.dataset.featured === 'true')
    );
  });
}

function renderAdminUsers(users) {
  const container = document.getElementById('adminUsersContainer');
  container.innerHTML = `
    <div class="table-responsive">
      <table class="table align-middle mb-0">
        <thead class="table-light small">
          <tr>
            <th>User</th>
            <th>Email</th>
            <th>Joined</th>
            <th>Role</th>
          </tr>
        </thead>
        <tbody>
          ${users
            .map(
              (u) => `
              <tr>
                <td class="fw-semibold small">${escapeHtml(u.name)}</td>
                <td class="small text-muted">${escapeHtml(u.email)}</td>
                <td class="small text-muted">${formatDate(u.createdAt)}</td>
                <td style="width: 180px;">
                  <select class="form-select form-select-sm user-role-select" data-id="${escapeHtml(u._id)}" data-name="${escapeHtml(u.name)}" ${u._id === currentUser._id ? 'disabled' : ''}>
                    <option value="learner" ${u.role === 'learner' ? 'selected' : ''}>learner</option>
                    <option value="creator" ${u.role === 'creator' ? 'selected' : ''}>creator</option>
                    <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option>
                  </select>
                </td>
              </tr>
            `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('.user-role-select').forEach((sel) => {
    sel.addEventListener('change', async () => {
      const confirmed = await showConfirmModal({
        title: 'Change User Role',
        message: `Change ${sel.dataset.name}'s role to "${sel.value}"?`,
        confirmLabel: 'Update Role',
        confirmVariant: 'primary',
      });
      if (!confirmed) {
        await refreshAllAdminData();
        return;
      }
      try {
        const res = await apiRequest(`/api/admin/users/${encodeURIComponent(sel.dataset.id)}/role`, {
          method: 'PUT',
          body: { role: sel.value },
        });
        showToast(res.message);
        await refreshAllAdminData();
      } catch (err) {
        showToast(err.message, 'danger');
        await refreshAllAdminData();
      }
    });
  });
}

async function handleCourseStatusChange(courseId, nextStatus) {
  if (nextStatus === 'Unpublished') {
    const confirmed = await showConfirmModal({
      title: 'Unpublish Course',
      message: 'Unpublishing this course hides it from public discovery. Continue?',
      confirmLabel: 'Unpublish',
    });
    if (!confirmed) return;
  }

  try {
    const res = await apiRequest(`/api/admin/courses/${encodeURIComponent(courseId)}/status`, {
      method: 'PUT',
      body: { status: nextStatus },
    });
    showToast(res.message);
    await refreshAllAdminData();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handleToggleFeatured(courseId, isFeatured) {
  try {
    const res = await apiRequest(`/api/admin/courses/${encodeURIComponent(courseId)}/status`, {
      method: 'PUT',
      body: { isFeatured },
    });
    showToast(res.message);
    await refreshAllAdminData();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handleReportStatus(reportId, status) {
  try {
    const res = await apiRequest(`/api/admin/reports/${encodeURIComponent(reportId)}`, {
      method: 'PUT',
      body: { status },
    });
    showToast(res.message);
    await refreshAllAdminData();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

initAdmin();
