import { apiRequest } from './api.js';
import { requireAuth } from './auth.js';
import { renderNavbar, renderFooter, escapeHtml, setAlert, showToast, showConfirmModal } from './ui.js';

let currentUser = null;
let courseId = new URLSearchParams(window.location.search).get('id');
let currentCourse = null;

async function initEditor() {
  currentUser = await requireAuth({ roles: ['creator', 'admin'] });
  if (!currentUser) return;

  renderNavbar('creator', currentUser);
  renderFooter();

  setupCourseForm();
  setupSectionAndLessonForms();

  if (courseId) {
    await loadExistingCourse();
  }
}

async function loadExistingCourse() {
  try {
    const data = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`);
    currentCourse = data.course;

    document.getElementById('editorHeading').textContent = `Edit Course: ${currentCourse.title}`;
    document.getElementById('title').value = currentCourse.title || '';
    document.getElementById('category').value = currentCourse.category || '';
    document.getElementById('shortDescription').value = currentCourse.shortDescription || '';
    document.getElementById('description').value = currentCourse.description || '';
    document.getElementById('skillLevel').value = currentCourse.skillLevel || 'Beginner';
    document.getElementById('subscriptionPrice').value = currentCourse.subscriptionPrice ?? 0;
    document.getElementById('billingPeriod').value = currentCourse.billingPeriod || 'monthly';
    document.getElementById('thumbnail').value = currentCourse.thumbnail || '';
    document.getElementById('learningOutcomes').value = (currentCourse.learningOutcomes || []).join('\n');
    document.getElementById('requirements').value = (currentCourse.requirements || []).join('\n');
    document.getElementById('status').value = currentCourse.status || 'Draft';

    document.getElementById('editorTopActions').innerHTML = `
      <a href="/pages/course.html?id=${escapeHtml(currentCourse._id)}" class="btn btn-outline-secondary btn-sm">
        <i class="bi bi-eye me-1"></i>Preview Course Page
      </a>
    `;

    document.getElementById('curriculumBuilderCard').classList.remove('d-none');
    renderSections();
  } catch (err) {
    setAlert('editorAlert', err.message, 'danger');
  }
}

function setupCourseForm() {
  const form = document.getElementById('courseForm');
  const saveBtn = document.getElementById('saveCourseBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAlert('editorAlert', '');
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;

    const formData = new FormData();
    formData.append('title', document.getElementById('title').value.trim());
    formData.append('category', document.getElementById('category').value.trim());
    formData.append('shortDescription', document.getElementById('shortDescription').value.trim());
    formData.append('description', document.getElementById('description').value.trim());
    formData.append('skillLevel', document.getElementById('skillLevel').value);
    formData.append('subscriptionPrice', document.getElementById('subscriptionPrice').value);
    formData.append('billingPeriod', document.getElementById('billingPeriod').value);
    formData.append('thumbnail', document.getElementById('thumbnail').value.trim());
    formData.append('learningOutcomes', document.getElementById('learningOutcomes').value);
    formData.append('requirements', document.getElementById('requirements').value);
    formData.append('status', document.getElementById('status').value);

    const fileInput = document.getElementById('thumbnailFile');
    if (fileInput.files && fileInput.files[0]) {
      formData.append('thumbnailFile', fileInput.files[0]);
    }

    saveBtn.disabled = true;
    saveBtn.textContent = 'Saving...';

    try {
      if (courseId) {
        await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`, {
          method: 'PUT',
          body: formData,
        });
        showToast('Course details updated!');
        await loadExistingCourse();
      } else {
        const res = await apiRequest('/api/courses', {
          method: 'POST',
          body: formData,
        });
        courseId = res.course._id;
        window.history.replaceState({}, '', `/pages/course-editor.html?id=${encodeURIComponent(courseId)}`);
        showToast('Course created! Now add sections and lessons below.');
        await loadExistingCourse();
      }
    } catch (err) {
      setAlert('editorAlert', err.message, 'danger');
    } finally {
      saveBtn.disabled = false;
      saveBtn.textContent = 'Save Course';
    }
  });
}

