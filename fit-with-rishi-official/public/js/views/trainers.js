// Personal Trainers Management — Full Profiles, 3 Badges, 4-Option PT Fees & Owner CRUD

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let activePtKey = '1m';
  let categoryFilter = 'all';

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Certified Trainers...</div>`;
    const res = await API.getTrainers();
    const trainers = API.asArray(res.trainers);
    const isOwner = ctx.user.role === 'owner';

    const allCats = Array.from(new Set(trainers.flatMap((t) => API.asArray(t.categories))));

    function paint() {
      const list = trainers.filter((t) => categoryFilter === 'all' || API.asArray(t.categories).includes(categoryFilter));

      container.innerHTML = `
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="pill-tabs">
              <button type="button" class="pill-tab ${activePtKey === '1m' ? 'active' : ''}" data-ptk="1m">1 Month</button>
              <button type="button" class="pill-tab ${activePtKey === '3m' ? 'active' : ''}" data-ptk="3m">3 Months</button>
              <button type="button" class="pill-tab ${activePtKey === '6m' ? 'active' : ''}" data-ptk="6m">6 Months</button>
              <button type="button" class="pill-tab ${activePtKey === '12m' ? 'active' : ''}" data-ptk="12m">1 Year</button>
            </div>
            <select id="trCatFilter" class="input-pill">
              <option value="all">All Categories</option>
              ${allCats.map((c) => `<option value="${UI.esc(c)}" ${categoryFilter === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar-right">
            ${isOwner ? `<button type="button" id="addTrainerBtn" class="btn btn-primary btn-sm">+ Add Personal Trainer</button>` : ''}
          </div>
        </div>

        <div class="grid-3">
          ${list
            .map((t) => {
              const rates = t.ptRates || {};
              const curFee = rates[activePtKey] || t.monthlyPtFee;
              const badges = API.asArray(t.badges);
              return `
                <article class="card" style="display:flex;flex-direction:column;gap:12px;">
                  <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;">
                    <div style="display:flex;gap:12px;align-items:center;">
                      <div class="avatar" style="width:54px;height:54px;"><img src="${UI.esc(t.photo)}" alt="${UI.esc(t.name)}" /></div>
                      <div>
                        <h4 style="font-size:1.05rem;font-weight:800;">${UI.esc(t.name)}</h4>
                        <div class="text-muted" style="font-size:0.76rem;">${t.experienceYears} yrs exp · ${t.clientsCount} clients</div>
                      </div>
                    </div>
                    <span class="badge badge-warning">★ ${Number(t.rating).toFixed(1)}/5 (${t.reviewCount})</span>
                  </div>

                  <!-- 3 Separate Badges -->
                  <div style="display:flex;flex-wrap:wrap;gap:6px;">
                    ${badges
                      .map((b) => {
                        const cls = b === 'Certified Trainer' ? 'badge-info' : b === 'Experienced Trainer' ? 'badge-accent' : 'badge-warning';
                        return `<span class="badge ${cls}">✓ ${UI.esc(b)}</span>`;
                      })
                      .join('')}
                  </div>

                  <p class="text-muted" style="font-size:0.81rem;">${UI.esc(t.bio)}</p>

                  <div style="font-size:0.78rem;display:flex;flex-direction:column;gap:4px;">
                    <div><strong>Certifications:</strong> ${API.asArray(t.certifications).join(', ')}</div>
                    <div><strong>Qualifications:</strong> ${UI.esc(t.qualifications)}</div>
                    <div><strong>Specializations:</strong> ${API.asArray(t.specializations).join(' · ')}</div>
                    <div><strong>Availability:</strong> ${UI.esc(t.availability)} (${UI.esc(t.workingHours)})</div>
                    <div><strong>Contact:</strong> ${UI.esc(t.phone)} · ${UI.esc(t.email)}</div>
                  </div>

                  <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;padding:12px;">
                    <div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px;">
                      <span class="text-muted" style="font-size:0.76rem;">Personal Training Fee (${activePtKey.toUpperCase()})</span>
                      <strong class="text-accent" style="font-size:1.25rem;">${UI.inr(curFee)}</strong>
                    </div>
                    <div class="grid-2" style="gap:6px;font-size:0.74rem;">
                      <div style="padding:6px;background:var(--surface);border-radius:8px;">1M: <strong>${UI.inr(rates['1m'])}</strong></div>
                      <div style="padding:6px;background:var(--surface);border-radius:8px;">3M: <strong>${UI.inr(rates['3m'])}</strong></div>
                      <div style="padding:6px;background:var(--surface);border-radius:8px;">6M: <strong>${UI.inr(rates['6m'])}</strong></div>
                      <div style="padding:6px;background:var(--surface);border-radius:8px;">1Y: <strong>${UI.inr(rates['12m'])}</strong></div>
                    </div>
                  </div>

                  <div style="display:flex;gap:8px;margin-top:auto;">
                    <button type="button" class="btn btn-outline btn-sm tr-profile-btn" data-tid="${UI.esc(t.id)}" style="flex:1;">Profile &amp; Reviews</button>
                    ${
                      isOwner
                        ? `<button type="button" class="btn btn-outline btn-sm tr-edit-btn" data-tid="${UI.esc(t.id)}">Edit</button>
                           <button type="button" class="btn btn-danger btn-sm tr-del-btn" data-tid="${UI.esc(t.id)}">Remove</button>`
                        : ''
                    }
                  </div>
                </article>
              `;
            })
            .join('')}
        </div>
      `;

      container.querySelectorAll('[data-ptk]').forEach((b) => {
        b.addEventListener('click', () => { activePtKey = b.dataset.ptk; paint(); });
      });
      document.getElementById('trCatFilter').addEventListener('change', (e) => { categoryFilter = e.target.value; paint(); });

      const addBtn = document.getElementById('addTrainerBtn');
      if (addBtn) addBtn.addEventListener('click', () => openTrainerEditor(null));

      container.querySelectorAll('.tr-edit-btn').forEach((btn) => {
        btn.addEventListener('click', () => openTrainerEditor(trainers.find((x) => x.id === btn.dataset.tid)));
      });

      container.querySelectorAll('.tr-del-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          await API.deleteTrainer(btn.dataset.tid);
          UI.toast('Trainer removed.', 'success');
          render(container, ctx);
        });
      });

      container.querySelectorAll('.tr-profile-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const t = trainers.find((x) => x.id === btn.dataset.tid);
          const reviews = API.asArray(t.reviews);
          UI.openModal({
            kicker: 'TRAINER PROFILE & REVIEWS',
            title: `${t.name} (★ ${Number(t.rating).toFixed(1)}/5 · ${t.reviewCount} reviews)`,
            wide: true,
            html: `
              <p class="text-muted" style="margin-bottom:12px;">${UI.esc(t.bio)}</p>
              <div class="grid-2" style="margin-bottom:14px;">
                <div class="card" style="padding:12px;"><strong>Certifications:</strong> ${API.asArray(t.certifications).join(', ')}<br/><strong>Qualifications:</strong> ${UI.esc(t.qualifications)}<br/><strong>Categories:</strong> ${API.asArray(t.categories).join(', ')}</div>
                <div class="card" style="padding:12px;"><strong>Availability:</strong> ${UI.esc(t.availability)}<br/><strong>Working Hours:</strong> ${UI.esc(t.workingHours)}<br/><strong>Contact:</strong> ${UI.esc(t.phone)} · ${UI.esc(t.email)}</div>
              </div>
              <h4 style="margin-bottom:8px;">Client Reviews</h4>
              <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:14px;">
                ${reviews.length ? reviews.map((r) => `<div style="padding:10px;background:var(--surface-2);border-radius:10px;"><strong>${UI.esc(r.author)}</strong> · <span class="text-warning">${'★'.repeat(r.rating)}</span><div class="text-muted" style="font-size:0.82rem;">${UI.esc(r.text)}</div></div>`).join('') : '<div class="text-muted">No reviews yet.</div>'}
              </div>
              <form id="addTrainerRevForm" class="form-grid" style="border-top:1px solid var(--border);padding-top:12px;">
                <div class="field"><label>Rating</label><select id="trRevStars"><option value="5">5 ★</option><option value="4">4 ★</option><option value="3">3 ★</option></select></div>
                <div class="field"><label>Review Comment</label><input type="text" id="trRevText" required placeholder="Share feedback..." /></div>
                <div class="span-2"><button type="submit" class="btn btn-primary btn-sm">Post Review</button></div>
              </form>
            `
          });
          document.getElementById('addTrainerRevForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            await API.reviewTrainer(t.id, {
              rating: Number(document.getElementById('trRevStars').value),
              text: document.getElementById('trRevText').value.trim()
            });
            UI.closeModal();
            UI.toast('Review submitted!', 'success');
            render(container, ctx);
          });
        });
      });
    }

    function openTrainerEditor(existing) {
      let photoUrl = existing ? existing.photo : './assets/images/trainer-rishi.svg';
      UI.openModal({
        kicker: existing ? 'EDIT TRAINER' : 'ADD NEW TRAINER',
        title: existing ? `Edit ${existing.name}` : 'Create Personal Trainer Profile',
        wide: true,
        html: `
          <form id="trainerCrudForm" class="form-grid">
            <div class="field"><label>Trainer Name *</label><input type="text" id="teName" required value="${UI.esc(existing ? existing.name : '')}" /></div>
            <div class="field"><label>Experience (Years) *</label><input type="number" id="teExp" required value="${existing ? existing.experienceYears : 4}" /></div>
            <div class="field"><label>Phone *</label><input type="text" id="tePhone" required value="${UI.esc(existing ? existing.phone : '+91 98204 55199')}" /></div>
            <div class="field"><label>Email *</label><input type="email" id="teEmail" required value="${UI.esc(existing ? existing.email : '')}" /></div>
            <div class="field"><label>Monthly PT Fee (₹) *</label><input type="number" id="teFee" required value="${existing ? existing.monthlyPtFee : 5500}" /></div>
            <div class="field"><label>Working Hours &amp; Availability</label><input type="text" id="teAvail" value="${UI.esc(existing ? existing.availability : 'Mon-Sat · 6 AM - 11 AM, 5 PM - 9 PM')}" /></div>
            <div class="field"><label>Certifications (comma separated)</label><input type="text" id="teCerts" value="${UI.esc(existing ? API.asArray(existing.certifications).join(', ') : 'ACE-CPT, CPR-AED')}" /></div>
            <div class="field"><label>Specializations (comma separated)</label><input type="text" id="teSpecs" value="${UI.esc(existing ? API.asArray(existing.specializations).join(', ') : 'Strength, Fat Loss')}" /></div>
            <div class="field"><label>Qualifications</label><input type="text" id="teQuals" value="${UI.esc(existing ? existing.qualifications : 'Certified Personal Trainer')}" /></div>
            <div class="field"><label>Categories (comma separated)</label><input type="text" id="teCats" value="${UI.esc(existing ? API.asArray(existing.categories).join(', ') : 'Strength, Conditioning')}" /></div>
            <div class="field span-2"><label>Biography</label><textarea id="teBio" rows="2">${UI.esc(existing ? existing.bio : '')}</textarea></div>
            <div class="field span-2"><label>Upload Photograph (Optional)</label><input type="file" id="tePhotoFile" accept="image/*" /></div>
            <div class="span-2"><button type="submit" class="btn btn-primary full-width">${existing ? 'Save Trainer Changes' : 'Add Trainer & Create Login'}</button></div>
          </form>
        `
      });

      document.getElementById('tePhotoFile').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const up = await API.uploadFile(f);
        photoUrl = up.url;
        UI.toast('Trainer photo uploaded!', 'success');
      });

      document.getElementById('trainerCrudForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          name: document.getElementById('teName').value.trim(),
          experienceYears: Number(document.getElementById('teExp').value),
          phone: document.getElementById('tePhone').value.trim(),
          email: document.getElementById('teEmail').value.trim(),
          monthlyPtFee: Number(document.getElementById('teFee').value),
          availability: document.getElementById('teAvail').value.trim(),
          workingHours: '8 hrs/day',
          certifications: document.getElementById('teCerts').value.split(',').map((s) => s.trim()).filter(Boolean),
          specializations: document.getElementById('teSpecs').value.split(',').map((s) => s.trim()).filter(Boolean),
          qualifications: document.getElementById('teQuals').value.trim(),
          categories: document.getElementById('teCats').value.split(',').map((s) => s.trim()).filter(Boolean),
          bio: document.getElementById('teBio').value.trim(),
          photo: photoUrl
        };
        if (existing) await API.updateTrainer(existing.id, payload);
        else await API.createTrainer(payload);
        UI.closeModal();
        UI.toast(existing ? 'Trainer updated!' : 'New trainer added!', 'success');
        render(container, ctx);
      });
    }

    paint();
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['trainers'] = { render };
})(window);
