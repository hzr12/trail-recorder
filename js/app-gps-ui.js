/**
 * 途刻 TraceCraft - GPS UI 渲染
 * ============================================
 * 追加 App.prototype 方法：速度曲线、状态条
 * 加载顺序：app-core.js 之后
 */

/* ── 速度曲线 ─────────────────────────────────────── */

App.prototype._showSpeedChart = function () {
  const section = document.getElementById('speed-chart-section');
  if (!section) return;
  section.classList.remove('hidden');
  this._initSpeedChart();
  const header = section.querySelector('.speed-chart-header');
  const body = document.getElementById('speed-chart-body');
  const toggle = document.getElementById('speed-chart-toggle');
  if (header && body && toggle) {
    header.onclick = () => {
      body.classList.toggle('collapsed');
      toggle.classList.toggle('collapsed');
    };
  }
};

App.prototype._hideSpeedChart = function () {
  const section = document.getElementById('speed-chart-section');
  if (section) section.classList.add('hidden');
};

App.prototype._showElevProfile = function () {
  const section = document.getElementById('elev-profile-section');
  if (!section) return;
  section.classList.remove('hidden');
  this._initElevProfileChart();
  const header = section.querySelector('.elev-profile-header');
  const body = document.getElementById('elev-profile-body');
  const toggle = document.getElementById('elev-profile-toggle');
  if (header && body && toggle) {
    header.onclick = () => {
      body.classList.toggle('collapsed');
      toggle.classList.toggle('collapsed');
    };
  }
  // 若记录页已有轨迹点（如加载历史到记录页），先画一次
  if (this.trail && this.trail.positions && this.trail.positions.length) {
    this._updateElevProfileChart(this.trail.positions);
  }
};

App.prototype._hideElevProfile = function () {
  const section = document.getElementById('elev-profile-section');
  if (section) section.classList.add('hidden');
};

