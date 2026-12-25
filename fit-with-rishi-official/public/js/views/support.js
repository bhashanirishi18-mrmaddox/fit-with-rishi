// Help & Support Module — Editable Owner Contact Info, Maps, WhatsApp, FAQs & Support Tickets

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Help &amp; Support...</div>`;
    const res = await API.getSupport();
    const s = res.gym_settings || {};
    const tickets = API.asArray(res.tickets);
    const isOwner = ctx.user.role === 'owner';

    container.innerHTML = `
      <div class="grid-2" style="margin-bottom:18px;">
        <div class="card">
          <div class="card-header">
            <div>
              <span class="badge badge-accent">CLUB CONCIERGE</span>
              <h4 class="card-title" style="margin-top:6px;">Gym Contact, Location &amp; Timings</h4>
            </div>
            ${isOwner ? `<button type="button" id="editContactInfoBtn" class="btn btn-outline btn-xs">Edit Contact Details</button>` : ''}
          </div>

          <div style="display:flex;flex-direction:column;gap:10px;font-size:0.86rem;">
            <div><strong>Gym Owner:</strong> ${UI.esc(s.ownerName)}</div>
            <div><strong>Contact Number:</strong> ${UI.esc(s.ownerPhone)}</div>
            <div><strong>Email:</strong> ${UI.esc(s.email)}</div>
            <div><strong>Address:</strong> ${UI.esc(s.address)}</div>
            <div><strong>Timings:</strong> ${UI.esc(s.timings)}</div>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:16px;">
            <a href="https://wa.me/${UI.esc(s.whatsappNumber)}?text=${encodeURIComponent('Hi Fit With Rishi, I have a question about gym membership.')}" target="_blank" rel="noopener" class="btn btn-primary btn-sm">
              💬 Chat on WhatsApp
            </a>
            <a href="${UI.esc(s.mapsUrl)}" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
              📍 Open Google Maps Location
            </a>
          </div>
        </div>

        <div class="card">
          <div class="card-header"><div><h4 class="card-title">Submit a Support Request</h4><p class="card-sub">Direct help desk ticket to Gym Owner</p></div></div>
          <form id="supportTicketForm" class="form-grid" style="grid-template-columns:1fr;">
            <div class="field"><label>Subject *</label><input type="text" id="supSubject" required placeholder="e.g. Membership freeze request or Locker issue" /></div>
            <div class="field"><label>Message *</label><textarea id="supMsg" rows="3" required placeholder="Describe how we can help..."></textarea></div>
            <button type="submit" class="btn btn-primary">Send Support Request</button>
          </form>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-header"><h4 class="card-title">Frequently Asked Questions</h4></div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${API.asArray(s.faqs)
              .map(
                (f) => `
                <div style="padding:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;">
                  <strong style="font-size:0.88rem;">${UI.esc(f.q)}</strong>
                  <p class="text-muted" style="font-size:0.8rem;margin-top:4px;">${UI.esc(f.a)}</p>
                </div>`
              )
              .join('')}
          </div>
        </div>

        <div class="card">
          <div class="card-header"><h4 class="card-title">Support Tickets (${tickets.length})</h4></div>
          <div style="display:flex;flex-direction:column;gap:10px;">
            ${
              tickets.length
                ? tickets
                    .map(
                      (t) => `
                      <div style="padding:12px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;">
                        <div style="display:flex;justify-content:space-between;align-items:center;">
                          <strong>${UI.esc(t.subject)}</strong>
                          <span class="badge ${t.status === 'Resolved' ? 'badge-success' : 'badge-warning'}">${UI.esc(t.status)}</span>
                        </div>
                        <div class="text-muted" style="font-size:0.76rem;margin:4px 0;">From ${UI.esc(t.userName)} · ${UI.formatDate(t.createdAt)}</div>
                        <div style="font-size:0.82rem;">${UI.esc(t.message)}</div>
                        ${t.reply ? `<div class="text-success" style="font-size:0.8rem;margin-top:6px;"><strong>Owner Reply:</strong> ${UI.esc(t.reply)}</div>` : ''}
                        ${isOwner && t.status !== 'Resolved' ? `<button type="button" class="btn btn-outline btn-xs sup-reply-btn" data-sid="${UI.esc(t.id)}" style="margin-top:8px;">Reply &amp; Resolve</button>` : ''}
                      </div>`
                    )
                    .join('')
                : `<p class="text-muted">No support requests submitted yet.</p>`
            }
          </div>
        </div>
      </div>
    `;

    document.getElementById('supportTicketForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      await API.createTicket({
        subject: document.getElementById('supSubject').value.trim(),
        message: document.getElementById('supMsg').value.trim()
      });
      UI.toast('Support ticket submitted!', 'success');
      render(container, ctx);
    });

    const editContactBtn = document.getElementById('editContactInfoBtn');
    if (editContactBtn) {
      editContactBtn.addEventListener('click', () => {
        UI.openModal({
          kicker: 'OWNER SETTINGS',
          title: 'Edit Gym Contact Details',
          html: `
            <form id="editGymSettingsForm" class="form-grid">
              <div class="field"><label>Gym Owner Name</label><input type="text" id="gsOwner" value="${UI.esc(s.ownerName)}" required /></div>
              <div class="field"><label>Contact Number</label><input type="text" id="gsPhone" value="${UI.esc(s.ownerPhone)}" required /></div>
              <div class="field"><label>WhatsApp Digits (with country code)</label><input type="text" id="gsWa" value="${UI.esc(s.whatsappNumber)}" required /></div>
              <div class="field"><label>Gym Email</label><input type="email" id="gsEmail" value="${UI.esc(s.email)}" required /></div>
              <div class="field span-2"><label>Gym Address</label><input type="text" id="gsAddr" value="${UI.esc(s.address)}" required /></div>
              <div class="field span-2"><label>Gym Timings</label><input type="text" id="gsTime" value="${UI.esc(s.timings)}" required /></div>
              <div class="field span-2"><label>Google Maps URL</label><input type="url" id="gsMap" value="${UI.esc(s.mapsUrl)}" required /></div>
              <div class="span-2"><button type="submit" class="btn btn-primary full-width">Save Contact Settings</button></div>
            </form>
          `
        });
        document.getElementById('editGymSettingsForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          const updated = await API.updateSettings({
            ownerName: document.getElementById('gsOwner').value.trim(),
            ownerPhone: document.getElementById('gsPhone').value.trim(),
            whatsappNumber: document.getElementById('gsWa').value.trim(),
            email: document.getElementById('gsEmail').value.trim(),
            address: document.getElementById('gsAddr').value.trim(),
            timings: document.getElementById('gsTime').value.trim(),
            mapsUrl: document.getElementById('gsMap').value.trim()
          });
          ctx.gymSettings = updated.gym_settings;
          UI.closeModal();
          UI.toast('Gym contact details saved!', 'success');
          render(container, ctx);
        });
      });
    }

    container.querySelectorAll('.sup-reply-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        UI.openModal({
          kicker: 'RESOLVE TICKET',
          title: 'Reply to Support Request',
          html: `
            <form id="ticketReplyForm" class="form-grid" style="grid-template-columns:1fr;">
              <div class="field"><label>Response Message</label><textarea id="trReplyText" rows="3" required placeholder="Issue resolved..."></textarea></div>
              <button type="submit" class="btn btn-primary">Send Reply &amp; Mark Resolved</button>
            </form>
          `
        });
        document.getElementById('ticketReplyForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          await API.updateTicket(btn.dataset.sid, {
            reply: document.getElementById('trReplyText').value.trim(),
            status: 'Resolved'
          });
          UI.closeModal();
          UI.toast('Ticket marked resolved!', 'success');
          render(container, ctx);
        });
      });
    });
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['support'] = { render };
})(window);