function renderSections() {
  const container = document.getElementById('sectionsContainer');
  const sections = currentCourse?.sections || [];

  if (sections.length === 0) {
    container.innerHTML = `
      <div class="p-4 border rounded-3 text-center text-muted small">
        No sections yet. Click <strong>Add Section</strong> to structure your course curriculum.
      </div>
    `;
    return;
  }

  container.innerHTML = sections
    .map((sec, idx) => {
      const lessonsHtml = (sec.lessons || [])
        .map(
          (l) => `
          <div class="d-flex justify-content-between align-items-center p-2 px-3 border rounded-3 bg-white gap-2">
            <div class="d-flex align-items-center gap-2 text-truncate">
              <span class="badge ${l.isFreePreview ? 'text-bg-success' : 'text-bg-secondary'}">
                ${l.isFreePreview ? 'Free Preview' : 'Subscriber'}
              </span>
              <span class="small fw-semibold text-truncate">${escapeHtml(l.title)}</span>
              <span class="small text-muted">(${l.durationMinutes || 0}m)</span>
            </div>
            <div class="btn-group btn-group-sm flex-shrink-0">
              <button type="button" class="btn btn-outline-primary edit-lesson-btn" data-section-id="${escapeHtml(sec._id)}" data-lesson-id="${escapeHtml(l._id)}">Edit</button>
              <button type="button" class="btn btn-outline-danger delete-lesson-btn" data-lesson-id="${escapeHtml(l._id)}" data-title="${escapeHtml(l.title)}">Delete</button>
            </div>
          </div>
        `
        )
        .join('');

      return `
        <div class="border rounded-3 p-3 bg-light">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
            <div class="fw-bold">Section ${idx + 1}: ${escapeHtml(sec.title)}</div>
            <div class="btn-group btn-group-sm">
              <button type="button" class="btn btn-primary add-lesson-btn" data-section-id="${escapeHtml(sec._id)}">
                <i class="bi bi-plus me-1"></i>Add Lesson
              </button>
              <button type="button" class="btn btn-outline-secondary edit-section-btn" data-section-id="${escapeHtml(sec._id)}" data-title="${escapeHtml(sec.title)}" data-order="${sec.order || 0}">
                Rename
              </button>
              <button type="button" class="btn btn-outline-danger delete-section-btn" data-section-id="${escapeHtml(sec._id)}" data-title="${escapeHtml(sec.title)}">
                Delete
              </button>
            </div>
          </div>
          <div class="d-grid gap-2">
            ${lessonsHtml || '<div class="small text-muted">No lessons in this section yet.</div>'}
          </div>
        </div>
      `;
    })
    .join('');

  container.querySelectorAll('.edit-section-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      openSectionModal(btn.dataset.sectionId, btn.dataset.title, btn.dataset.order)
    );
  });

  container.querySelectorAll('.delete-section-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleDeleteSection(btn.dataset.sectionId, btn.dataset.title));
  });

  container.querySelectorAll('.add-lesson-btn').forEach((btn) => {
    btn.addEventListener('click', () => openLessonModal(btn.dataset.sectionId, null));
  });

  container.querySelectorAll('.edit-lesson-btn').forEach((btn) => {
    btn.addEventListener('click', () =>
      openLessonModal(btn.dataset.sectionId, btn.dataset.lessonId)
    );
  });

  container.querySelectorAll('.delete-lesson-btn').forEach((btn) => {
    btn.addEventListener('click', () => handleDeleteLesson(btn.dataset.lessonId, btn.dataset.title));
  });
}

function setupSectionAndLessonForms() {
  document.getElementById('addSectionBtn').addEventListener('click', () => {
    openSectionModal('', '', (currentCourse?.sections || []).length + 1);
  });

  document.getElementById('sectionForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sectionId = document.getElementById('editingSectionId').value;
    const title = document.getElementById('sectionTitleInput').value.trim();
    const order = Number(document.getElementById('sectionOrderInput').value || 0);

    try {
      if (sectionId) {
        await apiRequest(
          `/api/courses/${encodeURIComponent(courseId)}/sections/${encodeURIComponent(sectionId)}`,
          { method: 'PUT', body: { title, order } }
        );
        showToast('Section updated.');
      } else {
        await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/sections`, {
          method: 'POST',
          body: { title, order },
        });
        showToast('Section added.');
      }
      window.bootstrap.Modal.getInstance(document.getElementById('sectionModal')).hide();
      await loadExistingCourse();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  document.getElementById('addResourceLinkBtn').addEventListener('click', () => {
    addResourceLinkRow('', '');
  });

  document.getElementById('lessonForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const sectionId = document.getElementById('lessonSectionId').value;
    const lessonId = document.getElementById('editingLessonId').value;

    const resourceLinks = Array.from(document.querySelectorAll('.resource-link-row'))
      .map((row) => ({
        label: row.querySelector('.res-label').value.trim(),
        url: row.querySelector('.res-url').value.trim(),
      }))
      .filter((item) => item.label && item.url);

    const payload = {
      title: document.getElementById('lessonTitle').value.trim(),
      durationMinutes: Number(document.getElementById('lessonDuration').value || 0),
      contentType: document.getElementById('lessonContentType').value,
      isFreePreview: document.getElementById('lessonFreePreview').checked,
      videoUrl: document.getElementById('lessonVideoUrl').value.trim(),
      textContent: document.getElementById('lessonTextContent').value,
      resourceLinks,
    };

    try {
      if (lessonId) {
        await apiRequest(
          `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
          { method: 'PUT', body: payload }
        );
        showToast('Lesson updated.');
      } else {
        await apiRequest(
          `/api/courses/${encodeURIComponent(courseId)}/sections/${encodeURIComponent(sectionId)}/lessons`,
          { method: 'POST', body: payload }
        );
        showToast('Lesson added.');
      }
      window.bootstrap.Modal.getInstance(document.getElementById('lessonModal')).hide();
      await loadExistingCourse();
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });

  document.getElementById('uploadAttachmentBtn').addEventListener('click', async () => {
    const lessonId = document.getElementById('editingLessonId').value;
    const fileInput = document.getElementById('lessonAttachmentFile');
    if (!lessonId || !fileInput.files || !fileInput.files[0]) {
      showToast('Select a file first.', 'warning');
      return;
    }

    const fd = new FormData();
    fd.append('file', fileInput.files[0]);

    try {
      await apiRequest(
        `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/files`,
        { method: 'POST', body: fd }
      );
      fileInput.value = '';
      showToast('File attached to lesson.');
      await loadExistingCourse();
      openLessonModal(document.getElementById('lessonSectionId').value, lessonId);
    } catch (err) {
      showToast(err.message, 'danger');
    }
  });
}

