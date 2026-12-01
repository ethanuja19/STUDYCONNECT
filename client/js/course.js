import { apiRequest, getToken, API_BASE_URL, resolveAssetUrl } from './api.js';
import { syncCurrentUser } from './auth.js';
import {
  renderNavbar,
  renderFooter,
  renderAvatar,
  escapeHtml,
  formatCurrency,
  formatBillingPeriod,
  formatDate,
  setAlert,
  showToast,
  showConfirmModal,
} from './ui.js';

let currentUser = null;
let currentCourse = null;
let viewerAccess = null;
let completedLessonIds = new Set();
let activeLessonId = null;
let editingReviewId = null;
let paymentConfig = { paymentMode: 'mock', message: '' };

const params = new URLSearchParams(window.location.search);
const courseId = params.get('id');

async function initCoursePage() {
  currentUser = await syncCurrentUser();
  renderNavbar('courses', currentUser);
  renderFooter();

  if (!courseId) {
    document.getElementById('courseLoading').classList.add('d-none');
    setAlert('courseAlert', 'No course ID provided in URL.', 'warning');
    return;
  }

  // Handle return from Stripe Test Mode checkout if applicable
  if (params.get('checkout') === 'success' && params.get('session_id') && currentUser) {
    try {
      await apiRequest('/api/subscriptions/confirm', {
        method: 'POST',
        body: { sessionId: params.get('session_id') },
      });
      showToast('Subscription confirmed! Full course unlocked.');
      window.history.replaceState({}, '', `/pages/course.html?id=${encodeURIComponent(courseId)}`);
    } catch (err) {
      setAlert('courseAlert', err.message, 'warning');
    }
  } else if (params.get('checkout') === 'cancelled') {
    setAlert('courseAlert', 'Checkout was cancelled before payment completed.', 'info');
  }

  await loadPaymentConfig();
  await loadCourse();
}

async function loadPaymentConfig() {
  try {
    paymentConfig = await apiRequest('/api/subscriptions/config');
  } catch {
    paymentConfig = {
      paymentMode: 'mock',
      message: 'Local development Mock Checkout active.',
    };
  }
}

async function loadCourse() {
  try {
    const data = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`);
    currentCourse = data.course;
    viewerAccess = data.viewerAccess;

    if (currentUser) {
      try {
        const prog = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/progress`);
        completedLessonIds = new Set(prog.completedLessonIds || []);
      } catch {
        completedLessonIds = new Set();
      }
    }

    document.getElementById('courseLoading').classList.add('d-none');
    document.getElementById('courseContent').classList.remove('d-none');

    renderCourseHeader();
    renderOutcomesAndRequirements();
    renderCurriculum();
    renderProgressBar();
    await loadReviews();
    setupModalsAndForms();

    // Auto-load first free preview or unlocked lesson
    const firstLesson = findFirstSelectableLesson();
    if (firstLesson) {
      selectLesson(firstLesson._id);
    }
  } catch (err) {
    document.getElementById('courseLoading').classList.add('d-none');
    setAlert('courseAlert', err.message, 'danger');
  }
}

function findFirstSelectableLesson() {
  for (const sec of currentCourse.sections || []) {
    for (const lesson of sec.lessons || []) {
      if (lesson.isFreePreview || !lesson.isLocked) return lesson;
    }
  }
  return currentCourse.sections?.[0]?.lessons?.[0] || null;
}

