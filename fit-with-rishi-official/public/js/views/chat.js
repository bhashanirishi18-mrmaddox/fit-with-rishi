// Trainer <-> Member 1-to-1 Private Chat System (Text, Workout/Diet Sharing, Images & Documents)

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  let activePeerId = null;

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Private Chat...</div>`;
    const role = ctx.user.role;
    const myId = ctx.user.entityId;

    const [memRes, trRes, wrkRes, dietRes] = await Promise.all([
      API.getMembers(),
      API.getTrainers(),
      API.getWorkouts(),
      API.getDiets()
    ]);

    const members = API.asArray(memRes.members);
    const trainers = API.asArray(trRes.trainers);
    const workouts = API.asArray(wrkRes.workouts);
    const diets = API.asArray(dietRes.diets);

    let peers = [];
    if (role === 'member') {
      const me = members[0];
      if (me && me.assignedTrainerId) {
        const tr = trainers.find((t) => t.id === me.assignedTrainerId);
        if (tr) peers.push({ id: tr.id, name: tr.name, sub: 'Your Personal Trainer', photo: tr.photo });
      }
    } else if (role === 'trainer') {
      peers = members.map((m) => ({ id: m.id, name: m.name, sub: `${m.id} · ${m.planName}`, photo: m.photo }));
    } else {
      peers = members.map((m) => ({ id: m.id, name: m.name, sub: `Client (${m.assignedTrainerName})`, photo: m.photo }));
    }

    if (!activePeerId && peers.length) activePeerId = peers[0].id;

    async function paintConversation() {
      const chatRes = activePeerId ? await API.getChat(activePeerId) : { messages: [] };
      const msgs = API.asArray(chatRes.messages);
      const activePeer = peers.find((p) => p.id === activePeerId);
      let pendingAttachment = null;

      container.innerHTML = `
        <div class="chat-layout">
          <aside class="card" style="padding:14px;display:flex;flex-direction:column;min-height:0;">
            <div style="font-weight:800;font-size:0.94rem;margin-bottom:10px;">
              ${role === 'member' ? 'My Assigned Coach' : 'Client Conversations'}
            </div>
            <div class="chat-thread-list">
              ${
                peers.length
                  ? peers
                      .map(
                        (p) => `
                        <button type="button" class="chat-thread-btn ${p.id === activePeerId ? 'active' : ''}" data-peer="${UI.esc(p.id)}">
                          <div class="avatar" style="width:36px;height:36px;"><img src="${UI.esc(p.photo || './assets/images/member-default.svg')}" alt="${UI.esc(p.name)}" /></div>
                          <div style="min-width:0;">
                            <strong style="display:block;font-size:0.84rem;">${UI.esc(p.name)}</strong>
                            <small class="text-muted" style="font-size:0.72rem;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${UI.esc(p.sub)}</small>
                          </div>
                        </button>`
                      )
                      .join('')
                  : `<div class="text-muted" style="font-size:0.82rem;">No assigned coach/client conversation available yet.</div>`
              }
            </div>
          </aside>

          <section class="card" style="display:flex;flex-direction:column;gap:12px;min-height:0;overflow:hidden;">
            ${
              activePeer
                ? `
                  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid var(--border);padding-bottom:10px;">
                    <div style="display:flex;align-items:center;gap:10px;">
                      <div class="avatar"><img src="${UI.esc(activePeer.photo || './assets/images/member-default.svg')}" alt="${UI.esc(activePeer.name)}" /></div>
                      <div>
                        <strong>${UI.esc(activePeer.name)}</strong>
                        <div class="text-muted" style="font-size:0.75rem;">Private 1-on-1 Encrypted Portal Chat</div>
                      </div>
                    </div>
                    <span class="badge badge-success">● Live</span>
                  </div>

                  <div class="chat-messages" id="chatScrollBox">
                    ${
                      msgs.length
                        ? msgs
                            .map((msg) => {
                              const mine = msg.senderId === myId || (role === 'owner' && msg.senderRole === 'trainer');
                              return `
                                <div class="chat-bubble ${mine ? 'mine' : 'theirs'}">
                                  ${msg.text ? `<div>${UI.esc(msg.text)}</div>` : ''}
                                  ${
                                    msg.sharedPlan
                                      ? `<div style="margin-top:6px;padding:8px 10px;border-radius:8px;background:rgba(0,0,0,0.28);font-size:0.78rem;">
                                           <strong>📋 Shared ${UI.esc(msg.sharedPlan.kind.toUpperCase())}:</strong> ${UI.esc(msg.sharedPlan.title)}
                                         </div>`
                                      : ''
                                  }
                                  ${
                                    msg.attachment
                                      ? msg.attachment.isImage
                                        ? `<img src="${UI.esc(msg.attachment.url)}" alt="${UI.esc(msg.attachment.fileName)}" style="margin-top:8px;max-width:220px;border-radius:8px;display:block;" />`
                                        : `<a href="${UI.esc(msg.attachment.url)}" download style="display:inline-block;margin-top:6px;text-decoration:underline;font-size:0.78rem;">📎 ${UI.esc(msg.attachment.fileName)}</a>`
                                      : ''
                                  }
                                  <div style="font-size:0.66rem;opacity:0.72;margin-top:4px;">${new Date(msg.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</div>
                                </div>`;
                            })
                            .join('')
                        : `<div class="text-muted" style="margin:auto;text-align:center;">Start the conversation with ${UI.esc(activePeer.name)}!</div>`
                    }
                  </div>

                  <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">
                    ${
                      role !== 'member'
                        ? `<select id="sharePlanPicker" class="input-pill" style="font-size:0.76rem;padding:6px 10px;">
                             <option value="">+ Share Workout or Diet Plan...</option>
                             ${workouts.map((w) => `<option value="workout|${w.id}|${UI.esc(w.title)}">Workout: ${UI.esc(w.title)}</option>`).join('')}
                             ${diets.map((d) => `<option value="diet|${d.id}|${UI.esc(d.title)}">Diet: ${UI.esc(d.title)}</option>`).join('')}
                           </select>`
                        : ''
                    }
                    <label class="btn btn-outline btn-xs" style="cursor:pointer;">
                      📎 Attach Image / Doc
                      <input type="file" id="chatAttachInput" hidden />
                    </label>
                    <span id="chatAttachStatus" class="text-muted" style="font-size:0.75rem;"></span>
                  </div>

                  <form id="chatSendForm" style="display:flex;gap:8px;">
                    <input type="text" id="chatMsgInput" class="input-pill" placeholder="Type a message..." style="flex:1;" />
                    <button type="submit" class="btn btn-primary btn-sm">Send →</button>
                  </form>
                `
                : `<p class="text-muted">Select a conversation to begin.</p>`
            }
          </section>
        </div>
      `;

      const box = document.getElementById('chatScrollBox');
      if (box) box.scrollTop = box.scrollHeight;

      container.querySelectorAll('.chat-thread-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          activePeerId = btn.dataset.peer;
          paintConversation();
        });
      });

      const attInput = document.getElementById('chatAttachInput');
      if (attInput) {
        attInput.addEventListener('change', async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          document.getElementById('chatAttachStatus').textContent = 'Uploading...';
          try {
            const up = await API.uploadFile(f);
            pendingAttachment = {
              url: up.url,
              fileName: up.fileName,
              isImage: /^image\//i.test(f.type)
            };
            document.getElementById('chatAttachStatus').textContent = `✓ Attached ${up.fileName}`;
          } catch (err) {
            document.getElementById('chatAttachStatus').textContent = err.message;
          }
        });
      }

      const sendForm = document.getElementById('chatSendForm');
      if (sendForm) {
        sendForm.addEventListener('submit', async (e) => {
          e.preventDefault();
          const text = document.getElementById('chatMsgInput').value.trim();
          const picker = document.getElementById('sharePlanPicker');
          let sharedPlan = null;
          if (picker && picker.value) {
            const [kind, id, title] = picker.value.split('|');
            sharedPlan = { kind, id, title };
          }
          if (!text && !pendingAttachment && !sharedPlan) return;
          await API.sendChat({
            receiverId: activePeerId,
            text,
            attachment: pendingAttachment,
            sharedPlan
          });
          paintConversation();
        });
      }
    }

    paintConversation();
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['chat'] = { render };
})(window);
