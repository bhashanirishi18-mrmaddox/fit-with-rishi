// Completely Separate Membership Fees Module & Personal Trainer Fees Module

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let activeTab = 'membership';

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Membership &amp; PT Fees...</div>`;
    const [plansRes, memRes, payRes, trRes] = await Promise.all([
      API.getPlans(),
      API.getMembers(),
      API.getPayments(),
      API.getTrainers()
    ]);

    const plans = API.asArray(plansRes.membership_plans);
    const ptPackages = API.asArray(plansRes.pt_packages);
    const members = API.asArray(memRes.members);
    const payments = API.asArray(payRes.payments);
    const trainers = API.asArray(trRes.trainers);
    const isOwner = ctx.user.role === 'owner';

    const memPayments = payments.filter((p) => p.category === 'membership');
    const ptPayments = payments.filter((p) => p.category === 'pt');
    const expiringList = members.filter((m) => m.membershipStatus === 'Expiring Soon' || m.membershipStatus === 'Expired');

    function paint() {
      container.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
          <div class="pill-tabs" role="tablist">
            <button type="button" class="pill-tab ${activeTab === 'membership' ? 'active' : ''}" data-fee-tab="membership">
              1. Gym Membership Fees (Separate)
            </button>
            <button type="button" class="pill-tab ${activeTab === 'pt' ? 'active' : ''}" data-fee-tab="pt">
              2. Personal Trainer Fees (Separate)
            </button>
          </div>
          ${
            isOwner
              ? `<button type="button" id="createCustomPlanBtn" class="btn btn-outline btn-sm">+ Add Custom Membership Plan</button>`
              : ''
          }
        </div>

        ${activeTab === 'membership' ? renderMembershipTab() : renderPtTab()}
      `;

      container.querySelectorAll('[data-fee-tab]').forEach((t) => {
        t.addEventListener('click', () => {
          activeTab = t.dataset.feeTab;
          paint();
        });
      });

      const customBtn = document.getElementById('createCustomPlanBtn');
      if (customBtn) {
        customBtn.addEventListener('click', () => {
          UI.openModal({
            kicker: 'CUSTOM MEMBERSHIP PLAN',
            title: 'Create Custom Gym Plan',
            html: `
              <form id="customPlanForm" class="form-grid">
                <div class="field span-2"><label>Plan Name *</label><input type="text" id="cpName" required placeholder="e.g. 2 Months Summer Shred" /></div>
                <div class="field"><label>Duration (Months) *</label><input type="number" id="cpMonths" min="1" max="36" value="2" required /></div>
                <div class="field"><label>Fee (₹) *</label><input type="number" id="cpPrice" min="500" value="4600" required /></div>
                <div class="field span-2"><label>Badge Label</label><input type="text" id="cpBadge" value="Custom Plan" /></div>
                <div class="span-2"><button type="submit" class="btn btn-primary full-width">Save Custom Plan</button></div>
              </form>
            `
          });
          document.getElementById('customPlanForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            await API.createPlan({
              name: document.getElementById('cpName').value.trim(),
              months: Number(document.getElementById('cpMonths').value),
              price: Number(document.getElementById('cpPrice').value),
              badge: document.getElementById('cpBadge').value.trim()
            });
            UI.closeModal();
            UI.toast('Custom membership plan saved!', 'success');
            render(container, ctx);
          });
        });
      }

      container.querySelectorAll('.renew-quick-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.renewMember(btn.dataset.mid, { months: 3, planName: 'Quarterly Renewal', amount: 6600, method: 'UPI' });
          UI.toast('Membership renewed for 3 months!', 'success');
          render(container, ctx);
        });
      });

      container.querySelectorAll('.mark-paid-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.markPaymentPaid(btn.dataset.pid, 'UPI');
          UI.toast('Payment marked as Paid & receipt updated!', 'success');
          render(container, ctx);
        });
      });

      container.querySelectorAll('.receipt-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = payments.find((x) => x.id === btn.dataset.pid);
          const m = members.find((x) => x.id === p.memberId);
          UI.downloadReceipt(p, m ? m.name : p.memberId, ctx.gymSettings);
        });
      });

      const assignPtForm = document.getElementById('assignPtPackageForm');
      if (assignPtForm) {
        assignPtForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const mid = document.getElementById('ptAssignMember').value;
          const tid = document.getElementById('ptAssignTrainer').value;
          const pkOpt = document.getElementById('ptAssignPkg').selectedOptions[0];
          const tr = trainers.find((t) => t.id === tid);
          const amount = Math.round(Number(tr.monthlyPtFee) * Number(pkOpt.dataset.mult));
          await API.createPayment({
            memberId: mid,
            trainerId: tid,
            category: 'pt',
            sessions: Number(pkOpt.dataset.sessions),
            description: `${pkOpt.textContent.trim()} with ${tr.name}`,
            amount,
            status: document.getElementById('ptAssignStatus').value,
            method: 'UPI'
          });
          UI.toast('Assigned PT package & recorded PT billing!', 'success');
          render(container, ctx);
        });
      }
    }

    function renderMembershipTab() {
      return `
        <div class="grid-4" style="margin-bottom:18px;">
          ${plans
            .map(
              (p) => `
              <div class="card" style="display:flex;flex-direction:column;gap:8px;">
                <span class="badge badge-accent" style="align-self:flex-start;">${UI.esc(p.badge)}</span>
                <h4 style="font-size:1.05rem;font-weight:800;">${UI.esc(p.name)}</h4>
                <div style="font-size:1.65rem;font-weight:900;color:var(--accent);">${UI.inr(p.price)}</div>
                <div class="text-muted" style="font-size:0.78rem;">${UI.inr(Math.round(p.price / Math.max(1, p.months)))} / month (${p.months} mo)</div>
                <ul style="list-style:none;font-size:0.78rem;color:var(--text-muted);display:flex;flex-direction:column;gap:4px;margin-top:4px;">
                  ${API.asArray(p.features).map((f) => `<li>✓ ${UI.esc(f)}</li>`).join('')}
                </ul>
              </div>`
            )
            .join('')}
        </div>

        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <div class="card-header">
              <div><h4 class="card-title">Automatic Expiry Reminders &amp; Renewals</h4><p class="card-sub">Memberships expiring within 14 days or expired</p></div>
            </div>
            <div style="display:flex;flex-direction:column;gap:8px;">
              ${
                expiringList.length
                  ? expiringList
                      .map(
                        (m) => `
                        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px;background:var(--surface-2);border-radius:10px;">
                          <div>
                            <strong>${UI.esc(m.name)}</strong> (${UI.esc(m.id)})
                            <div class="text-muted" style="font-size:0.75rem;">Start: ${UI.formatDate(m.startDate)} · Expiry: ${UI.formatDate(m.expiryDate)}</div>
                          </div>
                          ${
                            isOwner
                              ? `<button type="button" class="btn btn-primary btn-xs renew-quick-btn" data-mid="${UI.esc(m.id)}">Renew 3M</button>`
                              : `<span class="badge badge-warning">${UI.esc(m.membershipStatus)}</span>`
                          }
                        </div>`
                      )
                      .join('')
                  : `<p class="text-success">All memberships active beyond 14 days.</p>`
              }
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div><h4 class="card-title">Member Start &amp; Expiry Dates</h4><p class="card-sub">Membership status &amp; pending gym dues</p></div>
            </div>
            <div class="table-wrap">
              <table class="data-table" style="min-width:480px;">
                <thead><tr><th>Member</th><th>Plan</th><th>Start → Expiry</th><th>Fee Status</th></tr></thead>
                <tbody>
                  ${members
                    .map(
                      (m) => `
                      <tr>
                        <td><strong>${UI.esc(m.name)}</strong></td>
                        <td>${UI.esc(m.planName)}</td>
                        <td>${UI.formatDate(m.startDate)} → ${UI.formatDate(m.expiryDate)}</td>
                        <td><span class="badge ${m.membershipPaymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}">${UI.esc(m.membershipPaymentStatus)}</span></td>
                      </tr>`
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><h4 class="card-title">Membership Fee Payment History &amp; Pending Dues</h4></div></div>
          ${renderPaymentsTable(memPayments)}
        </div>
      `;
    }

    function renderPtTab() {
      return `
        <div class="grid-4" style="margin-bottom:18px;">
          ${ptPackages
            .map(
              (pk) => `
              <div class="card" style="display:flex;flex-direction:column;gap:8px;">
                <span class="badge badge-info" style="align-self:flex-start;">${pk.sessions} Sessions</span>
                <h4 style="font-size:1.05rem;font-weight:800;">${UI.esc(pk.name)}</h4>
                <div class="text-muted" style="font-size:0.8rem;">${UI.esc(pk.description)}</div>
                <div style="font-size:0.82rem;font-weight:700;color:var(--accent);margin-top:auto;">Duration: ${pk.months} Month(s) · Separate from Gym Fee</div>
              </div>`
            )
            .join('')}
        </div>

        ${
          isOwner
            ? `<div class="card" style="margin-bottom:18px;">
                <div class="card-header"><div><h4 class="card-title">Assign PT Package &amp; Record PT Billing</h4><p class="card-sub">Select member, personal trainer, and PT package</p></div></div>
                <form id="assignPtPackageForm" class="form-grid">
                  <div class="field"><label>Member</label><select id="ptAssignMember">${members.map((m) => `<option value="${m.id}">${UI.esc(m.name)} (${UI.esc(m.id)})</option>`).join('')}</select></div>
                  <div class="field"><label>Personal Trainer</label><select id="ptAssignTrainer">${trainers.map((t) => `<option value="${t.id}">${UI.esc(t.name)} (${UI.inr(t.monthlyPtFee)}/mo)</option>`).join('')}</select></div>
                  <div class="field"><label>PT Package (Sessions)</label><select id="ptAssignPkg">${ptPackages.map((pk) => `<option value="${pk.id}" data-sessions="${pk.sessions}" data-mult="${pk.baseMultiplier}">${UI.esc(pk.name)} (${pk.sessions} sessions)</option>`).join('')}</select></div>
                  <div class="field"><label>PT Payment Status</label><select id="ptAssignStatus"><option value="Paid">Paid</option><option value="Pending">Pending</option></select></div>
                  <div class="span-2"><button type="submit" class="btn btn-primary">Assign Trainer &amp; Save PT Package</button></div>
                </form>
              </div>`
            : ''
        }

        <div class="card" style="margin-bottom:18px;">
          <div class="card-header"><div><h4 class="card-title">Active PT Assignments &amp; Sessions Tracking</h4></div></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Member</th><th>Assigned Trainer</th><th>Sessions Used / Total</th><th>PT Payment Status</th></tr></thead>
              <tbody>
                ${members
                  .filter((m) => m.assignedTrainerId)
                  .map(
                    (m) => `
                    <tr>
                      <td><strong>${UI.esc(m.name)}</strong> (${UI.esc(m.id)})</td>
                      <td>${UI.esc(m.assignedTrainerName)}</td>
                      <td><strong>${m.ptSessionsUsed} / ${m.ptSessionsTotal}</strong> sessions</td>
                      <td><span class="badge ${m.ptPaymentStatus === 'Paid' ? 'badge-success' : 'badge-warning'}">${UI.esc(m.ptPaymentStatus)}</span></td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><h4 class="card-title">Personal Training Fee Payment History &amp; Pending PT Fees</h4></div></div>
          ${renderPaymentsTable(ptPayments)}
        </div>
      `;
    }

    function renderPaymentsTable(list) {
      return `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Receipt</th><th>Member</th><th>Description</th><th>Date</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${list
                .map((p) => {
                  const m = members.find((x) => x.id === p.memberId);
                  return `
                    <tr>
                      <td><strong>${UI.esc(p.receiptNo)}</strong></td>
                      <td>${UI.esc(m ? m.name : p.memberId)}</td>
                      <td>${UI.esc(p.description)}</td>
                      <td>${UI.formatDate(p.date)}</td>
                      <td><strong>${UI.inr(p.amount)}</strong></td>
                      <td><span class="badge ${p.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${UI.esc(p.status)}</span></td>
                      <td>
                        <div style="display:flex;gap:6px;">
                          ${isOwner && p.status === 'Pending' ? `<button type="button" class="btn btn-primary btn-xs mark-paid-btn" data-pid="${UI.esc(p.id)}">Mark Paid</button>` : ''}
                          <button type="button" class="btn btn-outline btn-xs receipt-btn" data-pid="${UI.esc(p.id)}">Receipt</button>
                        </div>
                      </td>
                    </tr>`;
                })
                .join('')}
            </tbody>
          </table>
        </div>`;
    }

    paint();
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['fees'] = { render };
})(window);
