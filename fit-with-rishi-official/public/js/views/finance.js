// Financial Management Module — Revenues, Collections, Reports & Downloadable Receipts

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let catFilter = 'all';
  let statusFilter = 'all';
  let search = '';
  let page = 1;
  const pageSize = 8;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Financial Reports...</div>`;
    const [payRes, memRes] = await Promise.all([API.getPayments(), API.getMembers()]);
    const payments = API.asArray(payRes.payments);
    const members = API.asArray(memRes.members);
    const today = new Date().toISOString().slice(0, 10);

    const paid = payments.filter((p) => p.status === 'Paid');
    const pending = payments.filter((p) => p.status === 'Pending');

    const totalRev = paid.reduce((s, p) => s + Number(p.amount), 0);
    const memRev = paid.filter((p) => p.category === 'membership').reduce((s, p) => s + Number(p.amount), 0);
    const ptRev = paid.filter((p) => p.category === 'pt').reduce((s, p) => s + Number(p.amount), 0);
    const pendingAmt = pending.reduce((s, p) => s + Number(p.amount), 0);
    const todayCollections = paid.filter((p) => p.date === today).reduce((s, p) => s + Number(p.amount), 0);

    function paint() {
      const q = search.trim().toLowerCase();
      const filtered = payments.filter((p) => {
        if (catFilter !== 'all' && p.category !== catFilter) return false;
        if (statusFilter !== 'all' && p.status.toLowerCase() !== statusFilter) return false;
        if (q) {
          const m = members.find((x) => x.id === p.memberId);
          const hay = `${p.receiptNo} ${p.memberId} ${p.description} ${m ? m.name : ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const paged = filtered.slice((page - 1) * pageSize, page * pageSize);

      container.innerHTML = `
        <div class="grid-4" style="margin-bottom:18px;">
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Total Revenue</span><span class="text-accent">₹</span></div>
            <div class="kpi-tile-val text-accent">${UI.inr(totalRev)}</div>
            <div class="kpi-tile-foot">Today's Collections: ${UI.inr(todayCollections)}</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Membership Fee Revenue</span><span>🏋️</span></div>
            <div class="kpi-tile-val text-success">${UI.inr(memRev)}</div>
            <div class="kpi-tile-foot">${paid.filter((p) => p.category === 'membership').length} paid invoices</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Personal Training Revenue</span><span>📋</span></div>
            <div class="kpi-tile-val text-info">${UI.inr(ptRev)}</div>
            <div class="kpi-tile-foot">${paid.filter((p) => p.category === 'pt').length} PT invoices</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Pending Payments</span><span class="text-warning">⏳</span></div>
            <div class="kpi-tile-val text-warning">${UI.inr(pendingAmt)}</div>
            <div class="kpi-tile-foot">${pending.length} pending settlements</div>
          </div>
        </div>

        <div class="card" style="margin-bottom:18px;">
          <div class="card-header">
            <div><h4 class="card-title">Monthly Revenue Breakdown</h4><p class="card-sub">Membership vs Personal Training vs Pending Collections (in ₹k)</p></div>
            <button type="button" id="exportFinanceCsvBtn" class="btn btn-outline btn-sm">↓ Export Monthly Finance Report (CSV)</button>
          </div>
          ${UI.renderBarChartSvg([
            { label: 'Membership', count: Math.round(memRev / 1000) },
            { label: 'PT Fees', count: Math.round(ptRev / 1000) },
            { label: 'Pending', count: Math.round(pendingAmt / 1000) },
            { label: 'Total Paid', count: Math.round(totalRev / 1000) }
          ])}
        </div>

        <div class="toolbar">
          <div class="toolbar-left">
            <input type="search" id="finSearch" class="input-pill" value="${UI.esc(search)}" placeholder="Search receipt, member, description..." />
            <select id="finCat" class="input-pill">
              <option value="all" ${catFilter === 'all' ? 'selected' : ''}>All Categories</option>
              <option value="membership" ${catFilter === 'membership' ? 'selected' : ''}>Membership Fees</option>
              <option value="pt" ${catFilter === 'pt' ? 'selected' : ''}>Personal Training Fees</option>
            </select>
            <select id="finStatus" class="input-pill">
              <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Status</option>
              <option value="paid" ${statusFilter === 'paid' ? 'selected' : ''}>Paid</option>
              <option value="pending" ${statusFilter === 'pending' ? 'selected' : ''}>Pending</option>
            </select>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h4 class="card-title">Payment History &amp; Downloadable Receipts</h4></div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Receipt No</th><th>Member</th><th>Category</th><th>Description</th><th>Date</th><th>Method</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${paged
                  .map((p) => {
                    const m = members.find((x) => x.id === p.memberId);
                    return `
                      <tr>
                        <td><strong>${UI.esc(p.receiptNo)}</strong></td>
                        <td>${UI.esc(m ? m.name : p.memberId)}</td>
                        <td><span class="badge ${p.category === 'pt' ? 'badge-info' : 'badge-accent'}">${p.category === 'pt' ? 'PT Fee' : 'Membership'}</span></td>
                        <td>${UI.esc(p.description)}</td>
                        <td>${UI.formatDate(p.date)}</td>
                        <td>${UI.esc(p.method)}</td>
                        <td><strong>${UI.inr(p.amount)}</strong></td>
                        <td><span class="badge ${p.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${UI.esc(p.status)}</span></td>
                        <td>
                          <div style="display:flex;gap:6px;">
                            ${p.status === 'Pending' ? `<button type="button" class="btn btn-primary btn-xs fin-pay-btn" data-pid="${UI.esc(p.id)}">Collect</button>` : ''}
                            <button type="button" class="btn btn-outline btn-xs fin-rec-btn" data-pid="${UI.esc(p.id)}">Download Receipt</button>
                          </div>
                        </td>
                      </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
          <div id="finPaginationMount"></div>
        </div>
      `;

      document.getElementById('finPaginationMount').appendChild(
        UI.renderPagination({ total: filtered.length, page, pageSize, onPageChange: (p) => { page = p; paint(); } })
      );

      document.getElementById('finSearch').addEventListener('input', (e) => { search = e.target.value; page = 1; paint(); });
      document.getElementById('finCat').addEventListener('change', (e) => { catFilter = e.target.value; page = 1; paint(); });
      document.getElementById('finStatus').addEventListener('change', (e) => { statusFilter = e.target.value; page = 1; paint(); });

      container.querySelectorAll('.fin-pay-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.markPaymentPaid(btn.dataset.pid, 'UPI');
          UI.toast('Payment collected & marked Paid!', 'success');
          render(container, ctx);
        });
      });

      container.querySelectorAll('.fin-rec-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = payments.find((x) => x.id === btn.dataset.pid);
          const m = members.find((x) => x.id === p.memberId);
          UI.downloadReceipt(p, m ? m.name : p.memberId, ctx.gymSettings);
        });
      });

      document.getElementById('exportFinanceCsvBtn').addEventListener('click', () => {
        const csv = ['ReceiptNo,MemberID,Category,Description,Date,Method,Amount,Status']
          .concat(payments.map((p) => `"${p.receiptNo}","${p.memberId}","${p.category}","${p.description}","${p.date}","${p.method}",${p.amount},"${p.status}"`))
          .join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `financial-report-${today}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        UI.toast('Downloaded Monthly Financial Report (CSV)', 'success');
      });
    }

    paint();
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['finance'] = { render };
})(window);
