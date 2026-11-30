import { apiRequest } from './api.js';
import { requireAuth, setAuthSession, getToken } from './auth.js';
import { renderNavbar, renderFooter, renderAvatar, setAlert, showToast } from './ui.js';

async function initProfile() {
  const user = await requireAuth();
  if (!user) return;

  renderNavbar('profile', user);
  renderFooter();
  populateForm(user);

  const form = document.getElementById('profileForm');
  const btn = document.getElementById('saveProfileBtn');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    setAlert('profileAlert', '');
    form.classList.add('was-validated');
    if (!form.checkValidity()) return;

    btn.disabled = true;
    btn.textContent = 'Saving...';

    try {
      const data = await apiRequest('/api/users/me', {
        method: 'PUT',
        body: {
          name: document.getElementById('name').value.trim(),
          profilePhoto: document.getElementById('profilePhoto').value.trim(),
          skills: document.getElementById('skills').value.trim(),
          bio: document.getElementById('bio').value.trim(),
        },
      });
      setAuthSession(getToken(), data.user);
      renderNavbar('profile', data.user);
      populateForm(data.user);
      showToast('Profile updated successfully!');
    } catch (err) {
      setAlert('profileAlert', err.message, 'danger');
    } finally {
      btn.disabled = false;
      btn.textContent = 'Save Changes';
    }
  });
}

function populateForm(user) {
  document.getElementById('profileAvatarPreview').innerHTML = renderAvatar(user, 'avatar-lg');
  document.getElementById('profileDisplayName').textContent = user.name;
  document.getElementById('profileRoleBadge').textContent = user.role;
  document.getElementById('profileEmailDisplay').textContent = user.email;

  document.getElementById('name').value = user.name || '';
  document.getElementById('profilePhoto').value = user.profilePhoto || '';
  document.getElementById('skills').value = (user.skills || []).join(', ');
  document.getElementById('bio').value = user.bio || '';
}

initProfile();
