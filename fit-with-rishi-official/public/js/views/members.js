// Members Directory + Dedicated Add New Member Registration Module

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let query = '';
  let statusFilter = 'all';
  let sortBy = 'name';
  let page = 1;
  const pageSize = 6;

  async function renderDirectory(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Members Directory...</div>`;
    const [memRes, trRes, plansRes] = await Promise.all([API.getMembers(), API.getTrainers(), API.getPlans()]);
    const members = API.asArray(memRes.members);
    const trainers = API.asArray(trRes.trainers);
    const plans = API.asArray(plansRes.membership_plans);
    const isOwner = ctx.user.role === 'owner';

    function paint() {
      const q = query.trim().toLowerCase();
      let list = members.filter((m) => {
        if (q && !(`${m.name} ${m.id} ${m.phone} ${m.fitnessGoals} ${m.assignedTrainerName}`.toLowerCase().includes(q))) return false;
        if (statusFilter === 'active' && m.membershipStatus !== 'Active') return false;
        if (statusFilter === 'expiring' && m.membershipStatus !== 'Expiring Soon') return false;
        if (statusFilter === 'expired' && m.membershipStatus !== 'Expired') return false;
        return true;
      });

      list.sort((a, b) => {
        if (sortBy === 'attendance') return b.totalDaysAttended - a.totalDaysAttended;
        if (sortBy === 'expiry') return a.daysLeft - b.daysLeft;
        return a.name.localeCompare(b.name);
      });

      const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
      if (page > totalPages) page = totalPages;
      const paged = list.slice((page - 1) * pageSize, page * pageSize);

      container.innerHTML = `
        <div class="toolbar">
          <div class="toolbar-left">
            <input type="search" id="memSearch" class="input-pill" value="${UI.esc(query)}" placeholder="Search member name, ID, phone, goal..." style="min-width:250px;" />
            <select id="memStatusFilter" class="input-pill">
              <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="active" ${statusFilter === 'active' ? 'selected' : ''}>Active</option>
              <option value="expiring" ${statusFilter === 'expiring' ? 'selected' : ''}>Expiring Soon</option>
              <option value="expired" ${statusFilter === 'expired' ? 'selected' : ''}>Expired</option>
            </select>
            <select id="memSort" class="input-pill">
              <option value="name" ${sortBy === 'name' ? 'selected' : ''}>Sort: Name A–Z</option>
              <option value="attendance" ${sortBy === 'attendance' ? 'selected' : ''}>Sort: Days Attended</option>
              <option value="expiry" ${sortBy === 'expiry' ? 'selected' : ''}>Sort: Expiring Earliest</option>
            </select>
          </div>
          <div class="toolbar-right">
            ${isOwner ? `<button type="button" id="goAddMemberBtn" class="btn btn-primary btn-sm">+ Add New Member</button>` : ''}
          </div>
        </div>

        <div class="grid-3">
          ${paged
            .map((m) => {
              const badgeCls = m.membershipStatus === 'Active' ? 'badge-success' : m.membershipStatus === 'Expiring Soon' ? 'badge-warning' : 'badge-danger';
              return `
                <article class="card" style="display:flex;flex-direction:column;gap:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div style="display:flex;gap:10px;align-items:center;">
                      <div class="avatar"><img src="${UI.esc(m.photo || './assets/images/member-default.svg')}" alt="${UI.esc(m.name)}" /></div>
                      <div>
                        <strong style="font-size:1rem;">${UI.esc(m.name)}</strong>
                        <div class="text-muted" style="font-size:0.76rem;">${UI.esc(m.id)} · ${m.age}y ${UI.esc(m.gender)}</div>
                      </div>
                    </div>
                    <span class="badge ${badgeCls}">${UI.esc(m.membershipStatus)}</span>
                  </div>

                  <div class="grid-2" style="gap:8px;font-size:0.8rem;">
                    <div style="background:var(--surface-2);padding:8px;border-radius:10px;">
                      <div class="text-dim" style="font-size:0.7rem;">Plan &amp; Expiry</div>
                      <strong class="text-accent">${UI.esc(m.planName)}</strong>
                      <div class="text-muted" style="font-size:0.72rem;">${m.daysLeft >= 0 ? `${m.daysLeft} days left` : `Expired ${Math.abs(m.daysLeft)}d ago`}</div>
                    </div>
                    <div style="background:var(--surface-2);padding:8px;border-radius:10px;">
                      <div class="text-dim" style="font-size:0.7rem;">Attendance</div>
                      <strong>${m.totalDaysAttended} Total Days</strong>
                      <div class="text-muted" style="font-size:0.72rem;">${m.monthPresentDays}d present · ${m.monthAbsentDays}d absent</div>
                    </div>
                  </div>

                  <div style="font-size:0.8rem;color:var(--text-muted);">
                    <div><strong>Phone:</strong> ${UI.esc(m.phone)}</div>
                    <div><strong>Trainer:</strong> ${UI.esc(m.assignedTrainerName)} ${m.ptSessionsTotal ? `(${m.ptSessionsUsed}/${m.ptSessionsTotal} PT)` : ''}</div>
                    <div><strong>Goal:</strong> ${UI.esc(m.fitnessGoals)}</div>
                  </div>

                  <div style="display:flex;gap:8px;margin-top:auto;">
                    <button type="button" class="btn btn-outline btn-sm view-mem-btn" data-mid="${UI.esc(m.id)}" style="flex:1;">Profile &amp; Renew</button>
                    ${isOwner ? `<button type="button" class="btn btn-danger btn-sm del-mem-btn" data-mid="${UI.esc(m.id)}">Delete</button>` : ''}
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>

        <div id="memPaginationMount"></div>
      `;

      document.getElementById('memPaginationMount').appendChild(
        UI.renderPagination({ total: list.length, page, pageSize, onPageChange: (p) => { page = p; paint(); } })
      );

      document.getElementById('memSearch').addEventListener('input', (e) => { query = e.target.value; page = 1; paint(); });
      document.getElementById('memStatusFilter').addEventListener('change', (e) => { statusFilter = e.target.value; page = 1; paint(); });
      document.getElementById('memSort').addEventListener('change', (e) => { sortBy = e.target.value; paint(); });
      const addBtn = document.getElementById('goAddMemberBtn');
      if (addBtn) addBtn.addEventListener('click', () => ctx.navigate('add-member'));

      container.querySelectorAll('.del-mem-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.deleteMember(btn.dataset.mid);
          UI.toast('Member removed from database.', 'success');
          renderDirectory(container, ctx);
        });
      });

      container.querySelectorAll('.view-mem-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const m = members.find((x) => x.id === btn.dataset.mid);
          if (!m) return;
          UI.openModal({
            kicker: `MEMBER PROFILE · ${m.id}`,
            title: m.name,
            wide: true,
            html: `
              <div class="grid-2" style="margin-bottom:14px;">
                <div class="card" style="padding:12px;"><strong>Phone:</strong> ${UI.esc(m.phone)}<br/><strong>Email:</strong> ${UI.esc(m.email)}<br/><strong>Emergency:</strong> ${UI.esc(m.emergencyContact || '—')}<br/><strong>Address:</strong> ${UI.esc(m.address || '—')}</div>
                <div class="card" style="padding:12px;"><strong>Membership:</strong> ${UI.esc(m.planName)}<br/><strong>Start:</strong> ${UI.formatDate(m.startDate)} · <strong>Expiry:</strong> ${UI.formatDate(m.expiryDate)}<br/><strong>Membership Status:</strong> ${UI.esc(m.membershipPaymentStatus)}<br/><strong>PT Status:</strong> ${UI.esc(m.ptPaymentStatus)}</div>
              </div>
              <h4 style="margin-bottom:8px;">Quick Renew Membership</h4>
              <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px;">
                ${plans.map((p) => `<button type="button" class="btn btn-outline btn-sm modal-renew-plan" data-months="${p.months}" data-name="${UI.esc(p.name)}" data-price="${p.price}">Renew ${UI.esc(p.name)} (${UI.inr(p.price)})</button>`).join('')}
              </div>
              ${
                isOwner
                  ? `<form id="assignTrainerQuickForm" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding-top:12px;border-top:1px solid var(--border);">
                      <label style="font-size:0.82rem;font-weight:700;">Assign Personal Trainer:</label>
                      <select id="quickTrainerSel" class="input-pill">
                        <option value="">Self Training</option>
                        ${trainers.map((t) => `<option value="${t.id}" ${m.assignedTrainerId === t.id ? 'selected' : ''}>${UI.esc(t.name)}</option>`).join('')}
                      </select>
                      <button type="submit" class="btn btn-primary btn-sm">Update Trainer</button>
                    </form>`
                  : ''
              }
            `
          });

          document.querySelectorAll('.modal-renew-plan').forEach((rb) => {
            rb.addEventListener('click', async () => {
              await API.renewMember(m.id, { months: Number(rb.dataset.months), planName: rb.dataset.name, amount: Number(rb.dataset.price), method: 'UPI' });
              UI.closeModal();
              UI.toast(`Renewed ${m.name} (${rb.dataset.name})`, 'success');
              renderDirectory(container, ctx);
            });
          });

          const af = document.getElementById('assignTrainerQuickForm');
          if (af) {
            af.addEventListener('submit', async (e) => {
              e.preventDefault();
              await API.updateMember(m.id, { assignedTrainerId: document.getElementById('quickTrainerSel').value || null });
              UI.closeModal();
              UI.toast('Updated assigned trainer.', 'success');
              renderDirectory(container, ctx);
            });
          }
        });
      });
    }

    paint();
  }

  // Dedicated Separate Add New Member Module
  async function renderAddMember(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Preparing Registration Form...</div>`;
    const [plansRes, trRes] = await Promise.all([API.getPlans(), API.getTrainers()]);
    const plans = API.asArray(plansRes.membership_plans);
    const ptPackages = API.asArray(plansRes.pt_packages);
    const trainers = API.asArray(trRes.trainers);

    const today = new Date().toISOString().slice(0, 10);
    let uploadedPhotoUrl = '';

    container.innerHTML = `
      <div class="card" style="max-width:920px;margin:0 auto;">
        <div class="card-header">
          <div>
            <span class="badge badge-accent">SEPARATE REGISTRATION MODULE</span>
            <h3 class="card-title" style="font-size:1.3rem;margin-top:6px;">Add New Gym Member</h3>
            <p class="card-sub">Automatically creates a unique Member ID (e.g. FWR-1009), login credentials, and separate membership &amp; PT billing records.</p>
          </div>
          <button type="button" class="btn btn-outline btn-sm" id="backToMembersBtn">← All Members</button>
        </div>

        <form id="addNewMemberFullForm" class="form-grid">
          <div class="field"><label>Full Name *</label><input type="text" id="regName" required placeholder="e.g. Aditya Sharma" /></div>
          <div class="field"><label>Phone Number *</label><input type="tel" id="regPhone" required placeholder="9820011223" /></div>
          <div class="field"><label>Email Address</label><input type="email" id="regEmail" placeholder="aditya@example.com" /></div>
          <div class="field"><label>Age &amp; Gender</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input type="number" id="regAge" min="14" max="85" value="26" />
              <select id="regGender"><option>Male</option><option>Female</option><option>Other</option></select>
            </div>
          </div>
          <div class="field"><label>Emergency Contact</label><input type="text" id="regEmergency" placeholder="Parent / Spouse Name & Phone" /></div>
          <div class="field"><label>Profile Photo (Upload)</label>
            <input type="file" id="regPhotoFile" accept="image/*" />
            <small id="regPhotoStatus" class="text-muted">Optional — defaults to club avatar</small>
          </div>
          <div class="field span-2"><label>Address</label><input type="text" id="regAddress" placeholder="Full residential address" /></div>
          <div class="field"><label>Membership Plan *</label>
            <select id="regPlan">
              ${plans.map((p) => `<option value="${p.id}" data-months="${p.months}" data-price="${p.price}">${UI.esc(p.name)} (${p.months} mo · ${UI.inr(p.price)})</option>`).join('')}
              <option value="custom" data-months="2" data-price="4500">Custom Membership Plan</option>
            </select>
          </div>
          <div class="field"><label>Membership Fee (₹) &amp; Custom Months</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <input type="number" id="regMemFee" value="${plans[0] ? plans[0].price : 2500}" />
              <input type="number" id="regPlanMonths" min="1" max="36" value="${plans[0] ? plans[0].months : 1}" />
            </div>
          </div>
          <div class="field"><label>Membership Start Date *</label><input type="date" id="regStart" value="${today}" required /></div>
          <div class="field"><label>Membership Expiry Date *</label><input type="date" id="regExpiry" required /></div>
          <div class="field"><label>Assigned Personal Trainer (Separate PT Fee)</label>
            <select id="regTrainer">
              <option value="">No Personal Trainer (Gym Access Only)</option>
              ${trainers.map((t) => `<option value="${t.id}" data-ptfee="${t.monthlyPtFee}">${UI.esc(t.name)} (★ ${t.rating} · ${UI.inr(t.monthlyPtFee)}/mo PT)</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>PT Package &amp; Sessions</label>
            <select id="regPtPkg">
              <option value="">None</option>
              ${ptPackages.map((pk) => `<option value="${pk.id}" data-sessions="${pk.sessions}" data-mult="${pk.baseMultiplier}">${UI.esc(pk.name)} (${pk.sessions} sessions)</option>`).join('')}
            </select>
          </div>
          <div class="field"><label>Fitness Goals</label><input type="text" id="regGoals" value="Strength & Body Recomposition" /></div>
          <div class="field"><label>Initial Login Password</label><input type="text" id="regPassword" value="Member@123" /></div>
          <div class="field"><label>Membership Payment Status</label>
            <select id="regMemPayStatus"><option value="Paid">Paid</option><option value="Pending">Pending</option></select>
          </div>
          <div class="field"><label>Payment Method &amp; PT Payment Status</label>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
              <select id="regPayMethod"><option value="UPI">UPI</option><option value="Card">Card</option><option value="Cash">Cash</option><option value="Bank Transfer">Bank Transfer</option></select>
              <select id="regPtPayStatus"><option value="Paid">PT Paid</option><option value="Pending">PT Pending</option></select>
            </div>
          </div>

          <div class="span-2" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;padding-top:14px;border-top:1px solid var(--border);">
            <div id="regTotalsPreview" style="font-size:0.9rem;"></div>
            <button type="submit" id="regSubmitBtn" class="btn btn-primary btn-lg">Create Member &amp; Generate ID</button>
          </div>
        </form>
      </div>
    `;

    function syncExpiryAndTotals() {
      const months = Number(document.getElementById('regPlanMonths').value) || 1;
      const startVal = document.getElementById('regStart').value || today;
      const d = new Date(startVal + 'T00:00:00');
      d.setMonth(d.getMonth() + months);
      document.getElementById('regExpiry').value = d.toISOString().slice(0, 10);

      const memFee = Number(document.getElementById('regMemFee').value) || 0;
      const trOpt = document.getElementById('regTrainer').selectedOptions[0];
      const pkOpt = document.getElementById('regPtPkg').selectedOptions[0];
      const ptBase = trOpt && trOpt.dataset.ptfee ? Number(trOpt.dataset.ptfee) : 0;
      const ptMult = pkOpt && pkOpt.dataset.mult ? Number(pkOpt.dataset.mult) : 0;
      const ptFee = Math.round(ptBase * ptMult);

      document.getElementById('regTotalsPreview').innerHTML = `
        Membership Fee: <strong>${UI.inr(memFee)}</strong> ·
        Separate PT Fee: <strong>${UI.inr(ptFee)}</strong> ·
        Total: <strong class="text-accent">${UI.inr(memFee + ptFee)}</strong>
      `;
      return { memFee, ptFee };
    }

    document.getElementById('regPlan').addEventListener('change', (e) => {
      const opt = e.target.selectedOptions[0];
      if (opt && opt.value !== 'custom') {
        document.getElementById('regMemFee').value = opt.dataset.price;
        document.getElementById('regPlanMonths').value = opt.dataset.months;
      }
      syncExpiryAndTotals();
    });
    ['regMemFee', 'regPlanMonths', 'regStart', 'regTrainer', 'regPtPkg'].forEach((id) => {
      document.getElementById(id).addEventListener('change', syncExpiryAndTotals);
    });
    syncExpiryAndTotals();

    document.getElementById('regPhotoFile').addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      document.getElementById('regPhotoStatus').textContent = 'Uploading photo...';
      try {
        const up = await API.uploadFile(file);
        uploadedPhotoUrl = up.url;
        document.getElementById('regPhotoStatus').textContent = `✓ Uploaded ${up.fileName}`;
      } catch (err) {
        document.getElementById('regPhotoStatus').textContent = err.message;
      }
    });

    document.getElementById('backToMembersBtn').addEventListener('click', () => ctx.navigate('members'));

    document.getElementById('addNewMemberFullForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const { memFee, ptFee } = syncExpiryAndTotals();
      const pkOpt = document.getElementById('regPtPkg').selectedOptions[0];
      const planOpt = document.getElementById('regPlan').selectedOptions[0];
      const btn = document.getElementById('regSubmitBtn');
      btn.disabled = true;

      try {
        const res = await API.createMember({
          name: document.getElementById('regName').value.trim(),
          phone: document.getElementById('regPhone').value.trim(),
          email: document.getElementById('regEmail').value.trim(),
          age: Number(document.getElementById('regAge').value),
          gender: document.getElementById('regGender').value,
          emergencyContact: document.getElementById('regEmergency').value.trim(),
          address: document.getElementById('regAddress').value.trim(),
          photo: uploadedPhotoUrl,
          planId: document.getElementById('regPlan').value,
          planName: planOpt.value === 'custom' ? `Custom Plan (${document.getElementById('regPlanMonths').value} Months)` : planOpt.textContent.split('(')[0].trim(),
          planMonths: Number(document.getElementById('regPlanMonths').value),
          membershipFee: memFee,
          startDate: document.getElementById('regStart').value,
          expiryDate: document.getElementById('regExpiry').value,
          assignedTrainerId: document.getElementById('regTrainer').value || null,
          ptPackageId: document.getElementById('regPtPkg').value || null,
          ptSessionsTotal: pkOpt && pkOpt.dataset.sessions ? Number(pkOpt.dataset.sessions) : 0,
          ptFee,
          fitnessGoals: document.getElementById('regGoals').value.trim(),
          password: document.getElementById('regPassword').value,
          membershipPaymentStatus: document.getElementById('regMemPayStatus').value,
          ptPaymentStatus: document.getElementById('regPtPayStatus').value,
          paymentMethod: document.getElementById('regPayMethod').value
        });

        UI.toast(`Registered ${res.member.name} (${res.member.id})!`, 'success');
        UI.openModal({
          kicker: 'MEMBER ACCOUNT CREATED',
          title: `Welcome ${res.member.name}!`,
          html: `
            <p class="text-muted" style="margin-bottom:12px;">Member ID and login credentials have been generated in the database:</p>
            <div class="card" style="background:var(--surface-2);margin-bottom:14px;">
              <div><strong>Member ID:</strong> <span class="text-accent">${UI.esc(res.credentials.memberId)}</span></div>
              <div><strong>Phone Login:</strong> ${UI.esc(res.credentials.phone)}</div>
              <div><strong>Email Login:</strong> ${UI.esc(res.credentials.email)}</div>
              <div><strong>Password:</strong> ${UI.esc(res.credentials.password)}</div>
            </div>
            <button type="button" class="btn btn-primary full-width" id="doneRegBtn">Go to Members Directory</button>
          `
        });
        document.getElementById('doneRegBtn').addEventListener('click', () => {
          UI.closeModal();
          ctx.navigate('members');
        });
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        btn.disabled = false;
      }
    });
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['members'] = { render: renderDirectory };
  global.FWR_VIEWS['add-member'] = { render: renderAddMember };
})(window);
