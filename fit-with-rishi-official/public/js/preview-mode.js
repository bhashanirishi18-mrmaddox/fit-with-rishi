// Fit With Rishi — Development-Only Responsive Device Preview Toolbar & Smartphone Simulator

(function (global) {
  'use strict';

  const PRESETS = {
    'mob-360': { id: 'mob-360', group: 'mobile', label: 'Small Mobile: 360px', width: 360, height: 780 },
    'mob-390': { id: 'mob-390', group: 'mobile', label: 'Standard Mobile: 390px', width: 390, height: 844 },
    'mob-430': { id: 'mob-430', group: 'mobile', label: 'Large Mobile: 430px', width: 430, height: 932 },
    'tab-768': { id: 'tab-768', group: 'tablet', label: 'Tablet: 768px', width: 768, height: 1024 },
    'desk-1366': { id: 'desk-1366', group: 'desktop', label: 'Desktop: 1366px', width: 1366, height: 768 },
    'desk-1920': { id: 'desk-1920', group: 'desktop', label: 'Full Desktop: 1920px', width: 1920, height: 1080 }
  };

  function isPreviewChild() {
    return new URLSearchParams(location.search).get('previewChild') === '1';
  }

  function isDevelopmentMode() {
    const h = location.hostname;
    const params = new URLSearchParams(location.search);
    if (params.get('prod') === '1') return false;
    return (
      h === 'localhost' ||
      h === '127.0.0.1' ||
      /^192\.168\./.test(h) ||
      /^10\./.test(h) ||
      h.endsWith('.local') ||
      location.protocol === 'file:' ||
      params.get('dev') === '1'
    );
  }

  let simActive = false;
  let activePresetId = 'mob-390';
  let isLandscape = false;
  let barCollapsed = false;

  function formatTime() {
    return new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: false });
  }

  function buildChildUrl() {
    const url = new URL(location.href);
    url.searchParams.set('previewChild', '1');
    const savedRoute = localStorage.getItem('fwr_preview_route');
    if (savedRoute) url.searchParams.set('route', savedRoute);
    return url.toString();
  }

  function initPreviewMode() {
    if (isPreviewChild() || !isDevelopmentMode()) return;

    document.body.classList.add('dev-bar-active');

    // 1. Inject Top Device Preview Toolbar
    const bar = document.createElement('div');
    bar.id = 'devPreviewBar';
    bar.className = 'dev-preview-bar';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Developer Device Preview Toolbar');
    bar.innerHTML = `
      <div class="dev-bar-left">
        <span class="dev-pill-badge">DEV PREVIEW</span>
        <div class="dev-mode-group" role="group" aria-label="Device Mode">
          <button type="button" class="dev-mode-btn active" data-dev-mode="native">Desktop View</button>
          <button type="button" class="dev-mode-btn" data-dev-mode="tablet">Tablet View</button>
          <button type="button" class="dev-mode-btn" data-dev-mode="mobile">Mobile View</button>
        </div>
      </div>

      <div class="dev-bar-center">
        <select id="devSizeSelect" class="dev-size-select" aria-label="Select Device Viewport Size">
          <option value="native">Native Browser (Auto Fit)</option>
          <option value="mob-360">Small Mobile: 360px (360×780)</option>
          <option value="mob-390">Standard Mobile: 390px (390×844)</option>
          <option value="mob-430">Large Mobile: 430px (430×932)</option>
          <option value="tab-768">Tablet: 768px (768×1024)</option>
          <option value="desk-1366">Desktop: 1366px (1366×768)</option>
          <option value="desk-1920">Full Desktop: 1920px (1920×1080)</option>
        </select>
        <span id="devDimReadout" class="dev-dim-readout">Native Window</span>
      </div>

      <div class="dev-bar-right">
        <button type="button" id="devRotateBtn" class="dev-tool-btn hidden" title="Rotate Portrait / Landscape">↻ Rotate</button>
        <button type="button" id="devReloadFrameBtn" class="dev-tool-btn hidden" title="Reload Device Preview">⟳ Reload</button>
        <button type="button" id="devExitSimBtn" class="dev-tool-btn hidden">Exit Preview</button>
        <button type="button" id="devHideBarBtn" class="dev-tool-btn" title="Hide Dev Toolbar">✕</button>
      </div>
    `;

    // 2. Inject Device Preview Stage
    const stage = document.createElement('div');
    stage.id = 'devPreviewStage';
    stage.className = 'dev-preview-stage hidden';
    stage.innerHTML = `
      <div id="deviceScaleWrap" class="device-scale-wrap">
        <div id="deviceChassis" class="device-chassis kind-mobile">
          <div class="device-screen">
            <div id="mobStatusBar" class="mobile-status-bar">
              <span id="mobClockTime">${formatTime()}</span>
              <span class="dynamic-island" aria-hidden="true"></span>
              <span class="status-icons"><span>5G</span><span>📶</span><span>🔋94%</span></span>
            </div>
            <div id="mobBrowserBar" class="mobile-browser-bar">
              <button type="button" id="mobFrameBackBtn" class="mob-chrome-btn" title="Back">←</button>
              <div class="mob-url-pill">
                <span>🔒</span>
                <span id="mobUrlHost">${location.host || 'fitwithrishi.local'}</span>
              </div>
              <button type="button" id="mobFrameRefreshBtn" class="mob-chrome-btn" title="Refresh">↻</button>
            </div>
            <iframe id="devicePreviewIframe" class="device-iframe" title="Live Responsive Website Preview"></iframe>
            <div id="deviceHomeBar" class="device-home-bar-wrap">
              <div class="device-home-bar"></div>
            </div>
          </div>
        </div>
      </div>
    `;

    // 3. Inject Floating Reopen Button
    const reopenBtn = document.createElement('button');
    reopenBtn.id = 'devReopenBtn';
    reopenBtn.type = 'button';
    reopenBtn.className = 'dev-preview-reopen hidden';
    reopenBtn.textContent = '📱 Device Preview';

    document.body.prepend(stage);
    document.body.prepend(bar);
    document.body.appendChild(reopenBtn);

    const iframe = document.getElementById('devicePreviewIframe');
    const chassis = document.getElementById('deviceChassis');
    const scaleWrap = document.getElementById('deviceScaleWrap');
    const readout = document.getElementById('devDimReadout');
    const sizeSelect = document.getElementById('devSizeSelect');
    const rotateBtn = document.getElementById('devRotateBtn');
    const reloadBtn = document.getElementById('devReloadFrameBtn');
    const exitBtn = document.getElementById('devExitSimBtn');
    const statusBar = document.getElementById('mobStatusBar');
    const browserBar = document.getElementById('mobBrowserBar');
    const homeBar = document.getElementById('deviceHomeBar');

    setInterval(() => {
      const clk = document.getElementById('mobClockTime');
      if (clk) clk.textContent = formatTime();
    }, 30000);

    function computeFitScale(frameW, frameH, chromeOverheadW, chromeOverheadH) {
      const availW = Math.max(320, window.innerWidth - 40);
      const availH = Math.max(320, window.innerHeight - 86);
      const totalW = frameW + chromeOverheadW;
      const totalH = frameH + chromeOverheadH;
      const ratio = Math.min(1, availW / totalW, availH / totalH);
      return Math.max(0.35, Math.round(ratio * 100) / 100);
    }

    function applySimulatorLayout() {
      if (!simActive) {
        stage.classList.add('hidden');
        rotateBtn.classList.add('hidden');
        reloadBtn.classList.add('hidden');
        exitBtn.classList.add('hidden');
        readout.textContent = `${window.innerWidth} × ${window.innerHeight} (Native)`;
        sizeSelect.value = 'native';
        document.querySelectorAll('.dev-mode-btn').forEach((b) => {
          b.classList.toggle('active', b.dataset.devMode === 'native');
        });
        return;
      }

      const preset = PRESETS[activePresetId] || PRESETS['mob-390'];
      const w = isLandscape ? preset.height : preset.width;
      const h = isLandscape ? preset.width : preset.height;

      stage.classList.remove('hidden');
      rotateBtn.classList.remove('hidden');
      reloadBtn.classList.remove('hidden');
      exitBtn.classList.remove('hidden');
      sizeSelect.value = preset.id;

      document.querySelectorAll('.dev-mode-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.devMode === preset.group);
      });

      chassis.className = `device-chassis kind-${preset.group}`;
      const showMobileChrome = preset.group === 'mobile' || preset.group === 'tablet';
      statusBar.classList.toggle('hidden', !showMobileChrome);
      browserBar.classList.toggle('hidden', !showMobileChrome);
      homeBar.classList.toggle('hidden', preset.group !== 'mobile');

      const island = statusBar.querySelector('.dynamic-island');
      if (island) island.classList.toggle('hidden', preset.group !== 'mobile' || isLandscape);

      iframe.style.width = `${w}px`;
      iframe.style.height = `${h}px`;

      const overheadW = preset.group === 'desktop' ? 24 : 34;
      const overheadH = (showMobileChrome ? 74 : 0) + (preset.group === 'mobile' ? 20 : 0) + 32;
      const scale = computeFitScale(w, h, overheadW, overheadH);
      scaleWrap.style.transform = `scale(${scale})`;

      const pct = Math.round(scale * 100);
      readout.textContent = `${w} × ${h} px · ${pct}%`;
    }

    function enterSimulator(presetId) {
      activePresetId = presetId;
      isLandscape = false;
      const wasActive = simActive;
      simActive = true;
      if (!wasActive || !iframe.getAttribute('src')) {
        iframe.src = buildChildUrl();
      }
      applySimulatorLayout();
    }

    function exitSimulator() {
      simActive = false;
      applySimulatorLayout();
      // Sync back any route or auth session changes made inside the simulator iframe
      try {
        if (global.FWR_APP && typeof global.FWR_APP.syncFromPreview === 'function') {
          global.FWR_APP.syncFromPreview();
        }
      } catch {}
    }

    // Mode buttons: Desktop View / Tablet View / Mobile View
    bar.querySelectorAll('.dev-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mode = btn.dataset.devMode;
        if (mode === 'native') {
          exitSimulator();
        } else if (mode === 'tablet') {
          enterSimulator('tab-768');
        } else if (mode === 'mobile') {
          enterSimulator('mob-390');
        }
      });
    });

    // Exact 6 Device Size Options
    sizeSelect.addEventListener('change', (e) => {
      const val = e.target.value;
      if (val === 'native') exitSimulator();
      else enterSimulator(val);
    });

    rotateBtn.addEventListener('click', () => {
      isLandscape = !isLandscape;
      applySimulatorLayout();
    });

    const reloadFrame = () => {
      iframe.src = buildChildUrl();
    };
    reloadBtn.addEventListener('click', reloadFrame);
    document.getElementById('mobFrameRefreshBtn').addEventListener('click', reloadFrame);
    document.getElementById('mobFrameBackBtn').addEventListener('click', () => {
      try {
        iframe.contentWindow.history.back();
      } catch {}
    });

    exitBtn.addEventListener('click', exitSimulator);

    document.getElementById('devHideBarBtn').addEventListener('click', () => {
      if (simActive) exitSimulator();
      barCollapsed = true;
      bar.classList.add('hidden');
      document.body.classList.remove('dev-bar-active');
      reopenBtn.classList.remove('hidden');
    });

    reopenBtn.addEventListener('click', () => {
      barCollapsed = false;
      bar.classList.remove('hidden');
      document.body.classList.add('dev-bar-active');
      reopenBtn.classList.add('hidden');
    });

    window.addEventListener('resize', applySimulatorLayout);
    applySimulatorLayout();
  }

  document.addEventListener('DOMContentLoaded', initPreviewMode);
})(window);
