// Fit With Rishi SaaS - Reusable UI Components, Formatters, Pagination & Printable Receipts

(function (global) {
  'use strict';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function inr(n) {
    return '₹' + Number(n || 0).toLocaleString('en-IN');
  }

  function formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso.slice(0, 10) + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function initials(name) {
    return String(name || 'U')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join('');
  }

  function toast(message, kind) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = `toast ${kind || ''}`;
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function openModal({ kicker, title, html, wide }) {
    const modal = document.getElementById('appModal');
    const panel = document.getElementById('appModalPanel');
    document.getElementById('appModalKicker').textContent = kicker || 'FIT WITH RISHI';
    document.getElementById('appModalTitle').textContent = title || 'Details';
    document.getElementById('appModalBody').innerHTML = html;
    panel.classList.toggle('modal-xl', Boolean(wide));
    modal.hidden = false;
  }

  function closeModal() {
    const modal = document.getElementById('appModal');
    if (modal) modal.hidden = true;
  }

  function renderPagination({ total, page, pageSize, onPageChange }) {
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const startIdx = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
    const endIdx = Math.min(total, safePage * pageSize);

    const wrap = document.createElement('div');
    wrap.className = 'pagination-bar';
    wrap.innerHTML = `
      <span>Showing <strong>${startIdx}–${endIdx}</strong> of <strong>${total}</strong></span>
      <div class="pagination-controls">
        <button type="button" class="btn btn-outline btn-xs" data-pg="prev" ${safePage <= 1 ? 'disabled' : ''}>← Prev</button>
        <span class="badge badge-neutral">Page ${safePage} / ${totalPages}</span>
        <button type="button" class="btn btn-outline btn-xs" data-pg="next" ${safePage >= totalPages ? 'disabled' : ''}>Next →</button>
      </div>
    `;
    wrap.querySelector('[data-pg="prev"]').addEventListener('click', () => onPageChange(safePage - 1));
    wrap.querySelector('[data-pg="next"]').addEventListener('click', () => onPageChange(safePage + 1));
    return wrap;
  }

  function renderBarChartSvg(items, height) {
    const h = height || 155;
    const safe = items && items.length ? items : [{ label: '—', count: 0 }];
    const max = Math.max(1, ...safe.map((i) => Number(i.count || i.value || 0)));
    const colW = Math.floor(420 / safe.length);
    const barW = Math.min(34, Math.max(14, colW - 14));

    const bars = safe
      .map((item, idx) => {
        const val = Number(item.count !== undefined ? item.count : item.value || 0);
        const bh = Math.max(6, Math.round((val / max) * (h - 48)));
        const x = idx * colW + Math.round((colW - barW) / 2);
        const y = h - 24 - bh;
        const fill = idx === safe.length - 1 ? '#ff5500' : '#ffffff';
        const op = idx === safe.length - 1 ? '1' : '0.32';
        return `
          <g>
            <rect x="${x}" y="${y}" width="${barW}" height="${bh}" rx="6" fill="${fill}" fill-opacity="${op}" />
            <text x="${x + barW / 2}" y="${y - 6}" text-anchor="middle" fill="#a1a1aa" font-size="11" font-weight="700">${val}</text>
            <text x="${x + barW / 2}" y="${h - 6}" text-anchor="middle" fill="#a1a1aa" font-size="11" font-weight="700">${esc(item.label)}</text>
          </g>
        `;
      })
      .join('');

    return `<svg class="svg-chart" viewBox="0 0 420 ${h}" role="img" aria-label="Analytics bar chart">${bars}</svg>`;
  }

  function downloadReceipt(payment, memberName, gymSettings) {
    const gymName = (gymSettings && gymSettings.gymName) || 'FIT WITH RISHI';
    const address = (gymSettings && gymSettings.address) || 'Bandra West, Mumbai';
    const phone = (gymSettings && gymSettings.ownerPhone) || '+91 98204 55110';
    const receiptHtml = `<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>Receipt ${esc(payment.receiptNo)}</title>
<style>
  body { font-family: system-ui, sans-serif; padding: 36px; color: #09090b; max-width: 640px; margin: auto; }
  .box { border: 2px solid #09090b; border-radius: 14px; padding: 28px; }
  .top { display: flex; justify-content: space-between; border-bottom: 2px solid #ff5500; padding-bottom: 16px; margin-bottom: 18px; }
  h1 { margin: 0; font-size: 22px; }
  .row { display: flex; justify-content: space-between; padding: 9px 0; border-bottom: 1px solid #e4e4e7; font-size: 14px; }
  .total { font-size: 20px; font-weight: 800; color: #ff5500; margin-top: 16px; display: flex; justify-content: space-between; }
</style></head>
<body>
  <div class="box">
    <div class="top">
      <div><h1>${esc(gymName)}</h1><div style="font-size:12px;color:#52525b;">${esc(address)} · ${esc(phone)}</div></div>
      <div style="text-align:right;"><strong>PAYMENT RECEIPT</strong><br/><span style="font-size:13px;">${esc(payment.receiptNo)}</span></div>
    </div>
    <div class="row"><span>Member</span><strong>${esc(memberName)} (${esc(payment.memberId)})</strong></div>
    <div class="row"><span>Date</span><strong>${formatDate(payment.date)}</strong></div>
    <div class="row"><span>Fee Category</span><strong>${payment.category === 'pt' ? 'Personal Training Fee' : 'Gym Membership Fee'}</strong></div>
    <div class="row"><span>Description</span><strong>${esc(payment.description)}</strong></div>
    <div class="row"><span>Method / Status</span><strong>${esc(payment.method)} · ${esc(payment.status)}</strong></div>
    <div class="total"><span>Amount</span><strong>${inr(payment.amount)}</strong></div>
  </div>
  <script>window.print && setTimeout(() => window.print(), 250);</script>
</body></html>`;

    const blob = new Blob([receiptHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payment.receiptNo || 'receipt'}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast(`Downloaded receipt ${payment.receiptNo}`, 'success');
  }

  global.FWR_UI = {
    asArray: (v) => (Array.isArray(v) ? v : (v === null || v === undefined ? [] : [v])),
    esc,
    inr,
    formatDate,
    initials,
    toast,
    openModal,
    closeModal,
    renderPagination,
    renderBarChartSvg,
    downloadReceipt
  };
})(window);
