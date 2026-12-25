// Fit With Rishi SaaS — Main Role-Based Router, Trainer Dashboard, Notifications & PWA Controls

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let currentUser = null;
  let currentRoute = '';
  let gymSettings = {};
  let deferredPrompt = null;

  const ROLE_MENUS = {
    owner: [
      { group: 'Command Center', items: [
        { id: 'owner-dashboard', label: 'Owner Dashboard', shortLabel: 'Home', icon: '⚡', mobile: true },
        { id: 'attendance', label: 'Attendance Desk', shortLabel: 'Attend', icon: '✓', mobile: true },
        { id: 'members', label: 'Members Directory', shortLabel: 'Members', icon: '👥', mobile: true },
        { id: 'add-member', label: 'Add New Member', icon: '➕' }
      ]},
      { group: 'Billing & Coaching', items: [
        { id: 'fees', label: 'Membership & PT Fees', shortLabel: 'Fees', icon: '💳', mobile: true },
        { id: 'finance', label: 'Financial Reports', icon: '📊' },
        { id: 'trainers', label: 'Trainers & Ratings', icon: '🏋️' },
        { id: 'workouts', label: 'Workout Plans', icon: '📋' },
        { id: 'diets', label: 'Diet & Nutrition', icon: '🥗' }
      ]},
      { group: 'Club & Support', items: [
        { id: 'chat', label: 'Trainer-Member Chat', icon: '💬' },
        { id: 'gallery', label: 'Gym Gallery (8 Zones)', icon: '📸' },
        { id: 'support', label: 'Help & Support', shortLabel: 'Help', icon: '🛟', mobile: true }
      ]}
    ],
    trainer: [
      { group: 'Coach Workspace', items: [
        { id: 'trainer-dashboard', label: 'Trainer Dashboard', shortLabel: 'Home', icon: '⚡', mobile: true },
        { id: 'members', label: 'Assigned Clients', shortLabel: 'Clients', icon: '👥', mobile: true },
        { id: 'attendance', label: 'Client Attendance', icon: '✓' },
        { id: 'workouts', label: 'Workout Plans', shortLabel: 'Workouts', icon: '📋', mobile: true },
        { id: 'diets', label: 'Diet & Nutrition', icon: '🥗' },
        { id: 'chat', label: 'Private Client Chat', shortLabel: 'Chat', icon: '💬', mobile: true }
      ]},
      { group: 'Club Info', items: [
        { id: 'trainers', label: 'Trainers & Reviews', icon: '🏋️' },
        { id: 'gallery', label: 'Gym Gallery', icon: '📸' },
        { id: 'support', label: 'Help & Support', shortLabel: 'Help', icon: '🛟', mobile: true }
      ]}
    ],
    member: [
      { group: 'My Fitness Portal', items: [
        { id: 'member-portal', label: 'My Dashboard', shortLabel: 'Home', icon: '⚡', mobile: true },
        { id: 'workouts', label: 'My Workout Plan', shortLabel: 'Workouts', icon: '📋', mobile: true },
        { id: 'diets', label: 'My Diet Plan', shortLabel: 'Diet', icon: '🥗', mobile: true },
        { id: 'chat', label: 'Coach Chat', shortLabel: 'Chat', icon: '💬', mobile: true }
      ]},
      { group: 'Club & Support', items: [
        { id: 'trainers', label: 'Trainers & Ratings', icon: '🏋️' },
        { id: 'gallery', label: 'Gym Gallery', icon: '📸' },
        { id: 'support', label: 'Help & Support', shortLabel: 'Help', icon: '🛟', mobile: true }
      ]}
    ]
  };

  // Dedicated Trainer Portal Dashboard
  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['trainer-dashboard'] = {
    async render(container, ctx) {
      container.innerHTML = `<div class="loading-banner">Loading Trainer Workspace...</div>`;
      const data = await API.getDashboard();
      const t = data.trainer || {};
      const clients = API.asArray(data.clients);

      container.innerHTML = `
        <div class="card" style="margin-bottom:18px;border-color:var(--accent-border);">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
            <div style="display:flex;gap:14px;align-items:center;">
              <div class="avatar" style="width:56px;height:56px;"><img src="${UI.esc(t.photo || './assets/images/trainer-rishi.svg')}" alt="${UI.esc(t.name)}" /></div>
              <div>
                <span class="badge badge-accent">PERSONAL TRAINER PORTAL</span>
                <h3 style="font-size:1.3rem;font-weight:900;margin-top:4px;">${UI.esc(t.name)}</h3>
                <div class="text-muted" style="font-size:0.8rem;">★ ${t.rating || 4.9}/5 (${t.reviewCount || 0} reviews) · ${API.asArray(t.certifications).join(' · ')}</div>
              </div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-primary btn-sm" data-tgo="workouts">+ Assign Workout</button>
              <button type="button" class="btn btn-outline btn-sm" data-tgo="diets">+ Share Diet</button>
              <button type="button" class="btn btn-outline btn-sm" data-tgo="chat">💬 Open Client Chat</button>
            </div>
          </div>
        </div>

        <div class="grid-4" style="margin-bottom:18px;">
          <div class="kpi-tile"><div class="kpi-tile-top"><span>Assigned Clients</span><span>👥</span></div><div class="kpi-tile-val text-accent">${clients.length}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-top"><span>Today Client Check-Ins</span><span>✓</span></div><div class="kpi-tile-val text-success">${data.todayClientCheckins || 0}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-top"><span>Workout Plans</span><span>📋</span></div><div class="kpi-tile-val">${data.workoutsCount || 0}</div></div>
          <div class="kpi-tile"><div class="kpi-tile-top"><span>Unread Client Messages</span><span>💬</span></div><div class="kpi-tile-val text-warning">${data.unreadMessages || 0}</div></div>
        </div>

        <div class="card">
          <div class="card-header"><h4 class="card-title">My Assigned Clients</h4></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Client</th><th>Goal</th><th>PT Sessions</th><th>Month Attendance</th><th>Membership</th><th>Action</th></tr></thead>
              <tbody>
                ${clients
                  .map(
                    (c) => `
                    <tr>
                      <td><strong>${UI.esc(c.name)}</strong><br/><small class="text-muted">${UI.esc(c.id)}</small></td>
                      <td>${UI.esc(c.fitnessGoals)}</td>
                      <td><strong>${c.ptSessionsUsed}/${c.ptSessionsTotal}</strong></td>
                      <td>${c.monthPresentDays} present · ${c.monthAbsentDays} absent</td>
                      <td><span class="badge ${c.membershipStatus === 'Active' ? 'badge-success' : 'badge-warning'}">${UI.esc(c.membershipStatus)}</span></td>
                      <td><button type="button" class="btn btn-outline btn-xs tr-log-prog-btn" data-cid="${UI.esc(c.id)}" data-cname="${UI.esc(c.name)}">+ Log Progress</button></td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;

      container.querySelectorAll('[data-tgo]').forEach((b) => b.addEventListener('click', () => ctx.navigate(b.dataset.tgo)));
      container.querySelectorAll('.tr-log-prog-btn').forEach((b) => {
        b.addEventListener('click', () => {
          UI.openModal({
            kicker: 'CLIENT PROGRESS',
            title: `Update Progress: ${b.dataset.cname}`,
            html: `
              <form id="trProgForm" class="form-grid">
                <div class="field"><label>Weight (kg) *</label><input type="number" step="0.1" id="tpW" required /></div>
                <div class="field"><label>Body Fat %</label><input type="number" step="0.1" id="tpBf" /></div>
                <div class="field span-2"><label>Coach Note</label><input type="text" id="tpNote" required placeholder="Strength milestone or measurement..." /></div>
                <div class="span-2"><button type="submit" class="btn btn-primary full-width">Save Client Progress</button></div>
              </form>
            `
          });
          document.getElementById('trProgForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            await API.addProgress(b.dataset.cid, {
              weightKg: Number(document.getElementById('tpW').value),
              bodyFatPct: document.getElementById('tpBf').value ? Number(document.getElementById('tpBf').value) : null,
              note: document.getElementById('tpNote').value.trim()
            });
            UI.closeModal();
            UI.toast('Client progress updated!', 'success');
            render(container, ctx);
          });
        });
      });
    }
  };

  function getDefaultRoute(role) {
    if (role === 'owner') return 'owner-dashboard';
    if (role === 'trainer') return 'trainer-dashboard';
    return 'member-portal';
  }

  function buildNavigation(role) {
    const groups = ROLE_MENUS[role] || ROLE_MENUS.member;
    const navEl = document.getElementById('sidebarNav');
    navEl.innerHTML = groups
      .map(
        (g) => `
        <div class="sidebar-group-label">${UI.esc(g.group)}</div>
        ${g.items
          .map(
            (it) => `
            <button type="button" class="sidebar-link ${it.id === currentRoute ? 'active' : ''}" data-route="${it.id}" title="${UI.esc(it.label)}">
              <span class="nav-left"><span>${it.icon}</span><span class="nav-label">${UI.esc(it.label)}</span></span>
            </button>`
          )
          .join('')}
      `
      )
      .join('');

    const mobItems = groups.flatMap((g) => g.items).filter((i) => i.mobile).slice(0, 5);
    const mobEl = document.getElementById('mobileBottomBar');
    mobEl.innerHTML = mobItems
      .map(
        (it) => `
        <button type="button" class="mob-tab ${it.id === currentRoute ? 'active' : ''}" data-route="${it.id}">
          <span style="font-size:1.05rem;">${it.icon}</span>
          <span>${UI.esc(it.shortLabel || it.label.split(' ')[0])}</span>
        </button>`
      )
      .join('');

    document.querySelectorAll('[data-route]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.route));
    });
  }

  async function navigate(route) {
    currentRoute = route;
    localStorage.setItem('fwr_preview_route', route);
    closeMobileSidebar();
    document.querySelectorAll('[data-route]').forEach((el) => {
      el.classList.toggle('active', el.dataset.route === route);
    });

    const view = global.FWR_VIEWS[route];
    const container = document.getElementById('viewContainer');
    const titleMap = {
      'owner-dashboard': ['Owner Dashboard', '8 business modules & real-time gym analytics'],
      'trainer-dashboard': ['Trainer Dashboard', 'Assigned clients, plans & session tracking'],
      'member-portal': ['My Member Portal', 'Private membership, attendance, plans & progress'],
      'attendance': ['Attendance Management', 'Check-in / check-out, monthly reports & records'],
      'members': ['Members Directory', 'Search, filter, sort, pagination & renewals'],
      'add-member': ['Add New Member', 'Separate onboarding with auto Member ID & login'],
      'fees': ['Membership & PT Fees', 'Completely separated gym access & PT packages'],
      'finance': ['Financial Management', 'Monthly revenue, pending fees & downloadable receipts'],
      'trainers': ['Trainer Management', 'Certified profiles, badges, ratings & 4-tier PT fees'],
      'workouts': ['Workout Plans', 'Custom exercises, sets, reps, rest & demo images'],
      'diets': ['Diet & Nutrition Plans', 'Breakfast, lunch, dinner, snacks & nutrition notes'],
      'chat': ['Private Chat System', 'Direct 1-to-1 trainer & member messaging'],
      'gallery': ['Gym Gallery', '8 facility categories with upload, edit & remove'],
      'support': ['Help & Support', 'Editable gym contact info, maps, WhatsApp & FAQs']
    };

    const [t, sub] = titleMap[route] || ['Fit With Rishi', 'Gym Management SaaS'];
    document.getElementById('viewTitle').textContent = t;
    document.getElementById('viewSubtitle').textContent = sub;

    try {
      await view.render(container, { user: currentUser, gymSettings, navigate });
    } catch (err) {
      container.innerHTML = `<div class="error-banner">${UI.esc(err.message)}</div>`;
      if (err.status === 401) handleLogout();
    }
    refreshNotifications();
  }

  async function refreshNotifications() {
    if (!currentUser) return;
    try {
      const res = await API.getNotifications();
      const list = API.asArray(res.notifications);
      const unread = list.filter((n) => !n.read).length;
      const badge = document.getElementById('notifBadge');
      badge.textContent = String(unread);
      badge.classList.toggle('hidden', unread === 0);

      const listEl = document.getElementById('notifList');
      listEl.innerHTML = list.length
        ? list
            .map(
              (n) => `
              <div style="padding:10px;border-radius:10px;background:${n.read ? 'var(--surface-2)' : 'var(--accent-soft)'};border:1px solid ${n.read ? 'var(--border)' : 'var(--accent-border)'};font-size:0.8rem;">
                <div style="display:flex;justify-content:space-between;gap:8px;">
                  <strong>${UI.esc(n.title)}</strong>
                  <span class="badge badge-neutral">${UI.esc(n.kind)}</span>
                </div>
                <div class="text-muted" style="margin-top:3px;">${UI.esc(n.message)}</div>
              </div>`
            )
            .join('')
        : `<div class="text-muted" style="font-size:0.82rem;">You're all caught up!</div>`;
    } catch {
      // ignore
    }
  }

  async function enterWorkspace(user) {
    currentUser = user;
    document.getElementById('authPortal').classList.add('hidden');
    document.getElementById('appWorkspace').classList.remove('hidden');

    document.getElementById('sidebarRoleBanner').innerHTML = `<span>${UI.esc(user.role)} PORTAL</span><span>RBAC</span>`;
    document.getElementById('sidebarUserAvatar').textContent = UI.initials(user.name);
    document.getElementById('sidebarUserName').textContent = user.name;
    document.getElementById('sidebarUserMeta').textContent = user.entityId || user.email;

    try {
      const me = await API.me();
      gymSettings = me.gym_settings || {};
    } catch {
      // fallback
    }

    const allowedIds = (ROLE_MENUS[user.role] || []).flatMap((g) => g.items.map((i) => i.id));
    const urlRoute = new URLSearchParams(location.search).get('route') || localStorage.getItem('fwr_preview_route');
    currentRoute = urlRoute && allowedIds.includes(urlRoute) ? urlRoute : getDefaultRoute(user.role);
    buildNavigation(user.role);
    await navigate(currentRoute);
  }

  function handleLogout() {
    API.clearSession();
    localStorage.removeItem('fwr_preview_route');
    currentUser = null;
    document.getElementById('appWorkspace').classList.add('hidden');
    document.getElementById('authPortal').classList.remove('hidden');
    document.getElementById('notifPopover').classList.add('hidden');
  }

  function openMobileSidebar() {
    document.getElementById('sidebar').classList.add('open');
    document.getElementById('sidebarOverlay').classList.add('open');
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebarOverlay').classList.remove('open');
  }

  async function openInstallModal() {
    let mobileUrl = null;
    try {
      const pub = await API.getPublic();
      mobileUrl = pub.mobileUrl || null;
    } catch {}

    UI.openModal({
      kicker: 'MOBILE & DESKTOP APP',
      title: 'Open on Mobile & Install App',
      html: `
        ${
          mobileUrl
            ? `<div class="card" style="background:var(--accent-soft);border-color:var(--accent-border);margin-bottom:12px;">
                 <strong style="color:var(--accent);font-size:0.86rem;">📱 Open on Mobile Chrome (Same Wi-Fi):</strong>
                 <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:6px;flex-wrap:wrap;">
                   <code id="mobileLanUrlCode" style="font-size:0.95rem;font-weight:800;">${UI.esc(mobileUrl)}</code>
                   <button type="button" id="copyMobileUrlBtn" class="btn btn-primary btn-xs">Copy URL</button>
                 </div>
                 <div class="text-muted" style="font-size:0.75rem;margin-top:6px;">Connect phone to the same Wi-Fi, open Chrome, and paste this URL. (Allow TCP Port 8080 in Windows Firewall if prompted.)</div>
               </div>`
            : ''
        }
        <div class="card" style="background:var(--surface-2);margin-bottom:10px;">
          <strong>Android Chrome (Mobile App Mode):</strong><br/>
          Open the URL in Chrome → Menu (⋮) → <strong>Add to Home screen</strong> / <strong>Install app</strong>.
        </div>
        <div class="card" style="background:var(--surface-2);margin-bottom:10px;">
          <strong>iPhone Safari:</strong><br/>
          Tap <strong>Share</strong> → <strong>Add to Home Screen</strong>.
        </div>
        <div class="card" style="background:var(--surface-2);margin-bottom:12px;">
          <strong>Windows 10 / 11 Chrome &amp; Edge:</strong><br/>
          Click the <strong>Install icon (⊕)</strong> in the address bar or Menu → <strong>Install Fit With Rishi</strong>.
        </div>
        ${
          deferredPrompt
            ? `<button type="button" id="pwaInstallTriggerBtn" class="btn btn-primary full-width">⬇ Install Desktop / Mobile App Now</button>`
            : ''
        }
      `
    });
    const copyBtn = document.getElementById('copyMobileUrlBtn');
    if (copyBtn && mobileUrl) {
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(mobileUrl);
          UI.toast('Copied mobile URL!', 'success');
        } catch {
          UI.toast(mobileUrl);
        }
      });
    }
    const trig = document.getElementById('pwaInstallTriggerBtn');
    if (trig) {
      trig.addEventListener('click', async () => {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
        deferredPrompt = null;
        UI.closeModal();
      });
    }
  }

  function syncFullscreenButtons() {
    const active = Boolean(document.fullscreenElement);
    const label = active ? '✕ Exit Fullscreen' : '⛶ Fullscreen';
    ['authFullscreenBtn', 'workspaceFullscreenBtn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) btn.textContent = label;
    });
  }

  async function toggleFullscreen() {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      UI.toast('Fullscreen blocked by browser — press F11 anytime.', 'error');
    }
  }

  function toggleSidebarCollapse() {
    const collapsed = document.body.classList.toggle('sidebar-collapsed');
    localStorage.setItem('fwr_sidebar_collapsed', collapsed ? '1' : '0');
  }

  function toggleTheme() {
    const isLight = document.body.classList.toggle('theme-light');
    localStorage.setItem('fwr_theme', isLight ? 'light' : 'dark');
  }

  async function boot() {
    if (localStorage.getItem('fwr_theme') === 'light') document.body.classList.add('theme-light');
    if (localStorage.getItem('fwr_sidebar_collapsed') === '1') document.body.classList.add('sidebar-collapsed');

    if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
    });

    // Global Event Listeners
    document.getElementById('authThemeBtn').addEventListener('click', toggleTheme);
    document.getElementById('workspaceThemeBtn').addEventListener('click', toggleTheme);
    document.getElementById('authFullscreenBtn').addEventListener('click', toggleFullscreen);
    document.getElementById('workspaceFullscreenBtn').addEventListener('click', toggleFullscreen);
    document.addEventListener('fullscreenchange', syncFullscreenButtons);
    document.getElementById('collapseSidebarBtn').addEventListener('click', toggleSidebarCollapse);
    document.getElementById('authInstallBtn').addEventListener('click', openInstallModal);
    document.getElementById('workspaceInstallBtn').addEventListener('click', openInstallModal);
    document.getElementById('logoutBtn').addEventListener('click', handleLogout);
    document.getElementById('openSidebarBtn').addEventListener('click', openMobileSidebar);
    document.getElementById('closeSidebarBtn').addEventListener('click', closeMobileSidebar);
    document.getElementById('sidebarOverlay').addEventListener('click', closeMobileSidebar);
    document.getElementById('appModalCloseBtn').addEventListener('click', UI.closeModal);
    document.getElementById('appModal').addEventListener('click', (e) => {
      if (e.target.id === 'appModal') UI.closeModal();
    });

    const pop = document.getElementById('notifPopover');
    document.getElementById('notifBellBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      pop.classList.toggle('hidden');
    });
    document.addEventListener('click', (e) => {
      if (!pop.contains(e.target) && e.target.id !== 'notifBellBtn') pop.classList.add('hidden');
    });
    document.getElementById('markNotifReadBtn').addEventListener('click', async () => {
      await API.markNotificationsRead();
      refreshNotifications();
      UI.toast('All notifications marked read.', 'success');
    });

    global.FWR_AUTH.initAuth(enterWorkspace);

    const portalParam = new URLSearchParams(location.search).get('portal');
    if (portalParam && ['owner', 'trainer', 'member'].includes(portalParam)) {
      const targetTab = document.querySelector(`.role-tab[data-role="${portalParam}"]`);
      if (targetTab) targetTab.click();
    }

    // Restore active session if token valid
    const storedUser = API.getStoredUser();
    if (API.getToken() && storedUser) {
      try {
        const me = await API.me();
        gymSettings = me.gym_settings || {};
        enterWorkspace(me.user);
      } catch {
        API.clearSession();
      }
    }
  }

  async function syncFromPreview() {
    const storedUser = API.getStoredUser();
    if (!API.getToken() || !storedUser) {
      if (currentUser) handleLogout();
      return;
    }
    try {
      const me = await API.me();
      gymSettings = me.gym_settings || {};
      if (!currentUser || currentUser.id !== me.user.id) {
        await enterWorkspace(me.user);
      } else {
        const savedRoute = localStorage.getItem('fwr_preview_route');
        if (savedRoute && savedRoute !== currentRoute && global.FWR_VIEWS[savedRoute]) {
          await navigate(savedRoute);
        }
      }
    } catch {
      handleLogout();
    }
  }

  global.FWR_APP = { syncFromPreview };
  document.addEventListener('DOMContentLoaded', boot);
})(window);
