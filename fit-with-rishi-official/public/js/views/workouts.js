// Workout Plan Management — Trainer Builder (Exercises, Sets, Reps, Rest, Duration, Demo Image) & Member Schedule

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Workout Plans...</div>`;
    const isStaff = ctx.user.role === 'owner' || ctx.user.role === 'trainer';

    const [wrkRes, memRes] = await Promise.all([
      API.getWorkouts(),
      isStaff ? API.getMembers() : Promise.resolve({ members: [] })
    ]);
    const workouts = API.asArray(wrkRes.workouts);
    const members = API.asArray(memRes.members);

    container.innerHTML = `
      <div class="toolbar">
        <div class="toolbar-left">
          <div>
            <h3 class="card-title">${isStaff ? 'Trainer Workout Plan Studio' : 'My Assigned Workout Schedule'}</h3>
            <p class="card-sub">${workouts.length} active workout plan(s)</p>
          </div>
        </div>
        <div class="toolbar-right">
          ${isStaff ? `<button type="button" id="createWorkoutBtn" class="btn btn-primary btn-sm">+ Create Workout Plan</button>` : ''}
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:16px;">
        ${
          workouts.length
            ? workouts
                .map((w) => {
                  const assignedNames = API.asArray(w.assignedMemberIds).map((id) => {
                    const m = members.find((x) => x.id === id);
                    return m ? m.name : id;
                  });
                  return `
                    <article class="card">
                      <div class="card-header">
                        <div>
                          <span class="badge badge-accent">${UI.esc(w.schedule)} · ${w.durationMin} min</span>
                          <h4 style="font-size:1.15rem;font-weight:900;margin-top:6px;">${UI.esc(w.title)}</h4>
                          ${isStaff ? `<div class="text-muted" style="font-size:0.78rem;">Assigned to: <strong>${UI.esc(assignedNames.join(', ') || 'Unassigned')}</strong> · Updated ${UI.formatDate(w.updatedAt)}</div>` : ''}
                        </div>
                        ${
                          isStaff
                            ? `<div style="display:flex;gap:8px;">
                                 <button type="button" class="btn btn-outline btn-xs wrk-edit-btn" data-wid="${UI.esc(w.id)}">Update Plan</button>
                                 <button type="button" class="btn btn-danger btn-xs wrk-del-btn" data-wid="${UI.esc(w.id)}">Delete</button>
                               </div>`
                            : ''
                        }
                      </div>

                      <div class="grid-3">
                        ${API.asArray(w.exercises)
                          .map(
                            (ex) => `
                            <div style="background:var(--surface-2);border:1px solid var(--border);border-radius:12px;overflow:hidden;display:flex;flex-direction:column;">
                              <img src="${UI.esc(ex.image || './assets/images/gallery-weights.svg')}" alt="${UI.esc(ex.name)}" style="width:100%;height:120px;object-fit:cover;" />
                              <div style="padding:12px;">
                                <strong style="font-size:0.94rem;">${UI.esc(ex.name)}</strong>
                                <div class="text-accent" style="font-size:0.78rem;font-weight:700;margin:4px 0;">
                                  ${UI.esc(ex.sets)} Sets × ${UI.esc(ex.reps)} Reps · Rest ${UI.esc(ex.rest)}
                                </div>
                                <p class="text-muted" style="font-size:0.77rem;">${UI.esc(ex.instructions)}</p>
                              </div>
                            </div>`
                          )
                          .join('')}
                      </div>
                    </article>`;
                })
                .join('')
            : `<div class="card"><p class="text-muted">No workout plans available yet.</p></div>`
        }
      </div>
    `;

    const createBtn = document.getElementById('createWorkoutBtn');
    if (createBtn) createBtn.addEventListener('click', () => openWorkoutEditor(null));

    container.querySelectorAll('.wrk-edit-btn').forEach((btn) => {
      btn.addEventListener('click', () => openWorkoutEditor(workouts.find((w) => w.id === btn.dataset.wid)));
    });

    container.querySelectorAll('.wrk-del-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        await API.deleteWorkout(btn.dataset.wid);
        UI.toast('Workout plan deleted.', 'success');
        render(container, ctx);
      });
    });

    function openWorkoutEditor(existing) {
      let exercises = existing
        ? JSON.parse(JSON.stringify(API.asArray(existing.exercises)))
        : [{ name: 'Barbell Squat', sets: '4', reps: '8-10', rest: '90s', instructions: 'Brace core, control descent.', image: './assets/images/gallery-weights.svg' }];

      function renderEditor() {
        const assignedSet = new Set(existing ? API.asArray(existing.assignedMemberIds) : []);
        UI.openModal({
          kicker: 'WORKOUT BUILDER',
          title: existing ? `Update ${existing.title}` : 'Create Customized Workout Plan',
          wide: true,
          html: `
            <form id="wrkBuilderForm" class="form-grid">
              <div class="field span-2"><label>Plan Title *</label><input type="text" id="wbTitle" required value="${UI.esc(existing ? existing.title : '')}" placeholder="e.g. Hypertrophy Upper/Lower Split" /></div>
              <div class="field"><label>Schedule *</label><input type="text" id="wbSched" required value="${UI.esc(existing ? existing.schedule : 'Mon / Tue / Thu / Fri')}" /></div>
              <div class="field"><label>Duration (Minutes) *</label><input type="number" id="wbDur" required value="${existing ? existing.durationMin : 60}" /></div>
              <div class="field span-2">
                <label>Assign to Members</label>
                <div style="display:flex;flex-wrap:wrap;gap:8px;">
                  ${members
                    .map(
                      (m) => `<label style="display:inline-flex;align-items:center;gap:5px;padding:6px 10px;background:var(--surface-2);border-radius:999px;font-size:0.78rem;cursor:pointer;">
                                <input type="checkbox" class="wb-mem-cb" value="${UI.esc(m.id)}" ${assignedSet.has(m.id) ? 'checked' : ''} />
                                ${UI.esc(m.name)}
                              </label>`
                    )
                    .join('')}
                </div>
              </div>
              <div class="span-2">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <strong style="font-size:0.9rem;">Exercises (${exercises.length})</strong>
                  <button type="button" id="wbAddExBtn" class="btn btn-outline btn-xs">+ Add Exercise</button>
                </div>
                <div id="wbExercisesList" style="display:flex;flex-direction:column;gap:10px;">
                  ${exercises
                    .map(
                      (ex, idx) => `
                      <div class="card" style="padding:12px;background:var(--surface-2);">
                        <div class="form-grid">
                          <div class="field"><label>Exercise Name</label><input type="text" class="ex-name" data-i="${idx}" value="${UI.esc(ex.name)}" required /></div>
                          <div class="field"><label>Sets / Reps / Rest</label>
                            <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;">
                              <input type="text" class="ex-sets" data-i="${idx}" value="${UI.esc(ex.sets)}" placeholder="Sets" />
                              <input type="text" class="ex-reps" data-i="${idx}" value="${UI.esc(ex.reps)}" placeholder="Reps" />
                              <input type="text" class="ex-rest" data-i="${idx}" value="${UI.esc(ex.rest)}" placeholder="Rest" />
                            </div>
                          </div>
                          <div class="field span-2"><label>Instructions</label><input type="text" class="ex-inst" data-i="${idx}" value="${UI.esc(ex.instructions)}" /></div>
                          <div class="field span-2"><label>Demo Image (Upload Optional)</label><input type="file" class="ex-file" data-i="${idx}" accept="image/*" /></div>
                        </div>
                      </div>`
                    )
                    .join('')}
                </div>
              </div>
              <div class="span-2"><button type="submit" class="btn btn-primary full-width">Save &amp; Assign Workout Plan</button></div>
            </form>
          `
        });

        function syncExercisesFromInputs() {
          document.querySelectorAll('.ex-name').forEach((el) => { exercises[Number(el.dataset.i)].name = el.value; });
          document.querySelectorAll('.ex-sets').forEach((el) => { exercises[Number(el.dataset.i)].sets = el.value; });
          document.querySelectorAll('.ex-reps').forEach((el) => { exercises[Number(el.dataset.i)].reps = el.value; });
          document.querySelectorAll('.ex-rest').forEach((el) => { exercises[Number(el.dataset.i)].rest = el.value; });
          document.querySelectorAll('.ex-inst').forEach((el) => { exercises[Number(el.dataset.i)].instructions = el.value; });
        }

        document.getElementById('wbAddExBtn').addEventListener('click', () => {
          syncExercisesFromInputs();
          exercises.push({ name: 'New Exercise', sets: '3', reps: '10-12', rest: '60s', instructions: 'Controlled tempo.', image: './assets/images/gallery-equipment.svg' });
          renderEditor();
        });

        document.querySelectorAll('.ex-file').forEach((inp) => {
          inp.addEventListener('change', async (e) => {
            const f = e.target.files[0];
            if (!f) return;
            const up = await API.uploadFile(f);
            exercises[Number(inp.dataset.i)].image = up.url;
            UI.toast('Exercise demo image uploaded!', 'success');
          });
        });

        document.getElementById('wrkBuilderForm').addEventListener('submit', async (e) => {
          e.preventDefault();
          syncExercisesFromInputs();
          const assignedMemberIds = Array.from(document.querySelectorAll('.wb-mem-cb:checked')).map((c) => c.value);
          const payload = {
            title: document.getElementById('wbTitle').value.trim(),
            schedule: document.getElementById('wbSched').value.trim(),
            durationMin: Number(document.getElementById('wbDur').value),
            trainerId: existing ? existing.trainerId : (ctx.user.role === 'trainer' ? ctx.user.entityId : 'tr-rishi'),
            assignedMemberIds,
            exercises
          };
          if (existing) await API.updateWorkout(existing.id, payload);
          else await API.createWorkout(payload);
          UI.closeModal();
          UI.toast('Workout plan saved & assigned members notified!', 'success');
          render(container, ctx);
        });
      }

      renderEditor();
    }
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['workouts'] = { render };
})(window);
