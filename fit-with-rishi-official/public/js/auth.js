// Fit With Rishi SaaS - Public Showcase & 3-Role Auth Portal

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let activeRole = 'owner';

  const ROLE_COPY = {
    owner: {
      label: 'Owner Email or Phone',
      placeholder: 'rishi@fitwithrishi.com or 9820455110',
      btn: 'Sign In to Owner Portal →'
    },
    trainer: {
      label: 'Trainer Email, ID or Phone',
      placeholder: 'aarav@fitwithrishi.com or tr-aarav',
      btn: 'Sign In to Trainer Portal →'
    },
    member: {
      label: 'Member Mobile Number', placeholder: '10-digit mobile number', btn: 'Send OTP →'
    }
  };

  function setPortalRole(role) {
    activeRole = role;
    document.querySelectorAll('.role-tab').forEach((tab) => {
      tab.classList.toggle('active', tab.dataset.role === role);
    });
    const cfg = ROLE_COPY[role];
    document.getElementById('loginIdentifierLabel').textContent = cfg.label;
    document.getElementById('loginIdentifier').placeholder = cfg.placeholder;
    document.getElementById('loginSubmitBtn').textContent = cfg.btn;
    document.getElementById('authErrorBox').classList.add('hidden');
    const isMember = role === 'member';
    document.getElementById('loginForm').classList.toggle('hidden', isMember);
    document.getElementById('otpForm').classList.toggle('hidden', !isMember);
  }

  async function loadPublicShowcase() {
    try {
      const pub = await API.getPublic();
      const gallery = API.asArray(pub.gallery);
      const trainers = API.asArray(pub.trainers);
      const plans = API.asArray(pub.membership_plans);

      const thumbsEl = document.getElementById('publicPreviewThumbs');
      thumbsEl.innerHTML = gallery
        .slice(0, 4)
        .map(
          (g) => `
          <div style="border-radius:10px;overflow:hidden;border:1px solid var(--border);background:var(--surface-2);">
            <img src="${UI.esc(g.url)}" alt="${UI.esc(g.title)}" style="width:100%;height:78px;object-fit:cover;display:block;" />
            <div style="padding:6px 8px;font-size:0.72rem;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${UI.esc(g.category)}</div>
          </div>`
        )
        .join('');

      document.getElementById('openPublicExplorerBtn').onclick = () => {
        const w = window.open('./gallery-plans.html', '_blank');
        if (!w) window.location.href = './gallery-plans.html';
      };
      if (pub.setupRequired) {
        document.getElementById('loginForm').classList.add('hidden');
        document.getElementById('otpForm').classList.add('hidden');
        document.getElementById('setupForm').classList.remove('hidden');
      }
    } catch {
      // ignore if offline
    }
  }

  function initAuth(onLoginSuccess) {
    document.querySelectorAll('.role-tab').forEach((tab) => {
      tab.addEventListener('click', () => setPortalRole(tab.dataset.role));
    });

    async function performLogin(role, identifier, password) {
      const errBox = document.getElementById('authErrorBox');
      errBox.classList.add('hidden');
      const btn = document.getElementById('loginSubmitBtn');
      const oldText = btn.textContent;
      btn.disabled = true;
      btn.textContent = 'Signing in...';

      try {
        const res = await API.login({ role, identifier, password });
        API.setSession(res.token, res.user);
        UI.toast(`Welcome back, ${res.user.name}!`, 'success');
        await onLoginSuccess(res.user);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.classList.remove('hidden');
      } finally {
        btn.disabled = false;
        btn.textContent = oldText;
      }
    }

    document.getElementById('loginForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await performLogin(
        activeRole,
        document.getElementById('loginIdentifier').value.trim(),
        document.getElementById('loginPassword').value
      );
    });

    

    let otpSent = false;
    document.getElementById('otpForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('authErrorBox'); errBox.classList.add('hidden');
      const phone = document.getElementById('otpPhone').value.trim();
      try {
        if (!otpSent) {
          const r = await API.requestOtp({ phone });
          otpSent = true;
          document.getElementById('otpCodeField').classList.remove('hidden');
          document.getElementById('otpSubmitBtn').textContent = 'Verify OTP & Sign In →';
          document.getElementById('otpHint').textContent = r.message || 'OTP bheja gaya hai.';
        } else {
          const res = await API.verifyOtp({ phone, code: document.getElementById('otpCode').value.trim() });
          API.setSession(res.token, res.user);
          UI.toast(`Welcome, ${res.user.name}!`, 'success');
          await onLoginSuccess(res.user);
        }
      } catch (err) { errBox.textContent = err.message; errBox.classList.remove('hidden'); }
    });
    document.getElementById('setupForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errBox = document.getElementById('authErrorBox'); errBox.classList.add('hidden');
      try {
        const res = await API.setupOwner({
          name: document.getElementById('setupName').value.trim(),
          phone: document.getElementById('setupPhone').value.trim(),
          email: document.getElementById('setupEmail').value.trim(),
          password: document.getElementById('setupPassword').value
        });
        API.setSession(res.token, res.user);
        await onLoginSuccess(res.user);
      } catch (err) { errBox.textContent = err.message; errBox.classList.remove('hidden'); }
    });
    loadPublicShowcase();
  }

  global.FWR_AUTH = { initAuth };
})(window);