App.prototype._initSpeedChart = function () {
  const canvas = document.getElementById('speed-chart-canvas');
  if (!canvas || typeof Chart === 'undefined') return;
  // 重建前销毁旧实例：面板重建/重复初始化时 canvas 被替换，残留 Chart 会引用已移除的 canvas
  if (this._speedChart) {
    try { this._speedChart.destroy(); } catch (e) {}
    this._speedChart = null;
  }
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const gridColor = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)';
  const textColor = isDark ? 'rgba(255,255,255,0.5)' : 'rgba(0,0,0,0.5)';
  // 速度 → 等级色（与地图轨迹/分享卡图例一致）：segment.borderColor 按每段终点速度取色
  const speedColorOf = (speed) => {
    if (!this.mapManager) return '#0C6B63';
    const key = this.mapManager._speedColorKey(speed);
    const c = this.mapManager._speedColorMap[key];
    return c ? `rgba(${c.r},${c.g},${c.b},${c.a != null ? c.a : 0.9})` : '#0C6B63';
  };
  this._speedChart = new Chart(canvas, {
    type: 'line',
    data: {
      datasets: [{
        data: [],
        borderColor: '#0C6B63',
        backgroundColor: 'rgba(12,107,99,0.15)',
        borderWidth: 2,
        pointRadius: 0,
        tension: 0.3,
        fill: true,
        segment: {
          // 每段按其速度等级染色（与图例一致：walk 绿 / bike 蓝 / car 红 / train 紫 / hsr 靛 / air 靛）
          borderColor: (ctx) => speedColorOf(ctx.p1.parsed.y)
        }
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      scales: {
        x: {
          type: 'linear',
          title: { display: true, text: '时间(秒)', color: textColor, font: { size: 10 } },
          grid: { color: gridColor },
          ticks: { color: textColor, font: { size: 9 }, maxTicksLimit: 6 }
        },
        y: {
          title: { display: true, text: '速度(m/s)', color: textColor, font: { size: 10 } },
          grid: { color: gridColor },
          ticks: { color: textColor, font: { size: 9 }, maxTicksLimit: 5 },
          beginAtZero: true
        }
      }
    }
  });
};

App.prototype._renderSpeedLegend = function () {
  const el = document.getElementById('speed-legend');
  if (!el) return;
  const levels = (typeof CONFIG !== 'undefined' && CONFIG.TRAIL_SPEED_LEVELS) ? CONFIG.TRAIL_SPEED_LEVELS : [];
  if (levels.length === 0) { el.innerHTML = ''; return; }
  let prevMax = 0;
  const items = levels.map((lv) => {
    const lo = Math.round(prevMax * 3.6);
    const hi = lv.max === Infinity ? '' : Math.round(lv.max * 3.6);
    prevMax = lv.max === Infinity ? prevMax : lv.max;
    const range = hi === '' ? `${lo}+` : `${lo}-${hi}`;
    return `<span class="speed-legend-item" title="${lv.label} ${range} km/h"><i style="background:${lv.color}"></i>${range}</span>`;
  });
  // 三行：第一行 4 个图例 + 单位 km/h（最右），第二行 3 个，第三行 3 个
  const row1 = items.slice(0, 4).join('');
  const row2 = items.slice(4, 7).join('');
  const row3 = items.slice(7).join('');
  el.innerHTML = `<div class="speed-legend-row">${row1}<span class="speed-legend-unit">km/h</span></div>` +
    `<div class="speed-legend-row">${row2}</div>` +
    `<div class="speed-legend-row">${row3}</div>`;
};

App.prototype._destroySpeedChart = function () {
  if (this._speedChart) {
    try { this._speedChart.destroy(); } catch (e) {}
    this._speedChart = null;
  }
};

App.prototype._updateSpeedChart = function () {
  if (!this._speedChart) return;
  const now = Date.now();
  if (this._lastChartUpdate && (this._speedHistory.length % 5 !== 0) && now - this._lastChartUpdate < 30000) return;
  this._lastChartUpdate = now;
  const data = this._speedChart.data.datasets[0].data;
  const win = this._speedHistory.slice(-CONFIG.SPEED_CHART_WINDOW);
  data.length = 0;
  for (const p of win) data.push(p);
  this._speedChart.update('none');
  const infoEl = document.getElementById('speed-chart-info');
  if (infoEl && win.length) {
    const last = win[win.length - 1];
    const avg = win.reduce((s, p) => s + p.y, 0) / win.length;
    const max = win.reduce((m, p) => Math.max(m, p.y), -Infinity);
    infoEl.textContent = `当前 ${last.y.toFixed(1)} 平均 ${avg.toFixed(1)} 最高 ${max.toFixed(1)} m/s`;
  }
};

/* ── GPS 状态条 ────────────────────────────────────── */

App.prototype._updateStatusBar = function (force) {
  if (!this._statusEl || !this._gpsLine1) return;
  if (!this.myPosition) {
    if (this._gpsFollowBtn) this._gpsFollowBtn.style.display = 'none';
    this._gpsLine1.innerHTML = '<span class="gps-dot"></span><span class="gps-offline">未定位，点击定位按钮获取位置</span>';
    if (this._gpsLine2) this._gpsLine2.innerHTML = '';
    if (this._gpsLine3) this._gpsLine3.innerHTML = '';
    return;
  }
  if (this._gpsFollowBtn) this._gpsFollowBtn.style.display = '';
  const now = Date.now();
  if (!force && this._lastStatusUpdate && now - this._lastStatusUpdate < CONFIG.STATUS_THROTTLE_MS) return;
  this._lastStatusUpdate = now;

  const elapsed = this._formatElapsed();
  const stale = this._isPositionStale();
  const isTracking = this._isWatching;

  let dotClass = '';
  if (stale) {
    dotClass = 'gps-dot stale';
  } else if (isTracking) {
    dotClass = 'gps-dot tracking';
  } else {
    dotClass = 'gps-dot online';
  }

  // GNSS 弱信号省电徽章（常驻；进入/退出由 onWeakSignalChange 各弹一次 Toast）
  const weakBadge = this.gpsManager.isWeakSignal
    ? ' <span class="gnss-weak-badge" title="GNSS 信号弱，已自动降低定位频率省电">⚠ 信号弱</span>'
    : '';
  // 定位源双态标识：GNSS（原生芯片接管）/ Web（浏览器定位顶上）
  const isGnssSource = this.gpsManager.gpsSource === 'GNSS';
  let sourceTitle = isGnssSource
    ? '原生 GNSS 芯片接管（卫星数足够且 DOP 良好）'
    : '浏览器 Geolocation 定位顶上（无 GNSS 或信号弱）';
  if (!isGnssSource && this._lastAccuracy != null) {
    sourceTitle += `，当前精度 ±${Math.round(this._lastAccuracy)}m`;
  }
  const sourceBadge = `<span class="gps-source ${isGnssSource ? 'gnss' : 'web'}${this.gpsManager.imuAssistActive ? ' imu-active' : ''}" title="${sourceTitle}${this.gpsManager.imuAssistActive ? '（IMU 惯性校准辅助中）' : ''}">${isGnssSource ? 'GPS' : '网络'}</span>`;
  // 跟随模式按钮改为持久元素（见 _setupUI 的 this._gpsFollowBtn），此处只更新其状态

  // 信号质量：按等级分格信号条（格数=等级数，沿用 4 档 80/60/40 阈值），亮格=当前档
  // 连评分都算不出（从未定位）时回退 accuracy 信号条
  let signalHtml = '';
  const qInfo = this.gpsManager.signalQuality;
  if (qInfo != null) {
    const LEVELS = [{ min: 80, n: 4 }, { min: 60, n: 3 }, { min: 40, n: 2 }, { min: 0, n: 1 }];
    const lvl = LEVELS.find(l => qInfo.score >= l.min) || LEVELS[LEVELS.length - 1];
    const srcTag = qInfo.source === 'gnss' ? 'GNSS' : 'Web';
    const tip = `信号质量评分（${srcTag}${qInfo.breakdown ? '：' + qInfo.breakdown : ''}）：${qInfo.score} 分`;
    // 按 n 升序生成：从左到右 s1→s4（矮→高），亮格=当前档，与 accuracy fallback 一致
    // lvl-* 类：按当前等级给整组信号条换色（4 强绿 / 3 绿 / 2 黄 / 1 红）
    signalHtml = `<span class="gps-signal lvl-${lvl.n}" title="${tip}">` +
      [1, 2, 3, 4].map(n => `<span class="signal-bar s${n}${lvl.n >= n ? ' on' : ''}"></span>`).join('') +
      `</span>`;
  } else if (this._lastAccuracy != null) {
    let bars;
    if (this._lastAccuracy <= 10) { bars = 4; }
    else if (this._lastAccuracy <= 30) { bars = 3; }
    else if (this._lastAccuracy <= 100) { bars = 2; }
    else { bars = 1; }
    signalHtml = `<span class="gps-signal lvl-${bars}" title="精度 ±${Math.round(this._lastAccuracy)}m">` +
      `<span class="signal-bar s1${bars >= 1 ? ' on' : ''}"></span>` +
      `<span class="signal-bar s2${bars >= 2 ? ' on' : ''}"></span>` +
      `<span class="signal-bar s3${bars >= 3 ? ' on' : ''}"></span>` +
      `<span class="signal-bar s4${bars >= 4 ? ' on' : ''}"></span>` +
      `</span>`;
  }

  // 运动数据合并胶囊（VTG 风格，始终显示，缺值用 -- 占位）
  const arrows = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
  const kmh = this._lastSpeed != null ? (this._lastSpeed * 3.6).toFixed(1) : '--';
  // 海拔显示相对起点（任务B）：避免 GPS 绝对海拔 10~30m 误差误导；无基准时回退原始值
  let alt = '--';
  if (this._lastAltitude != null) {
    const rel = this._altBase != null ? this._lastAltitude - this._altBase : this._lastAltitude;
    const sign = rel > 0 ? '+' : '';
    alt = `${sign}${Math.round(rel)}m`;
  }
  const h = Number.isFinite(this._lastHeading) ? Math.round(this._lastHeading) : null;
  const arrow = h != null ? arrows[((Math.round(this._lastHeading / 45) % 8) + 8) % 8] : '↗';
  const dir = h != null ? bearingToDir(this._lastHeading) : '';
  const motionHtml = `<span class="gps-motion" title="实时运动数据">${arrow}${h != null ? h : '--'}°${dir ? ' ' + dir : ''} ${kmh}km/h · ${alt}</span>`;

  // 健康分标签（阶段3）：实时信号质量 0~100 → 护眼主色等级 + 数字药丸
  let healthPill = '';
  if (qInfo != null) {
    const hl = gpsHealthLabel(qInfo.score);
    healthPill = `<span class="gps-health ${hl.cls}" title="GPS 健康分：${qInfo.score} 分（${hl.grade}）">健康 ${qInfo.score}<i class="gps-health-grade">${hl.grade}</i></span>`;
  }
  const line2 = [sourceBadge, signalHtml, healthPill, motionHtml].filter(Boolean).join('<span class="gps-sep">│</span>');
  const line3 = this._weatherHtml ? this._weatherHtml : '';

  // C2: 只更新三个行容器，持久跟随按钮由 this._gpsFollowBtn 单独维护，避免整段重建丢点击。
  // 性能：按内容哈希 diff，内容未变不触碰 DOM（GPS 状态条每 1~2s 高频触发）
  const line1 = `<span class="${dotClass}" title="${stale ? '定位过期' : isTracking ? '持续追踪中' : '已定位'}"></span>` +
    `<span class="gps-online">已定位</span>${weakBadge} <span class="gps-elapsed">(${elapsed})</span>`;
  this._setLineHtml('_gpsLine1', this._gpsLine1, line1);
  this._setLineHtml('_gpsLine2', this._gpsLine2, line2);
  this._setLineHtml('_gpsLine3', this._gpsLine3, line3);

  if (this._gpsFollowBtn) {
    this._gpsFollowBtn.classList.toggle('active', this._followMode);
    const followText = this._followMode ? '跟随中' : '跟随';
    if (this._gpsFollowBtn.textContent !== followText) this._gpsFollowBtn.textContent = followText;
    this._gpsFollowBtn.setAttribute('aria-pressed', this._followMode ? 'true' : 'false');
  }
};

/** 内容哈希 diff：相同 HTML 不重复写 DOM（减少合成/重排） */
App.prototype._setLineHtml = function (key, el, html) {
  if (!el) return;
  if (el._htmlKey === html) return;
  el._htmlKey = html;
  el.innerHTML = html;
};

/* ── 跟随模式切换 ─────────────────────────────────── */

App.prototype._toggleFollowMode = function () {
  // 仅回放「播放中」锁定跟随按钮；回放暂停时解锁，允许自由切换地图跟随
  if (this._isReplaying && this._replayPlayer && this._replayPlayer.isPlaying) {
    Toast.show(' 回放播放中不可切换跟随模式');
    return;
  }
  if (!this.myPosition) {
    Toast.show(' 请先获取位置');
    return;
  }
  this._followMode = !this._followMode;
  if (this._followMode) {
    this.mapManager.flyTo(this.myPosition);
    Toast.show(' 地图跟随已开启');
  } else {
    Toast.show(' 地图跟随已关闭');
  }
  this._updateStatusBar(true);
};


