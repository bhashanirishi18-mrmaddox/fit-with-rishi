// Owner Dashboard View — 8 Distinct Business Sections + Analytics Charts

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Owner Dashboard...</div>`;
    const data = await API.getDashboard();
    const k = data.kpis || {};
    const trend = API.asArray(data.attendanceTrend);
    const trainers = API.asArray(data.trainerPerformance);
    const expiring = API.asArray(data.expiringSoon);
    const recentPayments = API.asArray(data.recentPayments);

    container.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:18px;">
        <div>
          <span class="badge badge-accent">OWNER COMMAND CENTER</span>
          <h3 style="font-size:1.35rem;font-weight:900;margin-top:6px;">Gym Business Overview</h3>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button type="button" class="btn btn-primary btn-sm" data-nav-go="add-member">+ Add New Member</button>
          <button type="button" class="btn btn-outline btn-sm" data-nav-go="attendance">Check-In / Check-Out</button>
          <button type="button" class="btn btn-outline btn-sm" data-nav-go="finance">Financial Reports</button>
        </div>
      </div>

      <!-- 8 Separate KPI Sections -->
      <div class="grid-4" style="margin-bottom:18px;">
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>1. Total Gym Members</span><span>👥</span></div>
          <div class="kpi-tile-val">${k.totalMembers || 0}</div>
          <div class="kpi-tile-foot">All registered club profiles</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>2. Active Members</span><span class="text-success">●</span></div>
          <div class="kpi-tile-val text-success">${k.activeMembers || 0}</div>
          <div class="kpi-tile-foot">Valid gym memberships</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>3. Expired Memberships</span><span class="text-danger">⚠</span></div>
          <div class="kpi-tile-val text-danger">${k.expiredMembers || 0}</div>
          <div class="kpi-tile-foot">Need immediate renewal call</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>4. New Registrations</span><span class="text-accent">★</span></div>
          <div class="kpi-tile-val text-accent">${k.newRegistrations || 0}</div>
          <div class="kpi-tile-foot">Joined in last 30 days</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>5. Today's Attendance</span><span>⚡</span></div>
          <div class="kpi-tile-val">${k.todayAttendance || 0}</div>
          <div class="kpi-tile-foot">Check-ins recorded today</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>6. Monthly Revenue</span><span class="text-success">₹</span></div>
          <div class="kpi-tile-val text-accent">${UI.inr(k.monthlyRevenue)}</div>
          <div class="kpi-tile-foot">Membership: ${UI.inr(k.membershipRevenue)} · PT: ${UI.inr(k.ptRevenue)}</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>7. Pending Payments</span><span class="text-warning">⏳</span></div>
          <div class="kpi-tile-val text-warning">${UI.inr(k.pendingPaymentsAmount)}</div>
          <div class="kpi-tile-foot">${k.pendingPaymentsCount || 0} unpaid invoices</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>8. Trainer Performance</span><span>🏆</span></div>
          <div class="kpi-tile-val">${trainers.length} Coaches</div>
          <div class="kpi-tile-foot">Avg rating ${(trainers.reduce((s, t) => s + Number(t.rating || 0), 0) / Math.max(1, trainers.length)).toFixed(1)} ★</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <div class="card-header">
            <div>
              <h4 class="card-title">7-Day Attendance Analytics</h4>
              <p class="card-sub">Daily member visits across the past week</p>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" data-nav-go="attendance">Full Attendance →</button>
          </div>
          ${UI.renderBarChartSvg(trend)}
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h4 class="card-title">Revenue Split (Membership vs PT)</h4>
              <p class="card-sub">Completely separated gym &amp; personal training streams</p>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" data-nav-go="finance">Finance →</button>
          </div>
          ${UI.renderBarChartSvg([
            { label: 'Gym Fees', value: Math.round((k.membershipRevenue || 0) / 1000) },
            { label: 'PT Fees', value: Math.round((k.ptRevenue || 0) / 1000) },
            { label: 'Pending', value: Math.round((k.pendingPaymentsAmount || 0) / 1000) }
          ])}
          <div class="card-sub" style="margin-top:6px;">Values shown in ₹ thousands (k)</div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header">
            <div>
              <h4 class="card-title">Trainer Performance Leaderboard</h4>
              <p class="card-sub">Active clients, client ratings &amp; PT rates</p>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" data-nav-go="trainers">Manage Trainers →</button>
          </div>
          <div class="table-wrap">
            <table class="data-table" style="min-width:460px;">
              <thead>
                <tr><th>Trainer</th><th>Rating</th><th>Clients</th><th>PT / Month</th></tr>
              </thead>
              <tbody>
                ${trainers
                  .map(
                    (t) => `
                    <tr>
                      <td><strong>${UI.esc(t.name)}</strong></td>
                      <td><span class="badge badge-warning">★ ${Number(t.rating).toFixed(1)} (${t.reviewCount})</span></td>
                      <td><strong>${t.clientsCount}</strong> clients</td>
                      <td class="text-accent"><strong>${UI.inr(t.monthlyPtFee)}</strong></td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h4 class="card-title">Expiry Reminders &amp; Recent Collections</h4>
              <p class="card-sub">${expiring.length} membership(s) needing attention</p>
            </div>
            <button type="button" class="btn btn-ghost btn-xs" data-nav-go="fees">Renewals &amp; Fees →</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px;">
            ${
              expiring.length
                ? expiring
                    .map(
                      (m) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:10px;border-radius:10px;background:var(--surface-2);border:1px solid var(--border);">
                      <div>
                        <strong>${UI.esc(m.name)}</strong> <small class="text-muted">(${UI.esc(m.id)})</small>
                        <div class="text-muted" style="font-size:0.75rem;">${UI.esc(m.planName)} · Ends ${UI.formatDate(m.expiryDate)}</div>
                      </div>
                      <span class="badge ${m.membershipStatus === 'Expired' ? 'badge-danger' : 'badge-warning'}">${UI.esc(m.membershipStatus)}</span>
                    </div>`
                    )
                    .join('')
                : `<div class="text-success" style="font-size:0.86rem;">✓ Zero expired or expiring memberships right now.</div>`
            }
          </div>
          <div style="margin-top:14px;border-top:1px solid var(--border);padding-top:12px;">
            <strong style="font-size:0.8rem;color:var(--text-muted);">Latest Transactions</strong>
            <div style="display:flex;flex-direction:column;gap:6px;margin-top:8px;">
              ${recentPayments
                .slice(0, 3)
                .map(
                  (p) => `
                  <div style="display:flex;justify-content:space-between;font-size:0.8rem;">
                    <span>${UI.esc(p.receiptNo)} · ${UI.esc(p.description)}</span>
                    <strong class="${p.status === 'Paid' ? 'text-success' : 'text-warning'}">${UI.inr(p.amount)} (${UI.esc(p.status)})</strong>
                  </div>`
                )
                .join('')}
            </div>
          </div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-nav-go]').forEach((btn) => {
      btn.addEventListener('click', () => ctx.navigate(btn.dataset.navGo));
    });
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['owner-dashboard'] = { render };
})(window);