function openSectionModal(sectionId, title, order) {
  document.getElementById('editingSectionId').value = sectionId || '';
  document.getElementById('sectionTitleInput').value = title || '';
  document.getElementById('sectionOrderInput').value = order ?? 0;
  document.getElementById('sectionModalTitle').textContent = sectionId ? 'Edit Section' : 'Add Section';
  new window.bootstrap.Modal(document.getElementById('sectionModal')).show();
}

function openLessonModal(sectionId, lessonId) {
  document.getElementById('lessonSectionId').value = sectionId;
  document.getElementById('editingLessonId').value = lessonId || '';
  document.getElementById('resourceLinksContainer').innerHTML = '';

  const attachmentSec = document.getElementById('lessonAttachmentSection');
  const existingFilesList = document.getElementById('existingFilesList');

  if (lessonId) {
    const sec = (currentCourse.sections || []).find((s) => s._id === sectionId);
    const lesson = sec?.lessons?.find((l) => l._id === lessonId);
    if (!lesson) return;

    document.getElementById('lessonModalTitle').textContent = 'Edit Lesson';
    document.getElementById('lessonTitle').value = lesson.title || '';
    document.getElementById('lessonDuration').value = lesson.durationMinutes ?? 10;
    document.getElementById('lessonContentType').value = lesson.contentType || 'mixed';
    document.getElementById('lessonFreePreview').checked = Boolean(lesson.isFreePreview);
    document.getElementById('lessonVideoUrl').value = lesson.videoUrl || '';
    document.getElementById('lessonTextContent').value = lesson.textContent || '';

    (lesson.resourceLinks || []).forEach((r) => addResourceLinkRow(r.label, r.url));
    attachmentSec.classList.remove('d-none');
    existingFilesList.innerHTML =
      lesson.downloadableFiles && lesson.downloadableFiles.length
        ? `Attached files: ${lesson.downloadableFiles.map((f) => escapeHtml(f.originalName)).join(', ')}`
        : 'No downloadable files attached yet.';
  } else {
    document.getElementById('lessonModalTitle').textContent = 'Add Lesson';
    document.getElementById('lessonForm').reset();
    document.getElementById('lessonSectionId').value = sectionId;
    document.getElementById('editingLessonId').value = '';
    attachmentSec.classList.add('d-none');
  }

  const existingModal = window.bootstrap.Modal.getInstance(document.getElementById('lessonModal'));
  if (!existingModal) {
    new window.bootstrap.Modal(document.getElementById('lessonModal')).show();
  }
}

function addResourceLinkRow(label, url) {
  const container = document.getElementById('resourceLinksContainer');
  const row = document.createElement('div');
  row.className = 'row g-2 align-items-center resource-link-row';
  row.innerHTML = `
    <div class="col-5">
      <input type="text" class="form-control form-control-sm res-label" placeholder="Link label" value="${escapeHtml(label)}" />
    </div>
    <div class="col-6">
      <input type="url" class="form-control form-control-sm res-url" placeholder="https://..." value="${escapeHtml(url)}" />
    </div>
    <div class="col-1 text-end">
      <button type="button" class="btn btn-sm btn-outline-danger remove-res-btn">&times;</button>
    </div>
  `;
  row.querySelector('.remove-res-btn').addEventListener('click', () => row.remove());
  container.appendChild(row);
}

async function handleDeleteSection(sectionId, title) {
  const confirmed = await showConfirmModal({
    title: 'Delete Section',
    message: `Delete section "${title}" and all lessons inside it?`,
    confirmLabel: 'Delete Section',
  });
  if (!confirmed) return;

  try {
    await apiRequest(
      `/api/courses/${encodeURIComponent(courseId)}/sections/${encodeURIComponent(sectionId)}`,
      { method: 'DELETE' }
    );
    showToast('Section deleted.');
    await loadExistingCourse();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

async function handleDeleteLesson(lessonId, title) {
  const confirmed = await showConfirmModal({
    title: 'Delete Lesson',
    message: `Delete lesson "${title}"?`,
    confirmLabel: 'Delete Lesson',
  });
  if (!confirmed) return;

  try {
    await apiRequest(
      `/api/courses/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}`,
      { method: 'DELETE' }
    );
    showToast('Lesson deleted.');
    await loadExistingCourse();
  } catch (err) {
    showToast(err.message, 'danger');
  }
}

initEditor();
