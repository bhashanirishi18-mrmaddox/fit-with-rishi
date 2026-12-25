// Private Member Personal Dashboard — Mobile-First Portal for Logged-In Members

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Your Personal Member Portal...</div>`;
    const data = await API.getDashboard();
    const m = data.member;
    const trainer = data.trainer;
    const attendance = API.asArray(data.attendance);
    const payments = API.asArray(data.payments);
    const workouts = API.asArray(data.workouts);
    const diets = API.asArray(data.diets);
    const plans = API.asArray(data.membership_plans);
    const logs = API.asArray(m.progressLogs);

    const today = new Date().toISOString().slice(0, 10);
    const todayRec = m.todayAttendance;
    const isCheckedIn = todayRec && todayRec.status === 'Checked In';
    const presentSet = new Set(attendance.map((a) => a.date));

    // Build 28-day monthly calendar
    const calCells = [];
    for (let i = 27; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toISOString().slice(0, 10);
      const ok = presentSet.has(iso);
      calCells.push(`<div class="cal-day ${ok ? 'present' : 'absent'}">${d.getDate()}<br/><small>${ok ? 'P' : 'A'}</small></div>`);
    }

    const countdownBadge = m.daysLeft < 0 ? 'badge-danger' : m.daysLeft <= 14 ? 'badge-warning' : 'badge-success';

    container.innerHTML = `
      <!-- Member Hero Summary Card -->
      <div class="card" style="margin-bottom:18px;border-color:var(--accent-border);">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:14px;">
          <div style="display:flex;gap:14px;align-items:center;">
            <div class="avatar" style="width:60px;height:60px;"><img src="${UI.esc(m.photo || './assets/images/member-default.svg')}" alt="${UI.esc(m.name)}" /></div>
            <div>
              <span class="badge ${countdownBadge}">
                ${m.daysLeft >= 0 ? `${m.daysLeft} Days Remaining` : `Expired ${Math.abs(m.daysLeft)} Days Ago`}
              </span>
              <h3 style="font-size:1.35rem;font-weight:900;margin-top:4px;">${UI.esc(m.name)} <small class="text-muted" style="font-size:0.85rem;">(${UI.esc(m.id)})</small></h3>
              <div class="text-muted" style="font-size:0.82rem;">Goal: ${UI.esc(m.fitnessGoals)} · ${UI.esc(m.phone)}</div>
            </div>
          </div>

          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              isCheckedIn
                ? `<button type="button" id="memCheckOutBtn" class="btn btn-primary btn-sm">Check Out Now (In since ${UI.esc(todayRec.checkIn)})</button>`
                : !todayRec
                ? `<button type="button" id="memCheckInBtn" class="btn btn-primary btn-sm">+ Check In Today</button>`
                : `<span class="badge badge-success">✓ Completed Today (${todayRec.durationMin} min)</span>`
            }
            <button type="button" id="memRenewModalBtn" class="btn btn-outline btn-sm">↻ Renew Membership</button>
          </div>
        </div>
      </div>

      <!-- Key Member Metrics -->
      <div class="grid-4" style="margin-bottom:18px;">
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>Membership Plan</span><span>💳</span></div>
          <div class="kpi-tile-val text-accent" style="font-size:1.2rem;">${UI.esc(m.planName)}</div>
          <div class="kpi-tile-foot">${UI.formatDate(m.startDate)} → ${UI.formatDate(m.expiryDate)}</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>Total Days Attended</span><span class="text-success">✓</span></div>
          <div class="kpi-tile-val text-success">${m.totalDaysAttended}</div>
          <div class="kpi-tile-foot">Present this month: ${m.monthPresentDays} days</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>Total Absent Days</span><span class="text-danger">—</span></div>
          <div class="kpi-tile-val text-danger">${m.monthAbsentDays}</div>
          <div class="kpi-tile-foot">Days missed this month</div>
        </div>
        <div class="kpi-tile">
          <div class="kpi-tile-top"><span>Personal Trainer</span><span>🏋️</span></div>
          <div class="kpi-tile-val" style="font-size:1.15rem;">${trainer ? UI.esc(trainer.name) : 'Self Training'}</div>
          <div class="kpi-tile-foot">${trainer ? `★ ${trainer.rating} · ${m.ptSessionsUsed}/${m.ptSessionsTotal} sessions` : 'Gym floor access'}</div>
        </div>
      </div>

      <div class="grid-2" style="margin-bottom:18px;">
        <!-- Attendance Calendar & History -->
        <div class="card">
          <div class="card-header">
            <div><h4 class="card-title">Monthly Attendance Calendar</h4><p class="card-sub">Your private check-in &amp; check-out log (Present vs Absent)</p></div>
          </div>
          <div class="calendar-grid" style="margin-bottom:14px;">${calCells.join('')}</div>
          <div style="display:flex;flex-direction:column;gap:6px;">
            ${attendance
              .slice(0, 5)
              .map(
                (a) => `
                <div style="display:flex;justify-content:space-between;font-size:0.8rem;padding:7px 10px;background:var(--surface-2);border-radius:8px;">
                  <span>${UI.formatDate(a.date)}</span>
                  <span>In ${UI.esc(a.checkIn)} → ${a.checkOut ? `Out ${UI.esc(a.checkOut)} (${a.durationMin}m)` : 'Inside Gym'}</span>
                </div>`
              )
              .join('')}
          </div>
        </div>

        <!-- Assigned Trainer + Profile & Progress -->
        <div class="card">
          <div class="card-header">
            <div><h4 class="card-title">Assigned Personal Trainer &amp; Progress</h4></div>
            ${trainer ? `<button type="button" id="openTrainerChatBtn" class="btn btn-primary btn-xs">💬 Chat With Coach</button>` : ''}
          </div>
          ${
            trainer
              ? `<div style="display:flex;gap:12px;align-items:center;padding:12px;background:var(--surface-2);border-radius:12px;margin-bottom:14px;">
                   <div class="avatar" style="width:50px;height:50px;"><img src="${UI.esc(trainer.photo)}" alt="${UI.esc(trainer.name)}" /></div>
                   <div>
                     <strong>${UI.esc(trainer.name)}</strong> <span class="badge badge-warning">★ ${trainer.rating}</span>
                     <div class="text-muted" style="font-size:0.76rem;">${API.asArray(trainer.certifications).join(' · ')}</div>
                     <div class="text-muted" style="font-size:0.76rem;">${UI.esc(trainer.phone)} · ${UI.esc(trainer.availability)}</div>
                   </div>
                 </div>`
              : `<p class="text-muted" style="margin-bottom:14px;">You currently have Gym Floor Access. Upgrade with a Certified Personal Trainer anytime!</p>`
          }

          <h5 style="font-size:0.84rem;font-weight:800;margin-bottom:8px;">Progress Tracking</h5>
          <div style="display:flex;flex-direction:column;gap:6px;margin-bottom:12px;">
            ${
              logs.length
                ? logs
                    .slice()
                    .reverse()
                    .slice(0, 4)
                    .map(
                      (l) => `<div style="display:flex;justify-content:space-between;font-size:0.8rem;padding:7px 10px;background:var(--surface-2);border-radius:8px;"><span>${UI.formatDate(l.date)} · <strong>${l.weightKg} kg</strong>${l.bodyFatPct ? ` (${l.bodyFatPct}% BF)` : ''}</span><span class="text-muted">${UI.esc(l.note)}</span></div>`
                    )
                    .join('')
                : `<span class="text-muted" style="font-size:0.8rem;">No progress entries logged yet.</span>`
            }
          </div>
          <form id="memberProgressForm" style="display:flex;gap:8px;flex-wrap:wrap;">
            <input type="number" step="0.1" id="mpWeight" class="input-pill" placeholder="Weight (kg)" required style="width:120px;" />
            <input type="number" step="0.1" id="mpBf" class="input-pill" placeholder="Body Fat %" style="width:120px;" />
            <input type="text" id="mpNote" class="input-pill" placeholder="Milestone note..." style="flex:1;min-width:140px;" />
            <button type="submit" class="btn btn-outline btn-sm">+ Log Progress</button>
          </form>
        </div>
      </div>

      <!-- Daily Workout Plan & Diet Plan -->
      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <div class="card-header">
            <div><h4 class="card-title">My Workout Schedule</h4><p class="card-sub">Assigned by your coach</p></div>
            <button type="button" class="btn btn-ghost btn-xs" id="goWorkoutsBtn">Open Full View →</button>
          </div>
          ${
            workouts.length
              ? workouts
                  .map(
                    (w) => `
                    <div style="margin-bottom:12px;">
                      <strong class="text-accent">${UI.esc(w.title)}</strong>
                      <div class="text-muted" style="font-size:0.76rem;margin-bottom:8px;">${UI.esc(w.schedule)}</div>
                      ${API.asArray(w.exercises)
                        .map(
                          (ex) => `<div style="padding:8px;background:var(--surface-2);border-radius:8px;margin-bottom:6px;font-size:0.8rem;"><strong>${UI.esc(ex.name)}</strong> — ${UI.esc(ex.sets)} sets × ${UI.esc(ex.reps)} (Rest ${UI.esc(ex.rest)})</div>`
                        )
                        .join('')}
                    </div>`
                  )
                  .join('')
              : `<p class="text-muted">No workout plan assigned yet.</p>`
          }
        </div>

        <div class="card">
          <div class="card-header">
            <div><h4 class="card-title">My Diet &amp; Nutrition Plan</h4><p class="card-sub">Personalized daily meals</p></div>
            <button type="button" class="btn btn-ghost btn-xs" id="goDietsBtn">Open Full View →</button>
          </div>
          ${
            diets.length
              ? diets
                  .map(
                    (d) => `
                    <div style="margin-bottom:12px;">
                      <strong class="text-accent">${UI.esc(d.title)}</strong> · <span class="badge badge-neutral">${UI.esc(d.calories)}</span>
                      <div style="margin-top:8px;display:flex;flex-direction:column;gap:6px;">
                        ${API.asArray(d.meals)
                          .map(
                            (ml) => `<div style="padding:8px;background:var(--surface-2);border-radius:8px;font-size:0.8rem;"><strong>${UI.esc(ml.type)} (${UI.esc(ml.timing)}):</strong> ${UI.esc(ml.items)}</div>`
                          )
                          .join('')}
                      </div>
                    </div>`
                  )
                  .join('')
              : `<p class="text-muted">No diet plan assigned yet.</p>`
          }
        </div>
      </div>

      <!-- Membership Payment History & Receipts -->
      <div class="card">
        <div class="card-header"><div><h4 class="card-title">My Payment History &amp; Receipts</h4><p class="card-sub">Private membership &amp; PT billing records</p></div></div>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Receipt</th><th>Category</th><th>Description</th><th>Date</th><th>Amount</th><th>Status</th><th>Receipt</th></tr></thead>
            <tbody>
              ${payments
                .map(
                  (p) => `
                  <tr>
                    <td><strong>${UI.esc(p.receiptNo)}</strong></td>
                    <td><span class="badge ${p.category === 'pt' ? 'badge-info' : 'badge-accent'}">${p.category === 'pt' ? 'PT Fee' : 'Membership'}</span></td>
                    <td>${UI.esc(p.description)}</td>
                    <td>${UI.formatDate(p.date)}</td>
                    <td><strong>${UI.inr(p.amount)}</strong></td>
                    <td><span class="badge ${p.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${UI.esc(p.status)}</span></td>
                    <td><button type="button" class="btn btn-outline btn-xs mp-rec-btn" data-pid="${UI.esc(p.id)}">Download</button></td>
                  </tr>`
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    const ciBtn = document.getElementById('memCheckInBtn');
    if (ciBtn) ciBtn.addEventListener('click', async () => { await API.checkIn(m.id); UI.toast('Checked in for today!', 'success'); render(container, ctx); });

    const coBtn = document.getElementById('memCheckOutBtn');
    if (coBtn) coBtn.addEventListener('click', async () => { const r = await API.checkOut(m.id); UI.toast(`Checked out (${r.record.durationMin} mins)`, 'success'); render(container, ctx); });

    const chatBtn = document.getElementById('openTrainerChatBtn');
    if (chatBtn) chatBtn.addEventListener('click', () => ctx.navigate('chat'));
    document.getElementById('goWorkoutsBtn').addEventListener('click', () => ctx.navigate('workouts'));
    document.getElementById('goDietsBtn').addEventListener('click', () => ctx.navigate('diets'));

    document.getElementById('memRenewModalBtn').addEventListener('click', () => {
      UI.openModal({
        kicker: 'MEMBERSHIP RENEWAL',
        title: 'Choose Renewal Plan',
        html: `
          <div class="grid-2">
            ${plans
              .map(
                (p) => `
                <div class="card" style="padding:14px;">
                  <strong>${UI.esc(p.name)}</strong>
                  <div style="font-size:1.3rem;font-weight:900;color:var(--accent);margin:4px 0;">${UI.inr(p.price)}</div>
                  <button type="button" class="btn btn-primary btn-sm full-width mp-confirm-renew" data-months="${p.months}" data-name="${UI.esc(p.name)}" data-price="${p.price}">Renew Now</button>
                </div>`
              )
              .join('')}
          </div>
        `
      });
      document.querySelectorAll('.mp-confirm-renew').forEach((rb) => {
        rb.addEventListener('click', async () => {
          await API.renewMember(m.id, { months: Number(rb.dataset.months), planName: rb.dataset.name, amount: Number(rb.dataset.price), method: 'UPI' });
          UI.closeModal();
          UI.toast(`Membership renewed (${rb.dataset.name})!`, 'success');
          render(container, ctx);
        });
      });
    });

    document.getElementById('memberProgressForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await API.addProgress(m.id, {
        weightKg: Number(document.getElementById('mpWeight').value),
        bodyFatPct: document.getElementById('mpBf').value ? Number(document.getElementById('mpBf').value) : null,
        note: document.getElementById('mpNote').value.trim() || 'Progress check-in'
      });
      UI.toast('Progress updated!', 'success');
      render(container, ctx);
    });

    container.querySelectorAll('.mp-rec-btn').forEach((b) => {
      b.addEventListener('click', () => {
        const p = payments.find((x) => x.id === b.dataset.pid);
        UI.downloadReceipt(p, m.name, data.gym_settings);
      });
    });
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['member-portal'] = { render };
})(window);
