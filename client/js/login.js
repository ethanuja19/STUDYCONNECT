import { apiRequest } from './api.js';
import { setAuthSession, syncCurrentUser } from './auth.js';
import { renderNavbar, renderFooter, setAlert } from './ui.js';

async function initLogin() {
  const existing = await syncCurrentUser();
  if (existing) {
    redirectByRole(existing);
    return;
  }

  renderNavbar('login', null);
  renderFooter();

  const form = document.getElementById('loginForm');
  const submitBtn = document.getElementById('loginSubmitBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAlert('loginAlert', '');
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;

    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Signing in...';

    try {
      const data = await apiRequest('/api/auth/login', {
        method: 'POST',
        body: { email, password },
      });
      setAuthSession(data.token, data.user);
      redirectByRole(data.user);
    } catch (err) {
      setAlert('loginAlert', err.message, 'danger');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Log In';
    }
  });
}

function redirectByRole(user) {
  const params = new URLSearchParams(window.location.search);
  const next = params.get('next');
  if (next && next.startsWith('/')) {
    window.location.href = next;
    return;
  }
  if (user.role === 'admin') {
    window.location.href = '/pages/admin.html';
  } else if (user.role === 'creator') {
    window.location.href = '/pages/creator-dashboard.html';
  } else {
    window.location.href = '/pages/learner-dashboard.html';
  }
}

initLogin();
