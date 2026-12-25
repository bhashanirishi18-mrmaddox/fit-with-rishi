// Diet & Nutrition Management — Breakfast, Lunch, Dinner, Snacks, Timings & Sharing

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Diet &amp; Nutrition Plans...</div>`;
    const isStaff = ctx.user.role === 'owner' || ctx.user.role === 'trainer';

    const [dietRes, memRes] = await Promise.all([
      API.getDiets(),
      isStaff ? API.getMembers() : Promise.resolve({ members: [] })
    ]);
    const diets = API.asArray(dietRes.diets);
    const members = API.asArray(memRes.members);

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-left">
          <div>
            <h3 class="card-title">${isStaff ? 'Diet & Nutrition Builder' : 'My Personalized Diet Plan'}</h3>
            <p class="card-sub">${diets.length} active nutrition plan(s)</p>
          </div>
        </div>
        <div class="toolbar-right">
          ${isStaff ? `<button type="button" id="createDietBtn" class="btn btn-primary btn-sm">+ Create Diet Plan</button>` : ''}
        </div>
      </div>

      <div class="grid-2">
        ${
          diets.length
            ? diets
                .map((d) => {
                  const assignedNames = API.asArray(d.assignedMemberIds).map((id) => {
                    const m = members.find((x) => x.id === id);
                    return m ? m.name : id;
                  });
                  return `
                    <article class="card">
                      <div class="card-header">
                        <div>
                          <span class="badge badge-accent">${UI.esc(d.calories)}</span>
                          <h4 style="font-size:1.1rem;font-weight:900;margin-top:6px;">${UI.esc(d.title)}</h4>
                          ${isStaff ? `<div class="text-muted" style="font-size:0.76rem;">Shared with: <strong>${UI.esc(assignedNames.join(', ') || 'None')}</strong></div>` : ''}
                        </div>
                        ${
                          isStaff
                            ? `<div style="display:flex;gap:6px;">
                                 <button type="button" class="btn btn-outline btn-xs diet-edit-btn" data-did="${UI.esc(d.id)}">Update</button>
                                 <button type="button" class="btn btn-danger btn-xs diet-del-btn" data-did="${UI.esc(d.id)}">Delete</button>
                               </div>`
                            : ''
                        }
                      </div>

                      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
                        ${API.asArray(d.meals)
                          .map(
                            (ml) => `
                            <div style="padding:10px 12px;background:var(--surface-2);border:1px solid var(--border);border-radius:10px;">
                              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
                                <strong class="text-accent" style="font-size:0.84rem;">${UI.esc(ml.type)}</strong>
                                <span class="badge badge-neutral">${UI.esc(ml.timing)}</span>
                              </div>
                              <div style="font-size:0.84rem;">${UI.esc(ml.items)}</div>
                              ${ml.notes ? `<div class="text-muted" style="font-size:0.74rem;margin-top:3px;">${UI.esc(ml.notes)}</div>` : ''}
                            </div>`
                          )
                          .join('')}
                      </div>

                      <div style="padding:10px;border-radius:10px;background:var(--accent-soft);border:1px solid var(--accent-border);font-size:0.8rem;">
                        <strong>Nutrition Notes:</strong> ${UI.esc(d.notes || 'Stay consistent with hydration.')}
                      </div>
                    </article>`;
                })
                .join('')
            : `<div class="card span-2"><p class="text-muted">No diet plans available yet.</p></div>`
        }
      </div>
    `;

    const createBtn = document.getElementById('createDietBtn');
    if (createBtn) createBtn.addEventListener('click', () => openDietEditor(null));

    container.querySelectorAll('.diet-edit-btn').forEach((b) => {
      b.addEventListener('click', () => openDietEditor(diets.find((d) => d.id === b.dataset.did)));
    });
    container.querySelectorAll('.diet-del-btn').forEach((b) => {
      b.addEventListener('click', async () => {
        await API.deleteDiet(b.dataset.did);
        UI.toast('Diet plan deleted.', 'success');
        render(container, ctx);
      });
    });

    function openDietEditor(existing) {
      const defaults = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'].map((type) => {
        const found = existing && API.asArray(existing.meals).find((m) => m.type === type);
        return found || { type, timing: type === 'Breakfast' ? '8:00 AM' : type === 'Lunch' ? '1:30 PM' : type === 'Snacks' ? '5:00 PM' : '8:30 PM', items: '', notes: '' };
      });
      const assignedSet = new Set(existing ? API.asArray(existing.assignedMemberIds) : []);

      UI.openModal({
        kicker: 'DIET & NUTRITION PLAN',
        title: existing ? `Update ${existing.title}` : 'Create Personalized Diet Plan',
        wide: true,
        html: `
          <form id="dietBuilderForm" class="form-grid">
            <div class="field"><label>Plan Title *</label><input type="text" id="dbTitle" required value="${UI.esc(existing ? existing.title : '')}" placeholder="e.g. 2,100 kcal Lean Recomposition" /></div>
            <div class="field"><label>Calories &amp; Protein Target *</label><input type="text" id="dbCals" required value="${UI.esc(existing ? existing.calories : '2,100 kcal · 150g Protein')}" /></div>
            <div class="field span-2">
              <label>Share With Assigned Members</label>
              <div style="display:flex;flex-wrap:wrap;gap:8px;">
                ${members
                  .map(
                    (m) => `<label style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;background:var(--surface-2);border-radius:999px;font-size:0.78rem;cursor:pointer;">
                              <input type="checkbox" class="db-mem-cb" value="${UI.esc(m.id)}" ${assignedSet.has(m.id) ? 'checked' : ''} />
                              ${UI.esc(m.name)}
                            </label>`
                  )
                  .join('')}
              </div>
            </div>
            ${defaults
              .map(
                (ml, idx) => `
                <div class="card span-2" style="padding:12px;background:var(--surface-2);">
                  <div class="form-grid">
                    <div class="field"><label>${ml.type} — Meal Timing</label><input type="text" class="dm-time" data-i="${idx}" value="${UI.esc(ml.timing)}" /></div>
                    <div class="field"><label>${ml.type} — Macros / Note</label><input type="text" class="dm-note" data-i="${idx}" value="${UI.esc(ml.notes)}" placeholder="e.g. 450 kcal · 35g protein" /></div>
                    <div class="field span-2"><label>${ml.type} — Food Items</label><input type="text" class="dm-items" data-i="${idx}" value="${UI.esc(ml.items)}" required placeholder="Eggs, oats, chicken, paneer, vegetables..." /></div>
                  </div>
                </div>`
              )
              .join('')}
            <div class="field span-2"><label>General Nutrition Notes</label><textarea id="dbNotes" rows="2">${UI.esc(existing ? existing.notes : '3.5L water daily, 10k steps.')}</textarea></div>
            <div class="span-2"><button type="submit" class="btn btn-primary full-width">Save &amp; Share Diet Plan</button></div>
          </form>
        `
      });

      document.getElementById('dietBuilderForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const meals = defaults.map((ml, idx) => ({
          type: ml.type,
          timing: document.querySelector(`.dm-time[data-i="${idx}"]`).value.trim(),
          items: document.querySelector(`.dm-items[data-i="${idx}"]`).value.trim(),
          notes: document.querySelector(`.dm-note[data-i="${idx}"]`).value.trim()
        }));
        const assignedMemberIds = Array.from(document.querySelectorAll('.db-mem-cb:checked')).map((c) => c.value);
        const payload = {
          title: document.getElementById('dbTitle').value.trim(),
          calories: document.getElementById('dbCals').value.trim(),
          notes: document.getElementById('dbNotes').value.trim(),
          trainerId: existing ? existing.trainerId : (ctx.user.role === 'trainer' ? ctx.user.entityId : 'tr-rishi'),
          assignedMemberIds,
          meals
        };
        if (existing) await API.updateDiet(existing.id, payload);
        else await API.createDiet(payload);
        UI.closeModal();
        UI.toast('Diet plan saved & shared with members!', 'success');
        render(container, ctx);
      });
    }
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['diets'] = { render };
})(window);
