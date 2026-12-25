// Attendance Management Module — Check-In, Check-Out, Monthly Reports, Present/Absent & History

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let searchTerm = '';
  let filterStatus = 'all';
  let page = 1;
  const pageSize = 8;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Attendance Management...</div>`;
    const [memRes, attRes] = await Promise.all([API.getMembers(), API.getAttendance()]);
    const members = API.asArray(memRes.members);
    const attendance = API.asArray(attRes.attendance);
    const today = new Date().toISOString().slice(0, 10);
    const monthPrefix = today.slice(0, 7);

    const todayLogs = attendance.filter((a) => a.date === today);
    const checkedInNow = todayLogs.filter((a) => a.status === 'Checked In').length;
    const totalPresentToday = new Set(todayLogs.map((a) => a.memberId)).size;
    const totalAbsentToday = Math.max(0, members.length - totalPresentToday);

    // 7-day analytics
    const trend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      trend.push({
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        count: attendance.filter((a) => a.date === iso).length
      });
    }

    function paint() {
      const q = searchTerm.trim().toLowerCase();
      const filteredMembers = members.filter((m) => {
        if (q && !(`${m.name} ${m.id} ${m.phone}`.toLowerCase().includes(q))) return false;
        const tRec = m.todayAttendance;
        if (filterStatus === 'in' && (!tRec || tRec.status !== 'Checked In')) return false;
        if (filterStatus === 'present' && !tRec) return false;
        if (filterStatus === 'absent' && tRec) return false;
        return true;
      });

      const historyFiltered = attendance.filter((a) => {
        if (!q) return true;
        const mem = members.find((m) => m.id === a.memberId);
        const hay = `${a.memberId} ${a.date} ${mem ? mem.name : ''}`.toLowerCase();
        return hay.includes(q);
      });
      const totalPages = Math.max(1, Math.ceil(historyFiltered.length / pageSize));
      if (page > totalPages) page = totalPages;
      const pagedHistory = historyFiltered.slice((page - 1) * pageSize, page * pageSize);

      container.innerHTML = `
        <div class="grid-4" style="margin-bottom:18px;">
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Currently Inside Gym</span><span class="text-success">●</span></div>
            <div class="kpi-tile-val text-accent">${checkedInNow}</div>
            <div class="kpi-tile-foot">Checked in &amp; not checked out</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Present Today</span><span>✓</span></div>
            <div class="kpi-tile-val text-success">${totalPresentToday}</div>
            <div class="kpi-tile-foot">Out of ${members.length} tracked members</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Absent Today</span><span>—</span></div>
            <div class="kpi-tile-val text-danger">${totalAbsentToday}</div>
            <div class="kpi-tile-foot">Haven't checked in today</div>
          </div>
          <div class="kpi-tile">
            <div class="kpi-tile-top"><span>Monthly Records</span><span>📅</span></div>
            <div class="kpi-tile-val">${attendance.filter((a) => a.date.startsWith(monthPrefix)).length}</div>
            <div class="kpi-tile-foot">Total visits this month</div>
          </div>
        </div>

        <div class="toolbar">
          <div class="toolbar-left">
            <input type="search" id="attSearchInput" class="input-pill" value="${UI.esc(searchTerm)}" placeholder="Search member by name or ID..." style="min-width:250px;" />
            <select id="attStatusFilter" class="input-pill">
              <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>All Members</option>
              <option value="in" ${filterStatus === 'in' ? 'selected' : ''}>Currently Checked In</option>
              <option value="present" ${filterStatus === 'present' ? 'selected' : ''}>Present Today</option>
              <option value="absent" ${filterStatus === 'absent' ? 'selected' : ''}>Absent Today</option>
            </select>
          </div>
          <div class="toolbar-right">
            <button type="button" id="exportAttCsvBtn" class="btn btn-outline btn-sm">↓ Export Monthly Report (CSV)</button>
          </div>
        </div>

        <div class="grid-2" style="margin-bottom:18px;">
          <div class="card">
            <div class="card-header">
              <div>
                <h4 class="card-title">Daily Check-In / Check-Out Desk</h4>
                <p class="card-sub">Present vs absent tracking &amp; individual member records</p>
              </div>
            </div>
            <div class="table-wrap">
              <table class="data-table" style="min-width:560px;">
                <thead>
                  <tr><th>Member</th><th>Month Present / Absent</th><th>Today Status</th><th>Action</th></tr>
                </thead>
                <tbody>
                  ${filteredMembers
                    .map((m) => {
                      const rec = m.todayAttendance;
                      const isIn = rec && rec.status === 'Checked In';
                      const isOut = rec && rec.status === 'Checked Out';
                      return `
                        <tr>
                          <td>
                            <strong>${UI.esc(m.name)}</strong><br/>
                            <small class="text-muted">${UI.esc(m.id)} · Total ${m.totalDaysAttended} days</small>
                          </td>
                          <td>
                            <span class="text-success"><strong>${m.monthPresentDays} Present</strong></span> ·
                            <span class="text-danger">${m.monthAbsentDays} Absent</span>
                          </td>
                          <td>
                            ${
                              isIn
                                ? `<span class="badge badge-success">In at ${UI.esc(rec.checkIn)}</span>`
                                : isOut
                                ? `<span class="badge badge-neutral">Out ${UI.esc(rec.checkOut)} (${rec.durationMin}m)</span>`
                                : `<span class="badge badge-danger">Absent Today</span>`
                            }
                          </td>
                          <td>
                            <div style="display:flex;gap:6px;">
                              ${
                                isIn
                                  ? `<button type="button" class="btn btn-primary btn-xs att-checkout-btn" data-mid="${UI.esc(m.id)}">Check Out</button>`
                                  : !isOut
                                  ? `<button type="button" class="btn btn-primary btn-xs att-checkin-btn" data-mid="${UI.esc(m.id)}">Check In</button>`
                                  : `<button type="button" class="btn btn-outline btn-xs att-checkin-btn" data-mid="${UI.esc(m.id)}">Re-Entry</button>`
                              }
                              <button type="button" class="btn btn-outline btn-xs att-record-btn" data-mid="${UI.esc(m.id)}">Record</button>
                            </div>
                          </td>
                        </tr>`;
                    })
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h4 class="card-title">Attendance Analytics (7-Day Volume)</h4>
                <p class="card-sub">Daily floor visits across all members</p>
              </div>
            </div>
            ${UI.renderBarChartSvg(trend, 175)}
            <div style="margin-top:16px;">
              <h5 style="font-size:0.86rem;font-weight:800;margin-bottom:8px;">Monthly Attendance Summary</h5>
              <div class="grid-2" style="gap:10px;">
                <div class="card" style="padding:12px;background:var(--surface-2);">
                  <div class="text-muted" style="font-size:0.74rem;">Highest Monthly Attendance</div>
                  <strong>${UI.esc((members.slice().sort((a, b) => b.monthPresentDays - a.monthPresentDays)[0] || {}).name || '—')}</strong>
                </div>
                <div class="card" style="padding:12px;background:var(--surface-2);">
                  <div class="text-muted" style="font-size:0.74rem;">Average Session Duration</div>
                  <strong>${Math.round(attendance.filter((a) => a.durationMin > 0).reduce((s, a) => s + a.durationMin, 0) / Math.max(1, attendance.filter((a) => a.durationMin > 0).length))} mins</strong>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="card-header">
            <div>
              <h4 class="card-title">Complete Attendance History Log</h4>
              <p class="card-sub">Check-in time, check-out time, and workout duration</p>
            </div>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Member</th><th>Check In</th><th>Check Out</th><th>Duration</th><th>Status</th></tr></thead>
              <tbody>
                ${pagedHistory
                  .map((a) => {
                    const mem = members.find((m) => m.id === a.memberId);
                    return `
                      <tr>
                        <td>${UI.formatDate(a.date)}</td>
                        <td><strong>${UI.esc(mem ? mem.name : a.memberId)}</strong> <small class="text-muted">(${UI.esc(a.memberId)})</small></td>
                        <td>${UI.esc(a.checkIn)}</td>
                        <td>${a.checkOut ? UI.esc(a.checkOut) : '—'}</td>
                        <td>${a.durationMin ? `${a.durationMin} min` : 'Active'}</td>
                        <td><span class="badge ${a.status === 'Checked In' ? 'badge-success' : 'badge-neutral'}">${UI.esc(a.status)}</span></td>
                      </tr>`;
                  })
                  .join('')}
              </tbody>
            </table>
          </div>
          <div id="attPaginationMount"></div>
        </div>
      `;

      document.getElementById('attPaginationMount').appendChild(
        UI.renderPagination({
          total: historyFiltered.length,
          page,
          pageSize,
          onPageChange: (p) => { page = p; paint(); }
        })
      );

      document.getElementById('attSearchInput').addEventListener('input', (e) => {
        searchTerm = e.target.value;
        page = 1;
        paint();
      });
      document.getElementById('attStatusFilter').addEventListener('change', (e) => {
        filterStatus = e.target.value;
        paint();
      });

      container.querySelectorAll('.att-checkin-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await API.checkIn(btn.dataset.mid);
            UI.toast('Member checked in successfully!', 'success');
            render(container, ctx);
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('.att-checkout-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            const res = await API.checkOut(btn.dataset.mid);
            UI.toast(`Checked out (${res.record.durationMin} mins logged)`, 'success');
            render(container, ctx);
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });

      container.querySelectorAll('.att-record-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const m = members.find((x) => x.id === btn.dataset.mid);
          if (!m) return;
          const logs = attendance.filter((a) => a.memberId === m.id);
          const presentSet = new Set(logs.map((l) => l.date));
          const daysHtml = [];
          for (let i = 27; i >= 0; i--) {
            const d = new Date();
            d.setDate(d.getDate() - i);
            const iso = d.toISOString().slice(0, 10);
            const present = presentSet.has(iso);
            daysHtml.push(`<div class="cal-day ${present ? 'present' : 'absent'}">${d.getDate()}<br/><small>${present ? 'P' : 'A'}</small></div>`);
          }
          UI.openModal({
            kicker: 'INDIVIDUAL ATTENDANCE RECORD',
            title: `${m.name} (${m.id})`,
            wide: true,
            html: `
              <div class="grid-3" style="margin-bottom:14px;">
                <div class="card" style="padding:12px;"><span class="text-muted" style="font-size:0.75rem;">Total Days Attended</span><div style="font-size:1.3rem;font-weight:900;">${m.totalDaysAttended}</div></div>
                <div class="card" style="padding:12px;"><span class="text-muted" style="font-size:0.75rem;">Present This Month</span><div style="font-size:1.3rem;font-weight:900;color:var(--success);">${m.monthPresentDays}</div></div>
                <div class="card" style="padding:12px;"><span class="text-muted" style="font-size:0.75rem;">Absent This Month</span><div style="font-size:1.3rem;font-weight:900;color:var(--danger);">${m.monthAbsentDays}</div></div>
              </div>
              <h4 style="margin-bottom:8px;">28-Day Attendance Calendar</h4>
              <div class="calendar-grid" style="margin-bottom:16px;">${daysHtml.join('')}</div>
              <h4 style="margin-bottom:8px;">Recent Visits</h4>
              <div style="display:flex;flex-direction:column;gap:6px;">
                ${logs.slice(0, 8).map((l) => `<div style="display:flex;justify-content:space-between;font-size:0.82rem;padding:6px 10px;background:var(--surface-2);border-radius:8px;"><span>${UI.formatDate(l.date)}</span><span>In: ${l.checkIn} · Out: ${l.checkOut || 'Active'} (${l.durationMin}m)</span></div>`).join('')}
              </div>
            `
          });
        });
      });

      document.getElementById('exportAttCsvBtn').addEventListener('click', () => {
        const csv = ['MemberID,Name,MonthPresent,MonthAbsent,TotalDaysAttended']
          .concat(members.map((m) => `"${m.id}","${m.name}",${m.monthPresentDays},${m.monthAbsentDays},${m.totalDaysAttended}`))
          .join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `attendance-report-${today}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        UI.toast('Exported Monthly Attendance Report (CSV)', 'success');
      });
    }

    paint();
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['attendance'] = { render };
})(window);
