import { apiRequest } from './api.js';
import { syncCurrentUser } from './auth.js';
import { renderNavbar, renderFooter, renderCourseCard, escapeHtml, setAlert } from './ui.js';

const searchInput = document.getElementById('searchInput');
const categorySelect = document.getElementById('categorySelect');
const levelSelect = document.getElementById('levelSelect');
const sortSelect = document.getElementById('sortSelect');
const coursesGrid = document.getElementById('coursesGrid');
const resultsCount = document.getElementById('resultsCount');

async function initCoursesPage() {
  const user = await syncCurrentUser();
  renderNavbar('courses', user);
  renderFooter();

  await populateCategories();

  const params = new URLSearchParams(window.location.search);
  if (params.get('search')) searchInput.value = params.get('search');
  const catParam = params.get('category');
  if (catParam && [...categorySelect.options].some((o) => o.value === catParam)) {
    categorySelect.value = catParam;
  }
  const levelParam = params.get('skillLevel');
  if (levelParam && [...levelSelect.options].some((o) => o.value === levelParam)) {
    levelSelect.value = levelParam;
  }
  const sortParam = params.get('sort');
  if (sortParam && [...sortSelect.options].some((o) => o.value === sortParam)) {
    sortSelect.value = sortParam;
  }

  document.getElementById('filterForm').addEventListener('submit', (e) => {
    e.preventDefault();
    fetchAndRenderCourses();
  });

  [categorySelect, levelSelect, sortSelect].forEach((el) => {
    el.addEventListener('change', fetchAndRenderCourses);
  });

  document.getElementById('resetFiltersBtn').addEventListener('click', () => {
    searchInput.value = '';
    categorySelect.value = 'All';
    levelSelect.value = 'All';
    sortSelect.value = 'newest';
    window.history.replaceState({}, '', '/pages/courses.html');
    fetchAndRenderCourses();
  });

  await fetchAndRenderCourses();
}

async function populateCategories() {
  try {
    const data = await apiRequest('/api/courses/categories');
    const existing = new Set(['All']);
    for (const cat of data.categories || []) {
      if (!existing.has(cat.name)) {
        const option = document.createElement('option');
        option.value = cat.name;
        option.textContent = `${cat.name} (${cat.count})`;
        categorySelect.appendChild(option);
        existing.add(cat.name);
      }
    }
  } catch {
    // Non-fatal
  }
}

async function fetchAndRenderCourses() {
  setAlert('coursesAlert', '');
  coursesGrid.innerHTML = `
    <div class="col-12 text-center py-5">
      <div class="spinner-border text-primary" role="status"></div>
      <div class="text-muted small mt-2">Loading courses...</div>
    </div>
  `;

  const params = new URLSearchParams();
  if (searchInput.value.trim()) params.set('search', searchInput.value.trim());
  if (categorySelect.value !== 'All') params.set('category', categorySelect.value);
  if (levelSelect.value !== 'All') params.set('skillLevel', levelSelect.value);
  if (sortSelect.value) params.set('sort', sortSelect.value);

  try {
    const data = await apiRequest(`/api/courses?${params.toString()}`);
    resultsCount.textContent = `${data.count} course${data.count === 1 ? '' : 's'} found`;

    if (!data.courses || data.courses.length === 0) {
      coursesGrid.innerHTML = `
        <div class="col-12">
          <div class="stat-card p-5 text-center">
            <i class="bi bi-search fs-1 text-muted mb-2 d-block"></i>
            <h5 class="fw-bold">No courses match your filters</h5>
            <p class="text-muted small mb-3">Try clearing your search terms or selecting another category.</p>
            <button class="btn btn-outline-primary btn-sm" id="emptyResetBtn" type="button">Reset Filters</button>
          </div>
        </div>
      `;
      document.getElementById('emptyResetBtn').addEventListener('click', () => {
        document.getElementById('resetFiltersBtn').click();
      });
      return;
    }

    coursesGrid.innerHTML = data.courses.map(renderCourseCard).join('');
  } catch (err) {
    coursesGrid.innerHTML = '';
    setAlert('coursesAlert', escapeHtml(err.message), 'danger');
  }
}

initCoursesPage();
