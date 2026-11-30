import { apiRequest } from './api.js';
import { setAuthSession, syncCurrentUser } from './auth.js';
import { renderNavbar, renderFooter, setAlert } from './ui.js';

async function initRegister() {
  const existing = await syncCurrentUser();
  if (existing) {
    window.location.href = '/pages/learner-dashboard.html';
    return;
  }

  renderNavbar('register', null);
  renderFooter();

  const params = new URLSearchParams(window.location.search);
  const presetRole = params.get('role');
  if (presetRole === 'creator' || presetRole === 'learner') {
    document.getElementById('role').value = presetRole;
  }

  const form = document.getElementById('registerForm');
  const submitBtn = document.getElementById('registerSubmitBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAlert('registerAlert', '');
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;

    const payload = {
      name: document.getElementById('name').value.trim(),
      email: document.getElementById('email').value.trim(),
      password: document.getElementById('password').value,
      role: document.getElementById('role').value,
      skills: document.getElementById('skills').value.trim(),
      bio: document.getElementById('bio').value.trim(),
    };

    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>Creating account...';

    try {
      const data = await apiRequest('/api/auth/register', {
        method: 'POST',
        body: payload,
      });
      setAuthSession(data.token, data.user);
      window.location.href =
        data.user.role === 'creator'
          ? '/pages/creator-dashboard.html'
          : '/pages/learner-dashboard.html';
    } catch (err) {
      setAlert('registerAlert', err.message, 'danger');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Create Account';
    }
  });
}

initRegister();