function renderCourseHeader() {
  document.title = `${currentCourse.title} — StudyConnect`;
  document.getElementById('courseCategoryBadge').textContent = currentCourse.category;
  document.getElementById('courseLevelBadge').textContent = currentCourse.skillLevel;

  const statusBadge = document.getElementById('courseStatusBadge');
  if (currentCourse.status !== 'Published') {
    statusBadge.classList.remove('d-none');
    statusBadge.className = 'badge text-bg-warning';
    statusBadge.textContent = currentCourse.status;
  }

  document.getElementById('courseTitle').textContent = currentCourse.title;
  document.getElementById('courseShortDesc').textContent = currentCourse.shortDescription;
  document.getElementById('courseDescription').textContent = currentCourse.description;

  const totalLessons = (currentCourse.sections || []).reduce(
    (sum, s) => sum + (s.lessons ? s.lessons.length : 0),
    0
  );
  document.getElementById('courseSubCount').textContent = currentCourse.subscriberCount || 0;
  document.getElementById('courseLessonCount').textContent = totalLessons;

  document.getElementById('courseRatingSummary').innerHTML =
    currentCourse.reviewCount > 0
      ? `<span class="text-warning fw-semibold"><i class="bi bi-star-fill me-1"></i>${Number(
          currentCourse.averageRating
        ).toFixed(1)}</span> (${currentCourse.reviewCount} review${
          currentCourse.reviewCount === 1 ? '' : 's'
        })`
      : 'No ratings yet';

  const thumb = document.getElementById('courseThumbnail');
  thumb.src = resolveAssetUrl(currentCourse.thumbnail);
  thumb.onerror = () => {
    thumb.src = '/images/course-default.svg';
  };

  document.getElementById('coursePriceDisplay').textContent = formatCurrency(
    currentCourse.subscriptionPrice
  );
  document.getElementById('coursePeriodDisplay').textContent =
    currentCourse.subscriptionPrice > 0
      ? ` ${formatBillingPeriod(currentCourse.billingPeriod)}`
      : '';

  const accessBadge = document.getElementById('accessBadge');
  const actionArea = document.getElementById('subscriptionActionArea');

  if (viewerAccess.isOwnerOrAdmin) {
    accessBadge.innerHTML = `<span class="badge text-bg-info">Creator / Admin</span>`;
    actionArea.innerHTML = `
      <a href="/pages/course-editor.html?id=${escapeHtml(currentCourse._id)}" class="btn btn-outline-primary">
        <i class="bi bi-pencil-square me-1"></i>Edit Course Curriculum
      </a>
    `;
  } else if (viewerAccess.hasActiveSubscription) {
    accessBadge.innerHTML = `<span class="badge text-bg-success"><i class="bi bi-check-circle me-1"></i>Subscribed</span>`;
    actionArea.innerHTML = `
      <a href="/pages/subscriptions.html" class="btn btn-outline-secondary btn-sm">
        <i class="bi bi-credit-card me-1"></i>Manage Subscription
      </a>
    `;
  } else if (currentUser) {
    accessBadge.innerHTML = `<span class="badge text-bg-light border text-secondary">Free Preview Only</span>`;
    actionArea.innerHTML = `
      <button type="button" id="openSubscribeModalBtn" class="btn btn-primary fw-semibold">
        <i class="bi bi-unlock me-1"></i>Subscribe to Unlock All Lessons
      </button>
    `;
  } else {
    accessBadge.innerHTML = `<span class="badge text-bg-light border text-secondary">Free Preview Only</span>`;
    const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
    actionArea.innerHTML = `
      <a href="/pages/login.html?next=${nextUrl}" class="btn btn-primary fw-semibold">
        Log In to Subscribe
      </a>
    `;
  }

  const creator = currentCourse.createdBy || {};
  document.getElementById('creatorAvatar').innerHTML = renderAvatar(creator);
  document.getElementById('creatorName').textContent = creator.name || 'Creator';
  document.getElementById('creatorSkills').textContent = (creator.skills || []).slice(0, 4).join(' • ');
  document.getElementById('creatorBio').textContent = creator.bio || '';
}

function renderOutcomesAndRequirements() {
  const outcomes = currentCourse.learningOutcomes || [];
  const reqs = currentCourse.requirements || [];

  document.getElementById('outcomesList').innerHTML = outcomes.length
    ? outcomes
        .map(
          (item) =>
            `<li><i class="bi bi-check-lg text-success me-2"></i>${escapeHtml(item)}</li>`
        )
        .join('')
    : '<li class="text-muted">No learning outcomes specified.</li>';

  document.getElementById('requirementsList').innerHTML = reqs.length
    ? reqs
        .map(
          (item) =>
            `<li><i class="bi bi-dot text-primary me-1"></i>${escapeHtml(item)}</li>`
        )
        .join('')
    : '<li class="text-muted">No prior requirements needed.</li>';
}

