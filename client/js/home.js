import { apiRequest } from './api.js';
import { syncCurrentUser } from './auth.js';
import { renderNavbar, renderFooter, renderCourseCard, escapeHtml } from './ui.js';

async function initHome() {
  const user = await syncCurrentUser();
  renderNavbar('home', user);
  renderFooter();

  const searchForm = document.getElementById('homeSearchForm');
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const query = document.getElementById('homeSearchInput').value.trim();
    const url = query
      ? `/pages/courses.html?search=${encodeURIComponent(query)}`
      : '/pages/courses.html';
    window.location.href = url;
  });

  await Promise.all([loadCategories(), loadFeaturedCourses(), loadRecentCourses()]);
}

async function loadCategories() {
  const container = document.getElementById('categoriesContainer');
  try {
    const data = await apiRequest('/api/courses/categories');
    if (!data.categories || data.categories.length === 0) {
      container.innerHTML = `<div class="col-12 text-muted small">No categories published yet.</div>`;
      return;
    }

    container.innerHTML = data.categories
      .slice(0, 8)
      .map(
        (cat) => `
        <div class="col-6 col-md-3">
          <a href="/pages/courses.html?category=${encodeURIComponent(cat.name)}" class="text-decoration-none text-dark">
            <div class="category-pill p-3 d-flex justify-content-between align-items-center h-100">
              <span class="fw-semibold small">${escapeHtml(cat.name)}</span>
              <span class="badge text-bg-light border text-secondary">${cat.count}</span>
            </div>
          </a>
        </div>
      `
      )
      .join('');
  } catch (err) {
    container.innerHTML = `<div class="col-12 text-danger small">${escapeHtml(err.message)}</div>`;
  }
}

async function loadFeaturedCourses() {
  const container = document.getElementById('featuredCoursesContainer');
  try {
    const data = await apiRequest('/api/courses?featured=true&limit=6');
    if (!data.courses || data.courses.length === 0) {
      container.innerHTML = `
        <div class="col-12">
          <div class="alert alert-light border text-muted mb-0">No featured courses yet. Explore all published courses instead.</div>
        </div>
      `;
      return;
    }
    container.innerHTML = data.courses.map(renderCourseCard).join('');
  } catch (err) {
    container.innerHTML = `<div class="col-12"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
  }
}

async function loadRecentCourses() {
  const container = document.getElementById('recentCoursesContainer');
  try {
    const data = await apiRequest('/api/courses?sort=newest&limit=6');
    if (!data.courses || data.courses.length === 0) {
      container.innerHTML = `
        <div class="col-12">
          <div class="alert alert-light border text-muted mb-0">No published courses found yet.</div>
        </div>
      `;
      return;
    }
    container.innerHTML = data.courses.map(renderCourseCard).join('');
  } catch (err) {
    container.innerHTML = `<div class="col-12"><div class="alert alert-danger">${escapeHtml(err.message)}</div></div>`;
  }
}

initHome();
