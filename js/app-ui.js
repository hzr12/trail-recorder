/**
 * 途刻 TraceCraft · 界面增强
 * =============================================
 * 通过 App.prototype.* 挂载（须在 app-core.js 之后加载；index.html 最后引入）：
 *  - _setupFlatUI：绑定地图缩放 / 图层切换、外观与配色面板、把手键盘操作
 *  - _openAppearance / _closeAppearance / _syncAppearanceUI：三态明暗 × 五色强调
 *
 * 偏好持久化：
 *  - 明暗：localStorage['trailcraft_theme']（system / light / dark，沿用旧键）
 *  - 强调色：localStorage['trailcraft_accent']（cyan / green / blue / purple / orange）
 */

App.prototype._setupFlatUI = function () {
  // ── 地图工具：缩放 / 图层切换 ──
  const zoomIn = document.getElementById('map-zoom-in');
  const zoomOut = document.getElementById('map-zoom-out');
  const mapTypeBtn = document.getElementById('map-type-btn');
  if (zoomIn) {
    zoomIn.addEventListener('click', () => {
      const m = this.mapManager && this.mapManager.map;
      if (m) m.setZoom(m.getZoom() + 1);
    });
  }
  if (zoomOut) {
    zoomOut.addEventListener('click', () => {
      const m = this.mapManager && this.mapManager.map;
      if (!m) return;
      const min = typeof m.minZoom === 'number' ? m.minZoom : 3;
      m.setZoom(Math.max(min, m.getZoom() - 1));
    });
  }
  if (mapTypeBtn) {
    mapTypeBtn.addEventListener('click', () => {
      const m = this.mapManager && this.mapManager.map;
      if (!m || typeof qq === 'undefined' || !qq.maps) return;
      this._mapSatellite = !this._mapSatellite;
      m.setOptions({ mapTypeId: this._mapSatellite ? qq.maps.MapTypeId.SATELLITE : qq.maps.MapTypeId.ROADMAP });
      mapTypeBtn.setAttribute('aria-pressed', this._mapSatellite ? 'true' : 'false');
      mapTypeBtn.textContent = this._mapSatellite ? '地图' : '卫星';
      Toast.show(this._mapSatellite ? '已切换到卫星图' : '已切回标准地图');
    });
  }

  // ── 外观与配色面板 ──
  const overlay = document.getElementById('appearance-overlay');
  if (!overlay) return;
  this._appearanceOverlay = overlay;
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) this._closeAppearance();
  });
  overlay.querySelectorAll('.appearance-close, [data-appearance-done]').forEach((btn) => {
    btn.addEventListener('click', () => this._closeAppearance());
  });
  overlay.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.addEventListener('click', () => this._setThemeChoice(btn.dataset.themeChoice));
  });
  overlay.querySelectorAll('[data-accent-choice]').forEach((btn) => {
    btn.addEventListener('click', () => this._setAccentChoice(btn.dataset.accentChoice));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && this._appearanceOpen) this._closeAppearance();
  });

  // ── 面板把手：支持键盘展开/收起（拖拽逻辑在 app-core._setupUI 中） ──
  const handle = this._panelHandle;
  if (handle) {
    handle.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      this._panelCollapsed = !this._panelCollapsed;
      this._panelUserToggled = true;
      this._bottomPanel.classList.toggle('collapsed', this._panelCollapsed);
      this._syncTabSlider(this._currentTab);
    });
  }
};

App.prototype._setThemeChoice = function (pref) {
  if (!['system', 'light', 'dark'].includes(pref)) pref = 'system';
  this._themePref = pref;
  try { localStorage.setItem('trailcraft_theme', pref); } catch (e) {}
  this._applyTheme();
  this._syncAppearanceUI();
  Toast.show(pref === 'system' ? '已跟随系统明暗' : (pref === 'light' ? '已切换为纸面浅色' : '已切换为墨绿深色'));
};

App.prototype._setAccentChoice = function (accent) {
  if (!['cyan', 'green', 'blue', 'purple', 'orange'].includes(accent)) accent = 'cyan';
  document.documentElement.setAttribute('data-accent', accent);
  try { localStorage.setItem('trailcraft_accent', accent); } catch (e) {}
  this._applyAccentToCharts();
  this._syncAppearanceUI();
  const name = { cyan: '松石', green: '苔绿', blue: '靛蓝', purple: '暮紫', orange: '赤陶' }[accent] || '松石';
  Toast.show(`已切换为「${name}」强调色`);
};

/** 强调色变化时同步 Chart.js 的速度 / 海拔曲线（CSS 变量 → 图表色） */
App.prototype._applyAccentToCharts = function () {
  let accent = '';
  try {
    accent = getComputedStyle(document.documentElement).getPropertyValue('--accent-1').trim();
  } catch (e) {}
  if (!accent) return;
  const tint = accent + '26'; // 15% 透明度底纹
  if (this._speedChart) {
    const ds = this._speedChart.data.datasets[0];
    if (ds) {
      ds.borderColor = accent;
      ds.backgroundColor = tint;
      this._speedChart.update('none');
    }
  }
  if (this._elevChart) {
    const ds = this._elevChart.data.datasets[0];
    if (ds) {
      ds.borderColor = accent;
      ds.backgroundColor = tint;
      this._elevChart.update('none');
    }
  }
};

App.prototype._openAppearance = function () {
  const overlay = this._appearanceOverlay;
  if (!overlay) return;
  overlay.hidden = false;
  requestAnimationFrame(() => overlay.classList.add('show'));
  this._appearanceOpen = true;
  this._syncAppearanceUI();
  const done = overlay.querySelector('[data-appearance-done]');
  if (done) done.focus();
};

App.prototype._closeAppearance = function () {
  const overlay = this._appearanceOverlay;
  if (!overlay) return;
  overlay.classList.remove('show');
  this._appearanceOpen = false;
  setTimeout(() => { overlay.hidden = true; }, 160);
};

/** 按当前偏好刷新面板选中态与摘要 */
App.prototype._syncAppearanceUI = function () {
  const overlay = this._appearanceOverlay;
  if (!overlay) return;
  const pref = this._themePref || 'system';
  overlay.querySelectorAll('[data-theme-choice]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.themeChoice === pref ? 'true' : 'false');
  });
  let accent = document.documentElement.getAttribute('data-accent') || 'cyan';
  if (!['cyan', 'green', 'blue', 'purple', 'orange'].includes(accent)) accent = 'cyan';
  overlay.querySelectorAll('[data-accent-choice]').forEach((btn) => {
    btn.setAttribute('aria-pressed', btn.dataset.accentChoice === accent ? 'true' : 'false');
  });
  const summary = overlay.querySelector('#appearance-summary');
  if (summary) {
    const t = pref === 'system' ? '跟随系统' : (pref === 'light' ? '纸面浅色' : '墨绿深色');
    const n = { cyan: '松石', green: '苔绿', blue: '靛蓝', purple: '暮紫', orange: '赤陶' }[accent] || '松石';
    summary.textContent = `当前：${t} · ${n} 强调色（自动保存到本机）`;
  }
};
