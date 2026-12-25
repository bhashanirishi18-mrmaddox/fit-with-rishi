// Gym Gallery Module — 8 Categories + Lightbox + Owner Upload / Edit / Remove

(function (global) {
  'use strict';

  const API = global.FWR_API;
  const UI = global.FWR_UI;

  const CATEGORIES = [
    'All',
    'Weight Training Area',
    'Cardio Section',
    'Modern Gym Equipment',
    'Personal Training Area',
    'Yoga and Stretching Area',
    'Functional Training Zone',
    'Changing Rooms',
    'Gym Interior'
  ];

  let activeCat = 'All';

  async function render(container, ctx) {
    container.innerHTML = `<div class="loading-banner">Loading Gym Gallery...</div>`;
    const res = await API.getGallery();
    const gallery = API.asArray(res.gallery);
    const isOwner = ctx.user.role === 'owner';

    function paint() {
      const filtered = activeCat === 'All' ? gallery : gallery.filter((g) => g.category === activeCat);

      container.innerHTML = `
        <div class="toolbar">
          <div class="toolbar-left" style="gap:6px;">
            ${CATEGORIES.map(
              (c) => `<button type="button" class="pill-tab ${activeCat === c ? 'active' : ''}" data-gal-cat="${UI.esc(c)}" style="border:1px solid var(--border);">${UI.esc(c)}</button>`
            ).join('')}
          </div>
          <div class="toolbar-right">
            ${isOwner ? `<button type="button" id="uploadGalBtn" class="btn btn-primary btn-sm">+ Upload Photo</button>` : ''}
          </div>
        </div>

        <div class="gallery-grid">
          ${filtered
            .map(
              (g) => `
              <article class="gallery-card">
                <div class="gallery-img-wrap" style="cursor:pointer;" data-gal-zoom="${UI.esc(g.id)}">
                  <img src="${UI.esc(g.url)}" alt="${UI.esc(g.title)}" />
                </div>
                <div style="padding:14px;display:flex;flex-direction:column;gap:8px;flex:1;">
                  <span class="badge badge-accent" style="align-self:flex-start;">${UI.esc(g.category)}</span>
                  <h4 style="font-size:0.98rem;font-weight:800;">${UI.esc(g.title)}</h4>
                  <p class="text-muted" style="font-size:0.8rem;">${UI.esc(g.caption)}</p>
                  ${
                    isOwner
                      ? `<div style="display:flex;gap:8px;margin-top:auto;padding-top:6px;">
                           <button type="button" class="btn btn-outline btn-xs gal-edit-btn" data-gid="${UI.esc(g.id)}">Edit</button>
                           <button type="button" class="btn btn-danger btn-xs gal-del-btn" data-gid="${UI.esc(g.id)}">Remove</button>
                         </div>`
                      : ''
                  }
                </div>
              </article>`
            )
            .join('')}
        </div>
      `;

      container.querySelectorAll('[data-gal-cat]').forEach((btn) => {
        btn.addEventListener('click', () => { activeCat = btn.dataset.galCat; paint(); });
      });

      container.querySelectorAll('[data-gal-zoom]').forEach((el) => {
        el.addEventListener('click', () => {
          const item = gallery.find((x) => x.id === el.dataset.galZoom);
          if (!item) return;
          UI.openModal({
            kicker: item.category,
            title: item.title,
            wide: true,
            html: `
              <img src="${UI.esc(item.url)}" alt="${UI.esc(item.title)}" style="width:100%;border-radius:12px;margin-bottom:12px;max-height:65vh;object-fit:contain;background:#09090b;" />
              <p class="text-muted">${UI.esc(item.caption)}</p>
            `
          });
        });
      });

      const upBtn = document.getElementById('uploadGalBtn');
      if (upBtn) upBtn.addEventListener('click', () => openGalleryEditor(null));

      container.querySelectorAll('.gal-edit-btn').forEach((b) => {
        b.addEventListener('click', () => openGalleryEditor(gallery.find((x) => x.id === b.dataset.gid)));
      });

      container.querySelectorAll('.gal-del-btn').forEach((b) => {
        b.addEventListener('click', async () => {
          await API.deleteGalleryItem(b.dataset.gid);
          UI.toast('Photo removed from gallery.', 'success');
          render(container, ctx);
        });
      });
    }

    function openGalleryEditor(existing) {
      let currentUrl = existing ? existing.url : './assets/images/hero-gym.svg';
      UI.openModal({
        kicker: 'GYM GALLERY MANAGER',
        title: existing ? 'Edit Gallery Photo' : 'Upload New Gym Photo',
        html: `
          <form id="galCrudForm" class="form-grid">
            <div class="field span-2"><label>Category *</label>
              <select id="galCatSel">
                ${CATEGORIES.filter((c) => c !== 'All').map((c) => `<option value="${UI.esc(c)}" ${existing && existing.category === c ? 'selected' : ''}>${UI.esc(c)}</option>`).join('')}
              </select>
            </div>
            <div class="field span-2"><label>Photo Title *</label><input type="text" id="galTitleInp" required value="${UI.esc(existing ? existing.title : '')}" placeholder="e.g. Olympic Deadlift Bay" /></div>
            <div class="field span-2"><label>Caption</label><textarea id="galCapInp" rows="2">${UI.esc(existing ? existing.caption : '')}</textarea></div>
            <div class="field span-2"><label>Upload Photo File (JPG/PNG/WebP)</label>
              <input type="file" id="galFileInp" accept="image/*" />
              <small id="galFileStatus" class="text-muted">Current: ${UI.esc(currentUrl)}</small>
            </div>
            <div class="span-2"><button type="submit" class="btn btn-primary full-width">${existing ? 'Save Changes' : 'Publish to Gallery'}</button></div>
          </form>
        `
      });

      document.getElementById('galFileInp').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        document.getElementById('galFileStatus').textContent = 'Uploading...';
        const up = await API.uploadFile(f);
        currentUrl = up.url;
        document.getElementById('galFileStatus').textContent = `✓ Uploaded ${up.fileName}`;
      });

      document.getElementById('galCrudForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const payload = {
          category: document.getElementById('galCatSel').value,
          title: document.getElementById('galTitleInp').value.trim(),
          caption: document.getElementById('galCapInp').value.trim(),
          url: currentUrl,
          featured: true
        };
        if (existing) await API.updateGalleryItem(existing.id, payload);
        else await API.createGalleryItem(payload);
        UI.closeModal();
        UI.toast('Gym gallery updated!', 'success');
        render(container, ctx);
      });
    }

    paint();
  }

  global.FWR_VIEWS = global.FWR_VIEWS || {};
  global.FWR_VIEWS['gallery'] = { render };
})(window);