function renderProgressBar() {
  const wrapper = document.getElementById('progressWrapper');
  if (!currentUser || (!viewerAccess.hasActiveSubscription && !viewerAccess.isOwnerOrAdmin)) {
    wrapper.classList.add('d-none');
    return;
  }

  const totalLessons = (currentCourse.sections || []).reduce(
    (sum, s) => sum + (s.lessons ? s.lessons.length : 0),
    0
  );
  const completed = completedLessonIds.size;
  const pct = totalLessons > 0 ? Math.round((completed / totalLessons) * 100) : 0;

  wrapper.classList.remove('d-none');
  document.getElementById('progressText').textContent = `${completed}/${totalLessons} (${pct}%)`;
  document.getElementById('progressBar').style.width = `${pct}%`;
}

function renderCurriculum() {
  const container = document.getElementById('curriculumContainer');
  const sections = currentCourse.sections || [];

  if (sections.length === 0) {
    container.innerHTML = `<div class="text-muted small">This creator hasn't added any sections yet.</div>`;
    return;
  }

  container.innerHTML = sections
    .map((sec, idx) => {
      const lessonsHtml = (sec.lessons || [])
        .map((lesson) => {
          const isCompleted = completedLessonIds.has(lesson._id);
          const isActive = activeLessonId === lesson._id;
          const badge = lesson.isFreePreview
            ? `<span class="badge text-bg-success">Free Preview</span>`
            : lesson.isLocked
              ? `<span class="badge text-bg-light border text-secondary"><i class="bi bi-lock-fill me-1"></i>Locked</span>`
              : `<span class="badge text-bg-primary bg-opacity-10 text-primary">Unlocked</span>`;

          return `
            <div class="lesson-row p-2 px-3 d-flex justify-content-between align-items-center gap-2 ${
              isActive ? 'active-lesson' : ''
            }" data-lesson-id="${escapeHtml(lesson._id)}">
              <div class="d-flex align-items-center gap-2 text-truncate">
                <i class="bi ${
                  isCompleted
                    ? 'bi-check-circle-fill text-success'
                    : lesson.isLocked
                      ? 'bi-lock text-muted'
                      : 'bi-play-circle text-primary'
                }"></i>
                <span class="small fw-semibold text-truncate">${escapeHtml(lesson.title)}</span>
              </div>
              <div class="d-flex align-items-center gap-2 flex-shrink-0">
                ${lesson.durationMinutes ? `<span class="text-muted small">${lesson.durationMinutes}m</span>` : ''}
                ${badge}
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <div>
          <div class="fw-bold small text-uppercase text-muted mb-2">
            Section ${idx + 1}: ${escapeHtml(sec.title)}
          </div>
          <div class="d-grid gap-2">
            ${lessonsHtml || '<div class="small text-muted">No lessons in this section.</div>'}
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('[data-lesson-id]').forEach((el) => {
    el.addEventListener('click', () => selectLesson(el.dataset.lessonId));
  });
}

async function selectLesson(lessonId) {
  activeLessonId = lessonId;
  renderCurriculum();

  const placeholder = document.getElementById('lessonViewerPlaceholder');
  const viewer = document.getElementById('lessonViewerContent');
  placeholder.classList.add('d-none');
  viewer.classList.remove('d-none');
  viewer.innerHTML = `<div class="text-center py-5"><div class="spinner-border text-primary"></div></div>`;

  try {
    const data = await apiRequest(
      `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`
    );
    const lesson = data.lesson;
    const isCompleted = completedLessonIds.has(lesson._id);

    viewer.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3 pb-3 border-bottom">
        <div>
          <div class="small text-muted">${escapeHtml(data.sectionTitle)}</div>
          <h3 class="h5 fw-bold mb-1">${escapeHtml(lesson.title)}</h3>
          <div class="d-flex gap-2 align-items-center">
            ${
              lesson.isFreePreview
                ? '<span class="badge text-bg-success">Free Preview Lesson</span>'
                : '<span class="badge text-bg-primary">Subscriber Lesson</span>'
            }
            ${lesson.durationMinutes ? `<span class="small text-muted"><i class="bi bi-clock me-1"></i>${lesson.durationMinutes} min</span>` : ''}
          </div>
        </div>
        ${
          currentUser
            ? `<button type="button" id="toggleCompleteBtn" class="btn btn-sm ${
                isCompleted ? 'btn-success' : 'btn-outline-success'
              }">
                <i class="bi ${isCompleted ? 'bi-check-circle-fill' : 'bi-circle'} me-1"></i>
                ${isCompleted ? 'Completed' : 'Mark Complete'}
              </button>`
            : ''
        }
      </div>

      ${renderVideoEmbed(lesson.videoUrl)}

      ${
        lesson.textContent
          ? `<div class="mb-4 text-secondary" style="white-space: pre-line; line-height: 1.7;">${escapeHtml(
              lesson.textContent
            )}</div>`
          : ''
      }

      ${
        lesson.resourceLinks && lesson.resourceLinks.length
          ? `<div class="mb-4">
              <h4 class="h6 fw-bold mb-2"><i class="bi bi-link-45deg me-1"></i>Resource Links</h4>
              <ul class="list-group list-group-flush border rounded-3">
                ${lesson.resourceLinks
                  .map(
                    (link) => `
                    <li class="list-group-item d-flex justify-content-between align-items-center">
                      <span class="small fw-semibold">${escapeHtml(link.label)}</span>
                      <a href="${escapeHtml(link.url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-outline-primary">
                        Open <i class="bi bi-box-arrow-up-right ms-1"></i>
                      </a>
                    </li>
                  `
                  )
                  .join('')}
              </ul>
            </div>`
          : ''
      }

      ${
        lesson.downloadableFiles && lesson.downloadableFiles.length
          ? `<div>
              <h4 class="h6 fw-bold mb-2"><i class="bi bi-file-earmark-arrow-down me-1"></i>Downloadable Files</h4>
              <div class="d-flex flex-wrap gap-2">
                ${lesson.downloadableFiles
                  .map(
                    (f) => `
                    <button type="button" class="btn btn-sm btn-outline-secondary download-file-btn" data-file-id="${escapeHtml(
                      f._id
                    )}" data-file-name="${escapeHtml(f.originalName)}">
                      <i class="bi bi-download me-1"></i>${escapeHtml(f.originalName)}
                    </button>
                  `
                  )
                  .join('')}
              </div>
            </div>`
          : ''
      }
    `;

    const toggleBtn = document.getElementById('toggleCompleteBtn');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => handleToggleComplete(lesson._id));
    }

    viewer.querySelectorAll('.download-file-btn').forEach((btn) => {
      btn.addEventListener('click', () =>
        downloadProtectedFile(lesson._id, btn.dataset.fileId, btn.dataset.fileName)
      );
    });
  } catch (err) {
    if (err.status === 403 && err.data?.requiresSubscription) {
      const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
      viewer.innerHTML = `
        <div class="locked-box p-4 p-md-5 text-center my-2">
          <i class="bi bi-lock-fill fs-1 text-primary d-block mb-3"></i>
          <h3 class="h5 fw-bold mb-2">Subscriber-Only Lesson</h3>
          <p class="text-muted small mb-4">${escapeHtml(err.message)}</p>
          <p class="fw-bold mb-3">
            ${formatCurrency(currentCourse.subscriptionPrice)} ${formatBillingPeriod(currentCourse.billingPeriod)}
          </p>
          ${
            currentUser
              ? `<button type="button" id="lockedSubscribeBtn" class="btn btn-primary px-4 fw-semibold">
                  Subscribe to Unlock Full Course
                </button>`
              : `<a href="/pages/login.html?next=${nextUrl}" class="btn btn-primary px-4 fw-semibold">
                  Log In to Subscribe
                </a>`
          }
        </div>
      `;
      const lockedBtn = document.getElementById('lockedSubscribeBtn');
      if (lockedBtn) {
        lockedBtn.addEventListener('click', openCheckoutModal);
      }
    } else {
      viewer.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(err.message)}</div>`;
    }
  }
}

function renderVideoEmbed(videoUrl) {
  if (!videoUrl) return '';
  const url = videoUrl.trim();
  const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{6,})/);
  if (ytMatch) {
    return `
      <div class="ratio ratio-16x9 mb-4 rounded-3 overflow-hidden border bg-dark">
        <iframe src="https://www.youtube.com/embed/${escapeHtml(ytMatch[1])}" title="Lesson video" allowfullscreen></iframe>
      </div>
    `;
  }
  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return `
      <div class="mb-4">
        <video class="w-100 rounded-3 border" controls src="${escapeHtml(url)}"></video>
      </div>
    `;
  }
  return `
    <div class="alert alert-light border d-flex justify-content-between align-items-center mb-4">
      <span class="small fw-semibold"><i class="bi bi-camera-video me-2 text-primary"></i>Video Lesson Link</span>
      <a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-primary">Watch Video</a>
    </div>
  `;
}

async function downloadProtectedFile(lessonId, fileId, fileName) {
  try {
    const token = getToken();
    const headers = token ? { Authorization: `Bearer ${token}` } : {};
    const res = await fetch(
      `${API_BASE_URL}/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(
        lessonId
      )}/files/${encodeURIComponent(fileId)}`,
      { headers }
    );
    if (!res.ok) {
      throw new Error('Unable to download file. Ensure you have access.');
    }
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = fileName || 'attachment';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(objectUrl);
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handleToggleComplete(lessonId) {
  try {
    const data = await apiRequest(`/api/lessons/${encodeURIComponent(lessonId)}/complete`, {
      method: 'POST',
      body: { courseId },
    });
    completedLessonIds = new Set(data.progress.completedLessonIds || []);
    showToast(data.message);
    renderProgressBar();
    await selectLesson(lessonId);
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function loadReviews() {
  const listEl = document.getElementById('reviewsList');
  const summaryEl = document.getElementById('reviewsSummaryText');
  const formWrapper = document.getElementById('reviewFormWrapper');

  try {
    const data = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/reviews`);
    summaryEl.textContent =
      data.reviewCount > 0
        ? `Average rating: ${Number(data.averageRating).toFixed(1)} / 5 across ${data.reviewCount} review${
            data.reviewCount === 1 ? '' : 's'
          }`
        : 'No reviews yet. Be the first subscriber to review this course!';

    const myExistingReview = currentUser
      ? (data.reviews || []).find((r) => r.user?._id === currentUser._id)
      : null;

    if (viewerAccess.canReview && !myExistingReview) {
      formWrapper.classList.remove('d-none');
    } else if (!editingReviewId) {
      formWrapper.classList.add('d-none');
    }

    if (!data.reviews || data.reviews.length === 0) {
      listEl.innerHTML = `<div class="text-muted small">No reviews submitted yet.</div>`;
      return;
    }

    listEl.innerHTML = data.reviews
      .map((rev) => {
        const isOwn = currentUser && rev.user?._id === currentUser._id;
        const canDelete = isOwn || currentUser?.role === 'admin';
        const stars = '<i class="bi bi-star-fill text-warning"></i>'.repeat(rev.rating);

        return `
          <div class="border rounded-3 p-3 bg-white">
            <div class="d-flex justify-content-between align-items-start gap-2 mb-2">
              <div class="d-flex align-items-center gap-2">
                ${renderAvatar(rev.user)}
                <div>
                  <div class="fw-bold small">${escapeHtml(rev.user?.name || 'Learner')}</div>
                  <div class="small text-muted">${formatDate(rev.createdAt)}</div>
                </div>
              </div>
              <div class="d-flex align-items-center gap-2">
                <span class="small">${stars}</span>
                ${
                  isOwn
                    ? `<button type="button" class="btn btn-sm btn-outline-secondary edit-review-btn" data-id="${escapeHtml(
                        rev._id
                      )}" data-rating="${rev.rating}" data-text="${escapeHtml(
                        rev.reviewText
                      )}">Edit</button>`
                    : ''
                }
                ${
                  canDelete
                    ? `<button type="button" class="btn btn-sm btn-outline-danger delete-review-btn" data-id="${escapeHtml(
                        rev._id
                      )}">Delete</button>`
                    : ''
                }
              </div>
            </div>
            <p class="mb-0 small text-secondary">${escapeHtml(rev.reviewText)}</p>
          </div>
        `;
      })
      .join('');

    listEl.querySelectorAll('.edit-review-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingReviewId = btn.dataset.id;
        document.getElementById('reviewRating').value = btn.dataset.rating;
        document.getElementById('reviewText').value = btn.dataset.text;
        document.getElementById('reviewFormTitle').textContent = 'Edit Your Review';
        document.getElementById('reviewSubmitBtn').textContent = 'Update Review';
        document.getElementById('cancelEditReviewBtn').classList.remove('d-none');
        formWrapper.classList.remove('d-none');
        formWrapper.scrollIntoView({ behavior: 'smooth' });
      });
    });

    listEl.querySelectorAll('.delete-review-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const confirmed = await showConfirmModal({
          title: 'Delete Review',
          message: 'Are you sure you want to delete this review?',
          confirmLabel: 'Delete Review',
        });
        if (!confirmed) return;

        try {
          await apiRequest(`/api/reviews/${encodeURIComponent(btn.dataset.id)}`, {
            method: 'DELETE',
          });
          showToast('Review deleted.');
          await loadCourse();
        } catch (err) {
          showToast(err.message, 'danger');
        }
      });
    });
  } catch (err) {
    listEl.innerHTML = `<div class="text-danger small">${escapeHtml(err.message)}</div>`;
  }
}

function setupModalsAndForms() {
  const subscribeBtn = document.getElementById('openSubscribeModalBtn');
  if (subscribeBtn) {
    subscribeBtn.addEventListener('click', openCheckoutModal);
  }

  document.getElementById('confirmSubscribeBtn').onclick = handleSubscribeSubmit;

  const openReportBtn = document.getElementById('openReportBtn');
  openReportBtn.onclick = () => {
    if (!currentUser) {
      const nextUrl = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/pages/login.html?next=${nextUrl}`;
      return;
    }
    const modal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById('reportModal'));
    modal.show();
  };

  document.getElementById('reportForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/report`, {
        method: 'POST',
        body: {
          reason: document.getElementById('reportReason').value,
          details: document.getElementById('reportDetails').value.trim(),
        },
      });
      window.bootstrap.Modal.getOrCreateInstance(document.getElementById('reportModal')).hide();
      document.getElementById('reportForm').reset();
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };

  document.getElementById('cancelEditReviewBtn').onclick = () => {
    editingReviewId = null;
    document.getElementById('reviewForm').reset();
    document.getElementById('reviewFormTitle').textContent = 'Leave a Review';
    document.getElementById('reviewSubmitBtn').textContent = 'Submit Review';
    document.getElementById('cancelEditReviewBtn').classList.add('d-none');
    loadReviews();
  };

  document.getElementById('reviewForm').onsubmit = async (e) => {
    e.preventDefault();
    const rating = Number(document.getElementById('reviewRating').value);
    const reviewText = document.getElementById('reviewText').value.trim();

    try {
      if (editingReviewId) {
        await apiRequest(`/api/reviews/${encodeURIComponent(editingReviewId)}`, {
          method: 'PUT',
          body: { rating, reviewText },
        });
        editingReviewId = null;
        showToast('Review updated!');
      } else {
        await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/reviews`, {
          method: 'POST',
          body: { rating, reviewText },
        });
        showToast('Review submitted!');
      }
      document.getElementById('reviewForm').reset();
      document.getElementById('cancelEditReviewBtn').classList.add('d-none');
      await loadCourse();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  };
}

function openCheckoutModal() {
  const banner = document.getElementById('checkoutModeBanner');
  if (paymentConfig.paymentMode === 'stripe_test') {
    banner.className = 'alert alert-info small mb-3';
    banner.innerHTML = `<strong>Stripe Test Mode:</strong> ${escapeHtml(paymentConfig.message)}`;
  } else {
    banner.className = 'alert alert-warning small mb-3';
    banner.innerHTML = `<strong>Local Development Mock Checkout:</strong> ${escapeHtml(
      paymentConfig.message
    )} No real payment or card data is collected.`;
  }

  document.getElementById('checkoutCourseTitle').textContent = currentCourse.title;
  document.getElementById('checkoutPlanPrice').textContent = formatCurrency(
    currentCourse.subscriptionPrice
  );
  document.getElementById('checkoutPlanPeriod').textContent = currentCourse.billingPeriod;

  const modal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById('checkoutModal'));
  modal.show();
}

async function handleSubscribeSubmit() {
  const btn = document.getElementById('confirmSubscribeBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Processing...';

  try {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/subscribe`, {
      method: 'POST',
    });

    if (res.mode === 'stripe_test' && res.checkoutUrl) {
      window.location.href = res.checkoutUrl;
      return;
    }

    const modal = window.bootstrap.Modal.getOrCreateInstance(document.getElementById('checkoutModal'));
    modal.hide();

    showToast(res.message);
    await loadCourse();
  } catch (err) {
    showToast(err.message, 'danger');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Confirm Subscription';
  }
}

initCoursePage();
