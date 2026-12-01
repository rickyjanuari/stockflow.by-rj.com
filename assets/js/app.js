/* RJ Motion — Stock Flow v2.1. Semua logika lokal di browser.
   Studio STAGE-FIRST: stage besar dominan di tengah + editor bawah
   yang selalu terlihat; panel alat kiri (Brief / Kode / Aset / Layer /
   Bulk) dan inspector kanan (Config + Stock Score + QA) menjadi DRAWER
   OVERLAY (default tertutup, dibuka lewat rel / topbar, tutup dengan
   Esc, X, atau klik backdrop). Tanpa stepper: tombol topbar
   "Render & Periksa" merender lalu langsung menjalankan QA; "Ekspor"
   membuka modal ekspor.
   Jujur soal batas browser: MP4 via MediaRecorder (fallback WebM bila
   video/mp4 tidak didukung), ProRes 4444 asli TIDAK bisa dibuat di
   browser — MOV Alpha di sini = WebM VP9 alpha, atau PNG SEQ untuk
   alpha 100% ke NLE. VideoEncoder VP9 alpha (alpha:'keep') diuji
   2026-11-30 di Chrome 158: isConfigSupported MENOLAK semua codec
   VP9/VP8/AVC + alpha keep, dan mp4-muxer menolak codec VP9 — jadi
   TIDAK ada jalur Turbo MOV Alpha; jalur jujur di atas dipertahankan.
   MP4 hasil browser tidak membawa metadata
   (judul/keyword) di dalam file — pakai CSV untuk bulk upload. */
(function () {
  'use strict';
  var CFG = window.RJ_CONFIG || {};
  var FREE = (CFG.FREE || {});
  var PLATFORMS = window.RJ_PLATFORM_PRESETS || {};
  var SPECS = window.RJ_STOCK_SPECS || {};
  var $ = function (id) { return document.getElementById(id); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------- state ---------------- */
  var S = {
    mode: 'canvas',
    code: '', svgCode: '', jsCode: '',
    playing: false, time: 0, lastTs: 0,
    width: 1920, height: 1080, fps: 30, duration: 15,
    bitrateMbps: 25, grain: 3, zoom: 1, padMB: 20,
    format: 'mp4', engine: 'turbo', bg: 'transparent',
    grid: { on: false, mode: 'thirds', color: '#FFFFFF', opacity: 0.4 },
    coverFormat: 'png', coverScale: 1, coverTime: 7.5,
    layers: [], assets: { image1: null, image2: null, video1: null, video2: null },
    license: 'free', rendering: false,
    step: 1, palette: 'emerald', customPalette: null, loop: 'seamless',
    platform: 'adobe', qa: null, brief: null
  };
  var BITRATES = { 720: 8, 1080: 25, 1440: 45, 2160: 80 };
  var ALLOWED_FPS = [23.98, 24, 25, 29.97, 30, 48, 50, 59.94, 60];

  /* ---------------- log ---------------- */
  var logLines = [];
  function log(msg) {
    var ts = new Date().toLocaleTimeString('id-ID', { hour12: false });
    var line = '[' + ts + '] ' + msg;
    logLines.push(line);
    var box = $('logBox');
    if (box) { box.textContent = logLines.join('\n'); box.scrollTop = box.scrollHeight; }
    if (window.console) console.log('[RJ Motion] ' + msg);
  }

  /* ---------------- lisensi ---------------- */
  function loadLicense() {
    try {
      var raw = localStorage.getItem('rjmotion_license');
      if (raw) { var d = JSON.parse(raw); if (d && d.type === 'lifetime' && d.code) { S.license = 'lifetime'; } }
    } catch (e) { /* abaikan */ }
    applyLicenseUI();
  }
  function applyLicenseUI() {
    var badge = $('licenseBadge');
    var free = S.license !== 'lifetime';
    badge.textContent = free ? 'FREE' : 'LIFETIME';
    badge.classList.toggle('lifetime', !free);
    var note = $('freeNote');
    if (free) {
      note.style.display = 'block';
      note.innerHTML = 'Mode <b>Free</b>: maks 15 detik, maks 1080p, MP4 saja, watermark di hasil render, tanpa Bulk ZIP &amp; PNG SEQ. <a href="#" id="freeUpgrade">Upgrade ke Lifetime →</a>';
      var up = $('freeUpgrade');
      if (up) up.addEventListener('click', function (e) { e.preventDefault(); openModal('modalLicense'); });
    } else { note.style.display = 'none'; }
    var sub = $('licenseSub');
    if (sub) sub.innerHTML = 'Mode saat ini: <b>' + (free ? 'FREE' : 'LIFETIME') + '</b>.';
    var price = $('licensePrice');
    if (price) price.textContent = CFG.PRICE_TEXT ? CFG.PRICE_TEXT : 'Belum diisi — pemilik studio mengisi harga di assets/js/config.js (PRICE_TEXT).';
    var contact = $('licenseContact');
    if (contact) contact.innerHTML = CFG.WHATSAPP_URL ? 'Hubungi via WhatsApp: <a href="' + CFG.WHATSAPP_URL + '" target="_blank" rel="noopener">chat penjual</a>' : 'Kontak penjual belum diisi (WHATSAPP_URL di config.js).';
  }
  function isFree() { return S.license !== 'lifetime'; }
  function enforceFreeLimits() {
    if (!isFree()) return;
    if (S.duration > (FREE.MAX_DURATION_SEC || 15)) { S.duration = FREE.MAX_DURATION_SEC || 15; $('durationRange').value = S.duration; syncConfigUI(); log('Free: durasi dibatasi ke ' + S.duration + ' detik.'); }
    if (S.height > (FREE.MAX_HEIGHT || 1080)) { setRes(1080); log('Free: resolusi dibatasi ke 1080p.'); }
    if (S.format !== 'mp4') { S.format = 'mp4'; syncFormatUI(); log('Free: format dibatasi ke MP4.'); }
  }

  /* ---------------- modal & drawer (stage-first) ---------------- */
  function openModal(id) { $(id).classList.add('open'); }
  function closeModal(id) { $(id).classList.remove('open'); }
  // Backdrop dipakai bersama drawer kiri + drawer kanan.
  function syncBackdrop() {
    var open = ($('toolcol') && $('toolcol').classList.contains('open')) ||
      ($('panelQA') && $('panelQA').classList.contains('open'));
    var bd = $('drawerBackdrop');
    if (bd) bd.classList.toggle('open', !!open);
  }
  function closeDrawers() { closeToolPanel(); closeInspector(); }
  // Peta panel alat kiri: brief | code | assets | layers | bulk.
  var TOOL_PANELS = { brief: 'panelBrief', code: 'panel-code', assets: 'panel-assets', layers: 'panel-layers', bulk: 'panel-bulk' };
  function openToolPanel(name) {
    var id = TOOL_PANELS[name]; if (!id) return;
    $$('.tool-panel').forEach(function (p) { p.classList.remove('active'); });
    var el = $(id); if (el) el.classList.add('active');
    $('toolcol').classList.add('open');
    syncBackdrop();
    $$('#rail .rail-btn[data-toolpanel]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-toolpanel') === name); });
  }
  function closeToolPanel() {
    var tc = $('toolcol'); if (tc) tc.classList.remove('open');
    $$('#rail .rail-btn[data-toolpanel]').forEach(function (b) { b.classList.remove('active'); });
    syncBackdrop();
  }
  function toggleToolPanel(name) {
    var el = $(TOOL_PANELS[name]);
    if (el && el.classList.contains('active') && $('toolcol').classList.contains('open')) closeToolPanel();
    else openToolPanel(name);
  }
  // Drawer kanan: inspector (Config + Stock Score + QA), default tertutup.
  function openInspector() {
    var qa = $('panelQA'); if (!qa) return;
    qa.classList.add('open'); syncBackdrop();
  }
  function closeInspector() {
    var qa = $('panelQA'); if (qa) qa.classList.remove('open');
    syncBackdrop();
  }
  function toggleInspector() {
    var qa = $('panelQA'); if (!qa) return;
    if (qa.classList.contains('open')) closeInspector(); else openInspector();
  }
  // setStep dipertahankan sebagai API lama (dipakai qaFixes + btnGoExport):
  // 1 = drawer Brief, 2 = drawer Kode + fokus editor, 3 = buka drawer QA
  // (inspector kanan) + sorot, 4 = buka modal Ekspor.
  function setStep(n) {
    S.step = n;
    if (n === 1) { openToolPanel('brief'); var bs = $('briefSubject'); if (bs) bs.focus(); }
    else if (n === 2) { openToolPanel('code'); var ed = $('codeEditor'); if (ed) ed.focus(); }
    else if (n === 3) { openInspector(); var qa = $('panelQA'); if (qa) { qa.classList.add('flash'); setTimeout(function () { qa.classList.remove('flash'); }, 900); } }
    else if (n === 4) { syncExportUI(); openModal('modalExport'); }
    log('Panel ' + n + ' dipilih (stage-first).');
  }
  // Drawer editor lama sudah tidak ada — editor kini strip bawah yang
  // selalu terlihat. Fungsi-fungsi ini dipertahankan sebagai alias.
  function openDrawer() { openToolPanel('code'); var ed = $('codeEditor'); if (ed) ed.focus(); }
  function closeDrawer() { closeToolPanel(); }
  function toggleDrawer() { toggleToolPanel('code'); }
  // Render & Periksa: sekali klik — render dulu, lalu jalankan QA.
  function renderAndCheck() {
    if (S.rendering) return;
    renderAll().then(function (res) {
      if (!res) { log('Render & Periksa dibatalkan (tidak ada hasil render).'); return; }
      log('Render selesai — menjalankan Stock Score…');
      runQA();
      // contact sheet dibuka otomatis setelah render, supaya 5 frame hasil bisa langsung diperiksa
      var card = document.querySelector('.stage-card');
      if (card && card.classList.contains('strip-collapsed')) {
        card.classList.remove('strip-collapsed');
        var bt = $('btnToggleStrip');
        if (bt) { bt.textContent = '▾'; bt.title = 'Lipat / tampilkan contact sheet'; }
      }
    });
  }

  /* ---------------- kompilasi kode ---------------- */
  function compileDraw(code) {
    var fn = new Function(code + '\n;return (typeof draw === "function") ? draw : null;');
    var draw = fn();
    if (!draw) throw new Error('Tidak ada fungsi draw() di kode.');
    return draw;
  }
  function compileJS(code) {
    var fn = new Function(code + '\n;return (typeof draw === "function") ? draw : (typeof render === "function" ? render : (typeof animate === "function" ? animate : null));');
    var draw = fn();
    if (!draw) throw new Error('Tidak ada fungsi draw() / render() / animate() di kode.');
    return draw;
  }
  function lintCode() {
    var badge = $('lintBadge');
    var mini = $('lintBadgeMini');
    var code = currentCode();
    var ok = true, msg = '● CLEAN';
    try {
      if (S.mode === 'canvas') compileDraw(code);
      else if (S.mode === 'js') compileJS(code);
      else if (S.mode === 'svg') new Function(code + '\n;return (typeof draw === "function") ? draw : null;')();
    } catch (e) {
      ok = false;
      msg = '✕ ' + (e.message || e);
    }
    badge.textContent = msg; badge.className = 'lint ' + (ok ? 'ok' : 'bad');
    if (mini) { mini.textContent = msg; mini.className = 'lint ' + (ok ? 'ok' : 'bad'); }
    return ok;
  }
  function currentCode() {
    if (S.mode === 'svg') return S.svgCode;
    if (S.mode === 'js') return S.jsCode;
    return S.code;
  }
  function setCurrentCode(v) {
    if (S.mode === 'svg') S.svgCode = v;
    else if (S.mode === 'js') S.jsCode = v;
    else S.code = v;
  }

  /* ---------------- canvas & render frame ---------------- */
  var preview = $('previewCanvas'), pctx = preview.getContext('2d');
  var gridCv = $('gridCanvas'), gctx = gridCv.getContext('2d');
  var noiseCv = null;
  function makeNoise() {
    noiseCv = document.createElement('canvas'); noiseCv.width = 128; noiseCv.height = 128;
    var nctx = noiseCv.getContext('2d');
    var img = nctx.createImageData(128, 128);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = Math.floor(Math.random() * 255);
      img.data[i] = v; img.data[i + 1] = v; img.data[i + 2] = v; img.data[i + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
  }
  makeNoise();

  function bgFill(ctx, w, h) {
    if (S.bg === 'dark') { ctx.fillStyle = '#0A0D14'; ctx.fillRect(0, 0, w, h); }
    else if (S.bg === 'green') { ctx.fillStyle = '#00B140'; ctx.fillRect(0, 0, w, h); }
    else if (S.bg === 'blue') { ctx.fillStyle = '#0B3D91'; ctx.fillRect(0, 0, w, h); }
    else { ctx.clearRect(0, 0, w, h); } // transparan / checker: biarkan alpha
  }

  function drawLayers(ctx, w, h) {
    S.layers.forEach(function (L) {
      ctx.save();
      ctx.globalAlpha = (L.opacity == null ? 1 : L.opacity);
      if (L.type === 'text') {
        ctx.font = 'bold ' + (L.size || 64) + 'px sans-serif';
        ctx.fillStyle = L.color || '#FFFFFF';
        ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(L.text || 'Teks', L.x || 0, L.y || 0);
      } else if (L.type === 'shape') {
        ctx.fillStyle = L.color || '#C6F135';
        if (L.shape === 'circle') { ctx.beginPath(); ctx.arc((L.x || 0) + (L.w || 100) / 2, (L.y || 0) + (L.h || 100) / 2, (L.w || 100) / 2, 0, Math.PI * 2); ctx.fill(); }
        else { ctx.fillRect(L.x || 0, L.y || 0, L.w || 100, L.h || 100); }
      } else if (L.type === 'image') {
        var el = assetElement(L.assetSlot || 'image1');
        if (el) ctx.drawImage(el, L.x || 0, L.y || 0, L.w || 200, L.h || 200);
      }
      ctx.restore();
    });
  }
  function applyGrain(ctx, w, h) {
    if (!S.grain || S.format === 'mov') return; // grain nonaktif untuk MOV Alpha
    var pat = ctx.createPattern(noiseCv, 'repeat');
    ctx.save(); ctx.globalAlpha = S.grain / 100 * 0.5; ctx.fillStyle = pat; ctx.fillRect(0, 0, w, h); ctx.restore();
  }
  function applyWatermark(ctx, w, h, small) {
    if (!isFree()) return;
    var fs = small ? Math.max(11, w * 0.014) : Math.max(18, w * 0.02);
    ctx.save();
    ctx.font = 'bold ' + fs + 'px sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4;
    ctx.fillText(FREE.WATERMARK_TEXT || 'MOTION BY RJ — FREE', w - w * 0.02, h - h * 0.02);
    ctx.restore();
  }

  var svgCache = { url: null };
  function drawSVGToCanvas(ctx, w, h, t) {
    var frame = Math.floor(t * S.fps);
    var progress = (t % S.duration) / S.duration;
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('xmlns', svgNS);
    svg.setAttribute('width', w); svg.setAttribute('height', h);
    svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    var fn = new Function(S.svgCode + '\n;return (typeof draw === "function") ? draw : null;')();
    if (!fn) throw new Error('SVG: tidak ada fungsi draw(svg, width, height, frame, progress).');
    fn(svg, w, h, frame, progress);
    var str = new XMLSerializer().serializeToString(svg);
    if (svgCache.url) URL.revokeObjectURL(svgCache.url);
    var blob = new Blob([str], { type: 'image/svg+xml;charset=utf-8' });
    svgCache.url = URL.createObjectURL(blob);
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.onload = function () { ctx.drawImage(img, 0, 0, w, h); resolve(); };
      img.onerror = function () { reject(new Error('Gagal rasterisasi SVG.')); };
      img.src = svgCache.url;
    });
  }

  var compiledDraw = null, compiledErr = null;
  function renderFrame(ctx, w, h, t) {
    bgFill(ctx, w, h);
    if (S.mode === 'visual') {
      drawLayers(ctx, w, h);
    } else if (S.mode === 'svg') {
      return drawSVGToCanvas(ctx, w, h, t).then(function () { finishFrame(ctx, w, h); });
    } else {
      if (!compiledDraw) {
        try { compiledDraw = (S.mode === 'js') ? compileJS(S.jsCode) : compileDraw(S.code); compiledErr = null; }
        catch (e) { compiledErr = e; throw e; }
      }
      ctx.save();
      try { compiledDraw(ctx, t, w, h); } finally { ctx.restore(); }
      drawLayers(ctx, w, h);
    }
    finishFrame(ctx, w, h);
    return Promise.resolve();
  }
  function finishFrame(ctx, w, h) {
    applyGrain(ctx, w, h);
    applyWatermark(ctx, w, h, false);
  }

  /* ---------------- preview loop ---------------- */
  var rafId = null;
  function loop(ts) {
    rafId = requestAnimationFrame(loop);
    if (!S.playing) return;
    if (!S.lastTs) S.lastTs = ts;
    var dt = (ts - S.lastTs) / 1000; S.lastTs = ts;
    S.time += dt;
    if (S.time >= S.duration) { S.time = 0; }
    drawPreview();
    syncSeek();
  }
  function drawPreview() {
    var w = preview.width, h = preview.height;
    pctx.save();
    pctx.clearRect(0, 0, w, h);
    try {
      if (S.mode === 'svg') {
        renderFrame(pctx, w, h, S.time).catch(function (e) { showFrameError(e); });
      } else {
        renderFrame(pctx, w, h, S.time);
      }
    } catch (e) { showFrameError(e); }
    pctx.restore();
    drawGridOverlay();
  }
  var lastFrameErr = '';
  function showFrameError(e) {
    var msg = String((e && e.message) || e);
    if (msg === lastFrameErr) return;
    lastFrameErr = msg;
    log('Preview error: ' + msg);
  }
  function syncSeek() {
    var sb = $('seekBar');
    sb.max = S.duration; sb.value = S.time;
    $('timeLabel').textContent = S.time.toFixed(2) + 's / ' + S.duration.toFixed(2) + 's';
  }
  function setPlaying(on) {
    S.playing = on; S.lastTs = 0;
    $('btnPlay').textContent = on ? '⏸ Jeda' : '▶ Putar';
    if (on && !rafId) rafId = requestAnimationFrame(loop);
  }

  /* ---------------- grid overlay ---------------- */
  function drawGridOverlay() {
    var w = gridCv.width, h = gridCv.height;
    gctx.clearRect(0, 0, w, h);
    if (!S.grid.on) { gridCv.style.display = 'none'; return; }
    gridCv.style.display = 'block';
    gctx.save();
    gctx.strokeStyle = S.grid.color; gctx.globalAlpha = S.grid.opacity; gctx.lineWidth = Math.max(1, w / 1280);
    var m = S.grid.mode;
    function v(x) { gctx.beginPath(); gctx.moveTo(x, 0); gctx.lineTo(x, h); gctx.stroke(); }
    function hz(y) { gctx.beginPath(); gctx.moveTo(0, y); gctx.lineTo(w, y); gctx.stroke(); }
    function diag() { gctx.beginPath(); gctx.moveTo(0, 0); gctx.lineTo(w, h); gctx.moveTo(w, 0); gctx.lineTo(0, h); gctx.stroke(); }
    var phi = 0.618;
    if (m === 'thirds' || m === 'thirds-cross') { v(w / 3); v(2 * w / 3); hz(h / 3); hz(2 * h / 3); }
    if (m === 'golden') { v(w * phi); v(w * (1 - phi)); hz(h * phi); hz(h * (1 - phi)); }
    if (m === 'cross' || m === 'thirds-cross') { v(w / 2); hz(h / 2); }
    if (m === 'full') { for (var i = 1; i < 6; i++) { v(w * i / 6); hz(h * i / 6); } }
    if (m === 'diagonal') diag();
    gctx.restore();
  }

  /* ---------------- ukuran & config UI ---------------- */
  function dimsFor(height, ratio) {
    var r = ratio === '9:16' ? 9 / 16 : ratio === '1:1' ? 1 : 16 / 9;
    var w = Math.round(height * r), h = height;
    if (ratio === '9:16') { w = Math.round(height * 9 / 16); h = height; }
    return { w: w, h: h };
  }
  function activeRatio() {
    var b = document.querySelector('#ratioSeg button.active');
    return b ? b.getAttribute('data-ratio') : '16:9';
  }
  function setRes(height) {
    S.height = height; S.bitrateMbps = BITRATES[height] || 25;
    var d = dimsFor(height, activeRatio());
    S.width = d.w; S.height = d.h;
    preview.width = Math.min(d.w, 1280); preview.height = Math.round(preview.width * d.h / d.w);
    gridCv.width = preview.width; gridCv.height = preview.height;
    $('vpMeta').textContent = d.w + '×' + d.h;
    $('sizeOut').textContent = d.w + ' × ' + d.h;
    $('bitrateOut').textContent = S.bitrateMbps + ' Mbps';
    $('frameOut').textContent = (S.fps * S.duration) + ' frame';
    drawPreview();
  }
  function syncConfigUI() {
    $('durLabel').textContent = S.duration + ' detik';
    $('grainLabel').textContent = S.grain + '%';
    $('zoomLabel').textContent = S.zoom.toFixed(2) + '×';
    $('padLabel').textContent = S.padMB + ' MB';
    $('frameOut').textContent = (S.fps * S.duration) + ' frame';
    preview.style.width = Math.min(200, S.zoom * 100) + '%';
    syncSeek();
  }
  function syncFormatUI() {
    $$('#formatSeg button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-format') === S.format); });
    var desc = { mov: 'MOV Alpha: WebM transparan VP9 alpha via MediaRecorder (bukan ProRes 4444 — ProRes tidak bisa dibuat murni di browser). VideoEncoder VP9 alpha (Turbo) diuji tidak didukung Chrome 158 (2026-11-30), dan mp4-muxer menolak VP9. Untuk alpha 100% pakai PNG SEQ.', mp4: 'MP4 via MediaRecorder di browser (fallback WebM bila video/mp4 tidak didukung).', pngseq: 'PNG Sequence: semua frame jadi PNG transparan, dikemas ZIP (butuh JSZip CDN).' };
    $('formatDesc').textContent = desc[S.format] || '';
  }

  /* ---------------- assets ---------------- */
  var ASSET_DEFS = [
    { key: 'image1', label: 'IMAGE 1', accept: 'image/*' },
    { key: 'image2', label: 'IMAGE 2', accept: 'image/*' },
    { key: 'video1', label: 'VIDEO 1', accept: 'video/*' },
    { key: 'video2', label: 'VIDEO 2', accept: 'video/*' }
  ];
  function assetElement(key) {
    var a = S.assets[key];
    return a ? a.el : null;
  }
  function buildAssetSlots() {
    var wrap = $('assetSlots'); wrap.innerHTML = '';
    ASSET_DEFS.forEach(function (def) {
      var div = document.createElement('div'); div.className = 'asset-slot';
      div.innerHTML = '<div class="row"><span class="name">' + def.label + '</span>' +
        '<span class="status" id="st-' + def.key + '">kosong</span>' +
        '<span style="flex:1"></span>' +
        '<label class="btn small" style="margin:0">Upload<input type="file" accept="' + def.accept + '" data-asset="' + def.key + '" style="display:none"></label>' +
        '<button class="btn small danger" data-clear-asset="' + def.key + '">Hapus</button></div>' +
        '<div id="pv-' + def.key + '"></div>';
      wrap.appendChild(div);
    });
    $$('input[data-asset]', wrap).forEach(function (inp) {
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0]; if (!f) return;
        var key = inp.getAttribute('data-asset');
        var url = URL.createObjectURL(f);
        var isVideo = f.type.indexOf('video') === 0;
        var el = isVideo ? document.createElement('video') : new Image();
        el.src = url;
        if (isVideo) { el.muted = true; el.loop = true; el.playsInline = true; el.play().catch(function () {}); }
        el.onload = el.onloadeddata = function () { refreshAssetSlot(key); };
        S.assets[key] = { el: el, name: f.name, url: url, type: f.type };
        window.MOTION_ASSETS[key] = el;
        refreshAssetSlot(key);
        log('Asset ' + key.toUpperCase() + ' dimuat: ' + f.name + ' (hanya di browser, hilang setelah refresh).');
      });
    });
    $$('[data-clear-asset]', wrap).forEach(function (b) {
      b.addEventListener('click', function () {
        var key = b.getAttribute('data-clear-asset');
        S.assets[key] = null; window.MOTION_ASSETS[key] = null;
        refreshAssetSlot(key); log('Asset ' + key.toUpperCase() + ' dihapus.');
      });
    });
  }
  function refreshAssetSlot(key) {
    var st = $('st-' + key), pv = $('pv-' + key);
    if (!st) return;
    var a = S.assets[key];
    if (!a) { st.textContent = 'kosong'; pv.innerHTML = ''; return; }
    st.textContent = a.name;
    pv.innerHTML = '';
    var clone = a.el.tagName === 'VIDEO' ? document.createElement('video') : new Image();
    clone.src = a.url; clone.controls = false;
    if (clone.tagName === 'VIDEO') { clone.muted = true; clone.loop = true; clone.play().catch(function () {}); }
    pv.appendChild(clone);
  }
  window.MOTION_ASSETS = { image1: null, image2: null, video1: null, video2: null };
  function loadSampleAssets() {
    function makeImg(w, h, painter) {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      painter(c.getContext('2d'), w, h);
      var img = new Image(); img.src = c.toDataURL('image/png');
      return img;
    }
    var sun = makeImg(600, 600, function (x, w, h) {
      var g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#FFD166'); g.addColorStop(0.6, '#F97316'); g.addColorStop(1, '#7A2E1D');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      x.fillStyle = '#FFF3CF'; x.beginPath(); x.arc(w / 2, h * 0.42, 110, 0, Math.PI * 2); x.fill();
      x.fillStyle = 'rgba(20,24,31,0.85)';
      for (var i = 0; i < 5; i++) x.fillRect(40 + i * 110, h * 0.68 + (i % 2) * 30, 70, 200);
    });
    var stripes = makeImg(600, 600, function (x, w, h) {
      x.fillStyle = '#12181F'; x.fillRect(0, 0, w, h);
      var cols = ['#C6F135', '#0E7C6B', '#FFD166', '#F2F5F7'];
      for (var i = 0; i < 12; i++) { x.fillStyle = cols[i % 4]; x.save(); x.translate(w / 2, h / 2); x.rotate(i * Math.PI / 6); x.fillRect(-8, -400, 16, 800); x.restore(); }
      x.fillStyle = '#12181F'; x.beginPath(); x.arc(w / 2, h / 2, 120, 0, Math.PI * 2); x.fill();
    });
    S.assets.image1 = { el: sun, name: 'contoh-matahari.png', url: sun.src, type: 'image/png' };
    S.assets.image2 = { el: stripes, name: 'contoh-pola.png', url: stripes.src, type: 'image/png' };
    window.MOTION_ASSETS.image1 = sun; window.MOTION_ASSETS.image2 = stripes;
    refreshAssetSlot('image1'); refreshAssetSlot('image2');
    log('Contoh assets dimuat (dibuat via canvas, tanpa file eksternal): IMAGE 1 & IMAGE 2.');
  }

  /* ---------------- visual layers ---------------- */
  function layerDefaults(type) {
    if (type === 'text') return { id: Date.now(), type: 'text', text: 'Teks Baru', x: 60, y: 60, size: 64, color: '#FFFFFF', opacity: 1 };
    if (type === 'shape') return { id: Date.now(), type: 'shape', shape: 'rect', x: 80, y: 80, w: 200, h: 200, color: '#C6F135', opacity: 1 };
    return { id: Date.now(), type: 'image', assetSlot: 'image1', x: 80, y: 80, w: 300, h: 300, opacity: 1 };
  }
  function renderLayerList() {
    var host = $('layerList');
    if (!host) return;
    host.innerHTML = '';
    if (!S.layers.length) { host.innerHTML = '<div class="desc">Belum ada layer. Tambah layer di bawah — layer digambar di atas canvas preview.</div>'; }
    S.layers.forEach(function (L, idx) {
      var div = document.createElement('div'); div.className = 'layer-row';
      var title = L.type === 'text' ? 'Teks' : L.type === 'shape' ? 'Bentuk' : 'Gambar';
      var inner = '<div class="lr-head"><span>#' + (idx + 1) + ' ' + title + '</span><button class="btn small danger" data-del-layer="' + L.id + '">Hapus</button></div><div class="grid4">';
      if (L.type === 'text') inner += fld(L, 'text', 'Teks', 'text') + fld(L, 'size', 'Ukuran font', 'number') + fld(L, 'color', 'Warna', 'text');
      if (L.type === 'shape') inner += fld(L, 'shape', 'Bentuk (rect/circle)', 'text') + fld(L, 'color', 'Warna', 'text');
      if (L.type === 'image') inner += fld(L, 'assetSlot', 'Slot (image1/image2)', 'text');
      inner += fld(L, 'x', 'X', 'number') + fld(L, 'y', 'Y', 'number');
      if (L.type !== 'text') inner += fld(L, 'w', 'Lebar', 'number') + fld(L, 'h', 'Tinggi', 'number');
      inner += fld(L, 'opacity', 'Opacity 0–1', 'number');
      inner += '</div>';
      div.innerHTML = inner;
      host.appendChild(div);
    });
    $$('[data-del-layer]', host).forEach(function (b) {
      b.addEventListener('click', function () {
        S.layers = S.layers.filter(function (L) { return String(L.id) !== b.getAttribute('data-del-layer'); });
        renderLayerList(); drawPreview();
      });
    });
    $$('input[data-layer]', host).forEach(function (inp) {
      inp.addEventListener('input', function () {
        var L = S.layers.find(function (x) { return String(x.id) === inp.getAttribute('data-layer'); });
        if (!L) return;
        var k = inp.getAttribute('data-key');
        L[k] = inp.type === 'number' ? parseFloat(inp.value) || 0 : inp.value;
        drawPreview();
      });
    });
    function fld(L, key, label, type) {
      return '<label>' + label + '<input type="' + type + '" data-layer="' + L.id + '" data-key="' + key + '" value="' + (L[key] == null ? '' : L[key]) + '"></label>';
    }
  }

  // Jalur fallback terakhir yang dipakai render ('' bila tidak ada
  // fallback) — ditampilkan juga di #renderStatus, bukan hanya di Log.
  var lastFallbackNote = '';
  // Saat Bulk render, unduhan per file dimatikan — blob dikumpulkan
  // ke ZIP, bukan diunduh satu per satu.
  var suppressDownload = false;

  /* ---------------- download helper ---------------- */
  function downloadBlob(blob, filename) {
    if (suppressDownload) return; // Bulk: blob masuk ZIP, bukan diunduh
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename; document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1000);
  }
  function padBlob(blob, targetMB) {
    var target = targetMB * 1024 * 1024;
    if (blob.size >= target) return Promise.resolve(blob);
    var need = target - blob.size;
    var zeros = new Uint8Array(Math.min(need, 16 * 1024 * 1024));
    var parts = [blob];
    var left = need;
    while (left > 0) { var n = Math.min(left, zeros.length); parts.push(new Blob([zeros.slice(0, n)])); left -= n; }
    log('Padding: +' + (need / 1048576).toFixed(1) + ' MB byte nol di akhir file (target minimal ' + targetMB + ' MB).');
    return Promise.resolve(new Blob(parts, { type: blob.type }));
  }
  function setRenderProgress(p, msg) {
    $('renderProgressWrap').style.display = 'block';
    $('renderProgress').style.width = Math.round(p * 100) + '%';
    if (msg) $('renderStatus').textContent = msg;
    // Status render juga tampil di strip editor (modal Ekspor tertutup
    // saat Render & Periksa dari topbar).
    var mini = $('editorStatus');
    if (mini) mini.textContent = msg || '';
  }

  /* ---------------- render / export ---------------- */
  function pickMime(preferred) {
    if (!window.MediaRecorder) return null;
    for (var i = 0; i < preferred.length; i++) {
      if (MediaRecorder.isTypeSupported(preferred[i])) return preferred[i];
    }
    return '';
  }
  function renderAll(opts) {
    if (S.rendering) return Promise.resolve(null);
    enforceFreeLimits();
    if (!lintCode()) { log('Render dibatalkan: kode belum CLEAN. Perbaiki error sintaks dulu.'); alert('Kode belum CLEAN — perbaiki error sintaks di editor dulu.'); return Promise.resolve(null); }
    if (S.format === 'pngseq' && isFree()) { log('PNG SEQ hanya untuk Lifetime.'); alert('PNG SEQ hanya tersedia di lisensi Lifetime.'); return Promise.resolve(null); }
    if (typeof JSZip === 'undefined' && S.format === 'pngseq') { log('JSZip CDN tidak terjangkau — PNG SEQ tidak bisa dibuat. Cek koneksi internet.'); alert('JSZip (CDN) tidak terjangkau. PNG SEQ butuh koneksi internet ke cdn.jsdelivr.net.'); return Promise.resolve(null); }
    S.rendering = true; compiledDraw = null; lastFrameErr = ''; lastFallbackNote = '';
    // opts.baseName: Bulk memakai slug nama file .txt; opts.quiet:
    // Bulk mematikan unduhan per file (blob dikumpulkan ke ZIP).
    var quiet = !!(opts && opts.quiet);
    if (quiet) suppressDownload = true;
    var total = S.fps * S.duration;
    var off = document.createElement('canvas'); off.width = S.width; off.height = S.height;
    var octx = off.getContext('2d', S.format === 'mov' ? { alpha: true } : undefined);
    var started = Date.now();
    var baseName = (opts && opts.baseName) || currentFilenameBase();
    log('Render mulai: ' + S.width + '×' + S.height + ' · ' + S.fps + ' fps · ' + S.duration + ' dtk · ' + total + ' frame · ' + S.format.toUpperCase() + ' · engine ' + S.engine.toUpperCase() + '.');
    setRenderProgress(0, 'Menyiapkan render…');
    var p;
    if (S.format === 'pngseq') { p = renderPNGSeq(off, octx, total, baseName); }
    else if (S.engine === 'turbo' && S.format === 'mp4' && (S.mode === 'canvas' || S.mode === 'js')) { p = renderTurboOrFallback(off, octx, total, baseName); }
    else {
      if (S.engine === 'turbo') log('Turbo WebCodecs hanya untuk mode CANVAS/KODE JS + format MP4 — mode/format ini memakai MediaRecorder real-time.');
      p = renderVideo(off, octx, total, baseName);
    }
    return p.finally(function () {
      S.rendering = false;
      if (quiet) suppressDownload = false;
      log('Render selesai dalam ' + ((Date.now() - started) / 1000).toFixed(1) + ' detik.');
    });
  }
  function renderPNGSeq(off, octx, total, baseName) {
    var zip = new JSZip();
    var chain = Promise.resolve();
    for (var i = 0; i < total; i++) {
      (function (i) {
        chain = chain.then(function () {
          return renderFrame(octx, S.width, S.height, i / S.fps).then(function () {
            return new Promise(function (res) { off.toBlob(function (b) { zip.file('frame_' + String(i + 1).padStart(4, '0') + '.png', b); res(); }, 'image/png'); });
          }).then(function () { setRenderProgress((i + 1) / total, 'PNG frame ' + (i + 1) + '/' + total); });
        });
      })(i);
    }
    return chain.then(function () { return zip.generateAsync({ type: 'blob' }); })
      .then(function (blob) { return padBlob(blob, S.padMB); })
      .then(function (blob) {
        downloadBlob(blob, baseName + '-pngseq.zip');
        log('PNG SEQ ZIP diunduh (' + (blob.size / 1048576).toFixed(1) + ' MB, ' + total + ' frame PNG transparan).');
        setRenderProgress(1, 'Selesai — PNG SEQ ZIP terunduh.');
        return blob;
      })
      .catch(function (e) { log('Render PNG SEQ gagal: ' + e.message); alert('Render PNG SEQ gagal: ' + e.message); return null; });
  }
  /* ---------------- TURBO GPU (WebCodecs) ----------------
     Arsitektur: draw() dievaluasi di Web Worker (OffscreenCanvas),
     tiap frame di-encode VideoEncoder dengan timestamp EKSPLISIT
     i/fps, lalu di-mux jadi MP4 dengan mp4-muxer (CDN) di main thread.
     Karena timestamp ditentukan nomor frame, Turbo lebih cepat dari
     real-time TANPA mengubah kecepatan video. Bila worker gagal,
     dicoba VideoEncoder di main thread (tetap WebCodecs, timestamp
     eksplisit); bila WebCodecs tidak tersedia, fallback ke COMPAT
     (MediaRecorder real-time). Tidak pernah diam-diam MediaRecorder
     sambil mengklaim WebCodecs: log selalu menulis jalur yang dipakai. */
  var TURBO_WORKER_CODE = `
self.onmessage = async function (e) {
  var cfg = e.data;
  try {
    if (typeof VideoEncoder === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof VideoFrame === 'undefined') {
      self.postMessage({ type: 'error', message: 'WebCodecs/OffscreenCanvas tidak tersedia di worker.' });
      return;
    }
    var codecs = ['avc1.640033', 'avc1.640028', 'avc1.4d0032', 'avc1.42001E', 'avc1.420028'];
    var chosen = null;
    for (var ci = 0; ci < codecs.length; ci++) {
      try {
        var sup = await VideoEncoder.isConfigSupported({ codec: codecs[ci], width: cfg.width, height: cfg.height, bitrate: cfg.bitrateMbps * 1000000, framerate: cfg.fps });
        if (sup.supported) { chosen = codecs[ci]; break; }
      } catch (err) {}
    }
    if (!chosen) { self.postMessage({ type: 'error', message: 'Tidak ada codec AVC yang didukung VideoEncoder.' }); return; }
    var drawFn = null;
    try {
      var fn = new Function(cfg.code + '\\n;return (typeof draw === "function") ? draw : (typeof render === "function" ? render : (typeof animate === "function" ? animate : null));');
      drawFn = fn();
    } catch (err) { self.postMessage({ type: 'error', message: 'Kompilasi draw() gagal: ' + err.message }); return; }
    if (!drawFn) { self.postMessage({ type: 'error', message: 'Tidak ada fungsi draw() di kode.' }); return; }
    var canvas = new OffscreenCanvas(cfg.width, cfg.height);
    var ctx = canvas.getContext('2d');
    var noiseCv = new OffscreenCanvas(128, 128);
    var nctx = noiseCv.getContext('2d');
    var img = nctx.createImageData(128, 128);
    for (var p = 0; p < img.data.length; p += 4) {
      var v = Math.floor(Math.random() * 255);
      img.data[p] = v; img.data[p + 1] = v; img.data[p + 2] = v; img.data[p + 3] = 255;
    }
    nctx.putImageData(img, 0, 0);
    var encoder = new VideoEncoder({
      output: function (chunk, meta) {
        var buf = new ArrayBuffer(chunk.byteLength);
        chunk.copyTo(buf);
        var msg = { type: 'chunk', data: buf, chunkType: chunk.type, timestamp: chunk.timestamp, duration: chunk.duration, meta: null };
        var transfers = [buf];
        if (meta && meta.decoderConfig && meta.decoderConfig.description) {
          var descBuf = meta.decoderConfig.description.slice(0);
          msg.meta = { decoderConfig: { codec: meta.decoderConfig.codec, description: descBuf } };
          transfers.push(descBuf);
        }
        self.postMessage(msg, transfers);
      },
      error: function (err) { self.postMessage({ type: 'error', message: 'VideoEncoder error: ' + (err && err.message ? err.message : err) }); }
    });
    encoder.configure({ codec: chosen, width: cfg.width, height: cfg.height, bitrate: cfg.bitrateMbps * 1000000, framerate: cfg.fps });
    self.postMessage({ type: 'codec', codec: chosen });
    var frameDurUs = Math.round(1000000 / cfg.fps);
    for (var i = 0; i < cfg.total; i++) {
      var t = i / cfg.fps;
      if (cfg.bg === 'dark') { ctx.fillStyle = '#0A0D14'; ctx.fillRect(0, 0, cfg.width, cfg.height); }
      else if (cfg.bg === 'green') { ctx.fillStyle = '#00B140'; ctx.fillRect(0, 0, cfg.width, cfg.height); }
      else if (cfg.bg === 'blue') { ctx.fillStyle = '#0B3D91'; ctx.fillRect(0, 0, cfg.width, cfg.height); }
      else { ctx.clearRect(0, 0, cfg.width, cfg.height); }
      ctx.save();
      try { drawFn(ctx, t, cfg.width, cfg.height); } finally { ctx.restore(); }
      // Visual Layer teks/bentuk (cerminan drawLayers() di main thread).
      // Layer gambar tidak sampai sini — sudah difallback ke MediaRecorder.
      if (cfg.layers) {
        for (var li = 0; li < cfg.layers.length; li++) {
          var L = cfg.layers[li];
          ctx.save();
          ctx.globalAlpha = (L.opacity == null ? 1 : L.opacity);
          if (L.type === 'text') {
            ctx.font = 'bold ' + (L.size || 64) + 'px sans-serif';
            ctx.fillStyle = L.color || '#FFFFFF';
            ctx.textAlign = 'left'; ctx.textBaseline = 'top';
            ctx.fillText(L.text || 'Teks', L.x || 0, L.y || 0);
          } else if (L.type === 'shape') {
            ctx.fillStyle = L.color || '#C6F135';
            if (L.shape === 'circle') { ctx.beginPath(); ctx.arc((L.x || 0) + (L.w || 100) / 2, (L.y || 0) + (L.h || 100) / 2, (L.w || 100) / 2, 0, Math.PI * 2); ctx.fill(); }
            else { ctx.fillRect(L.x || 0, L.y || 0, L.w || 100, L.h || 100); }
          }
          ctx.restore();
        }
      }
      if (cfg.grain) {
        var pat = ctx.createPattern(noiseCv, 'repeat');
        ctx.save(); ctx.globalAlpha = cfg.grain / 100 * 0.5; ctx.fillStyle = pat; ctx.fillRect(0, 0, cfg.width, cfg.height); ctx.restore();
      }
      if (cfg.watermarkText) {
        var fs = Math.max(18, cfg.width * 0.02);
        ctx.save();
        ctx.font = 'bold ' + fs + 'px sans-serif';
        ctx.textAlign = 'right'; ctx.textBaseline = 'bottom';
        ctx.fillStyle = 'rgba(255,255,255,0.75)';
        ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 4;
        ctx.fillText(cfg.watermarkText, cfg.width - cfg.width * 0.02, cfg.height - cfg.height * 0.02);
        ctx.restore();
      }
      var frame = new VideoFrame(canvas, { timestamp: i * frameDurUs, duration: frameDurUs });
      encoder.encode(frame, { keyFrame: (i % 60 === 0) });
      frame.close();
      if (encoder.encodeQueueSize > 20) { await new Promise(function (r) { setTimeout(r, 10); }); }
      if (i % 10 === 0 || i === cfg.total - 1) self.postMessage({ type: 'progress', i: i + 1, total: cfg.total });
    }
    await encoder.flush();
    encoder.close();
    self.postMessage({ type: 'done' });
  } catch (err) {
    self.postMessage({ type: 'error', message: String(err && err.message ? err.message : err) });
  }
};
`;
  function createMp4Muxer() {
    if (typeof Mp4Muxer === 'undefined') throw new Error('mp4-muxer CDN tidak terjangkau');
    return new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: S.width, height: S.height }, fastStart: 'in-memory' });
  }
  function turboUsesDom(code) {
    return /MOTION_ASSETS|document\.|new\s+Image|HTMLImageElement|createElement|getElementById|querySelector/.test(code || '');
  }
  function renderTurboOrFallback(off, octx, total, baseName) {
    var code = (S.mode === 'js') ? S.jsCode : S.code;
    // Layer TEKS/BENTUK ikut dirender di Turbo Worker (dikirim
    // ter-serialisasi, digambar setelah draw() tiap frame). Layer
    // GAMBAR butuh aset DOM — tetap fallback ke MediaRecorder.
    if (S.layers && S.layers.length && S.layers.some(function (L) { return L.type === 'image'; })) {
      lastFallbackNote = 'Ada layer GAMBAR aktif (butuh aset/DOM) — Turbo dilewati, memakai MediaRecorder real-time.';
      log('Turbo WebCodecs dilewati: ' + lastFallbackNote);
      setRenderProgress(0, lastFallbackNote);
      return renderVideo(off, octx, total, baseName);
    }
    if (turboUsesDom(code)) {
      lastFallbackNote = 'Kode memakai DOM/aset (document/Image/MOTION_ASSETS) yang tidak tersedia di worker — memakai MediaRecorder real-time.';
      log('Turbo WebCodecs dilewati: ' + lastFallbackNote);
      setRenderProgress(0, lastFallbackNote);
      return renderVideo(off, octx, total, baseName);
    }
    if (typeof VideoEncoder === 'undefined' || typeof Mp4Muxer === 'undefined') {
      lastFallbackNote = 'Turbo WebCodecs tidak tersedia (' + (typeof VideoEncoder === 'undefined' ? 'VideoEncoder tidak didukung browser ini' : 'mp4-muxer CDN tidak terjangkau') + ') — memakai COMPAT MediaRecorder real-time.';
      log(lastFallbackNote);
      setRenderProgress(0, lastFallbackNote);
      alert('Turbo WebCodecs tidak tersedia di browser ini — memakai COMPAT (MediaRecorder real-time).');
      return renderVideo(off, octx, total, baseName);
    }
    var started = Date.now();
    return renderTurboWorker(total, baseName).catch(function (e1) {
      lastFallbackNote = 'Turbo WebCodecs Worker gagal (' + (e1 && e1.message ? e1.message : e1) + ') — mencoba VideoEncoder di main thread.';
      log(lastFallbackNote);
      setRenderProgress(0, lastFallbackNote);
      return renderTurboMainThread(off, octx, total, baseName);
    }).catch(function (e2) {
      lastFallbackNote = 'Turbo WebCodecs main-thread gagal (' + (e2 && e2.message ? e2.message : e2) + ') — memakai COMPAT MediaRecorder real-time.';
      log(lastFallbackNote);
      setRenderProgress(0, lastFallbackNote);
      alert('Turbo WebCodecs gagal (' + (e2 && e2.message ? e2.message : e2) + ') — memakai COMPAT (MediaRecorder real-time).');
      return renderVideo(off, octx, total, baseName);
    }).then(function (res) {
      if (res && res.blob) {
        var wallSec = (Date.now() - started) / 1000;
        log('Turbo ' + res.path + ': codec ' + res.codec + ', wall ' + wallSec.toFixed(2) + ' dtk untuk video ' + S.duration + ' dtk' + (wallSec < S.duration ? ' (lebih cepat ' + (S.duration - wallSec).toFixed(1) + ' dtk dari real-time).' : ' (real-time).'));
      }
      return res;
    });
  }
  function renderTurboWorker(total, baseName) {
    return new Promise(function (resolve, reject) {
      var url = null, worker = null, muxer = null, codecUsed = '', finished = false;
      try {
        url = URL.createObjectURL(new Blob([TURBO_WORKER_CODE], { type: 'text/javascript' }));
        worker = new Worker(url);
        muxer = createMp4Muxer();
      } catch (e) { if (worker) { try { worker.terminate(); } catch (err) {} } if (url) URL.revokeObjectURL(url); reject(e); return; }
      var timer = setTimeout(function () {
        if (finished) return; finished = true;
        try { worker.terminate(); } catch (e) {}
        URL.revokeObjectURL(url);
        reject(new Error('Worker timeout 180 dtk'));
      }, 180000);
      function fail(e) {
        if (finished) return; finished = true; clearTimeout(timer);
        try { worker.terminate(); } catch (err) {}
        URL.revokeObjectURL(url);
        reject(e);
      }
      worker.onmessage = function (ev) {
        var m = ev.data || {};
        if (m.type === 'codec') { codecUsed = m.codec; log('Turbo WebCodecs Worker: codec ' + codecUsed + ' didukung.'); }
        else if (m.type === 'progress') { setRenderProgress(m.i / m.total, 'Turbo frame ' + m.i + '/' + m.total); }
        else if (m.type === 'chunk') {
          try {
            var meta = null;
            if (m.meta && m.meta.decoderConfig) meta = { decoderConfig: { codec: m.meta.decoderConfig.codec, description: new Uint8Array(m.meta.decoderConfig.description) } };
            muxer.addVideoChunkRaw(new Uint8Array(m.data), m.chunkType, m.timestamp, m.duration, meta);
          } catch (e) { fail(e); }
        }
        else if (m.type === 'done') {
          if (finished) return; finished = true; clearTimeout(timer);
          try { worker.terminate(); } catch (e) {}
          URL.revokeObjectURL(url);
          try {
            muxer.finalize();
            var mp4 = new Blob([muxer.target.buffer], { type: 'video/mp4' });
            padBlob(mp4, S.padMB).then(function (padded) {
              downloadBlob(padded, baseName + '.mp4');
              log('Turbo WebCodecs Worker: MP4 diunduh (' + (padded.size / 1048576).toFixed(1) + ' MB, codec ' + codecUsed + ').');
              setRenderProgress(1, 'Selesai — Turbo MP4 terunduh.');
              resolve({ blob: padded, mime: 'video/mp4', ext: 'mp4', codec: codecUsed, path: 'WebCodecs Worker' });
            }, fail);
          } catch (e) { fail(e); }
        }
        else if (m.type === 'error') { fail(new Error(m.message || 'Worker error')); }
      };
      worker.onerror = function (ev) { fail(new Error('Worker error: ' + (ev && ev.message ? ev.message : 'tidak diketahui'))); };
      worker.postMessage({
        code: (S.mode === 'js') ? S.jsCode : S.code,
        width: S.width, height: S.height, fps: S.fps, total: total,
        bitrateMbps: S.bitrateMbps, bg: S.bg, grain: (S.format === 'mov' ? 0 : (S.grain || 0)),
        watermarkText: isFree() ? (FREE.WATERMARK_TEXT || 'MOTION BY RJ — FREE') : '',
        // Layer teks/bentuk ter-serialisasi (layer gambar sudah
        // difallback sebelum sampai sini).
        layers: (S.layers || []).filter(function (L) { return L.type === 'text' || L.type === 'shape'; }).map(function (L) {
          return { type: L.type, text: L.text, x: L.x, y: L.y, size: L.size, shape: L.shape, w: L.w, h: L.h, color: L.color, opacity: L.opacity };
        })
      });
    });
  }
  function renderTurboMainThread(off, octx, total, baseName) {
    return new Promise(function (resolve, reject) {
      if (typeof VideoEncoder === 'undefined') { reject(new Error('VideoEncoder tidak didukung')); return; }
      var muxer;
      try { muxer = createMp4Muxer(); } catch (e) { reject(e); return; }
      var codecs = ['avc1.640033', 'avc1.640028', 'avc1.4d0032', 'avc1.42001E', 'avc1.420028'];
      var codecUsed = '', muxErr = null;
      var ci = 0;
      function tryNext() {
        if (ci >= codecs.length) { reject(new Error('Tidak ada codec AVC yang didukung VideoEncoder.')); return; }
        var c = codecs[ci++];
        VideoEncoder.isConfigSupported({ codec: c, width: S.width, height: S.height, bitrate: S.bitrateMbps * 1000000, framerate: S.fps }).then(function (sup) {
          if (sup.supported) { codecUsed = c; startEncode(); }
          else tryNext();
        }).catch(tryNext);
      }
      function startEncode() {
        log('Turbo WebCodecs main-thread: codec ' + codecUsed + ' didukung (worker tidak stabil — encoding jalan di main thread, timestamp tetap eksplisit).');
        var encoder = new VideoEncoder({
          output: function (chunk, meta) { try { muxer.addVideoChunk(chunk, meta); } catch (e) { if (!muxErr) muxErr = e; } },
          error: function (e) { reject(new Error('VideoEncoder error: ' + (e && e.message ? e.message : e))); }
        });
        try { encoder.configure({ codec: codecUsed, width: S.width, height: S.height, bitrate: S.bitrateMbps * 1000000, framerate: S.fps }); }
        catch (e) { reject(e); return; }
        var frameDurUs = Math.round(1000000 / S.fps);
        var chain = Promise.resolve();
        for (var i = 0; i < total; i++) {
          (function (i) {
            chain = chain.then(function () {
              return renderFrame(octx, S.width, S.height, i / S.fps).then(function () {
                var vf = new VideoFrame(off, { timestamp: i * frameDurUs, duration: frameDurUs });
                encoder.encode(vf, { keyFrame: (i % 60 === 0) });
                vf.close();
                setRenderProgress((i + 1) / total, 'Turbo frame ' + (i + 1) + '/' + total);
              });
            });
          })(i);
        }
        chain.then(function () { return encoder.flush(); }).then(function () {
          try { encoder.close(); } catch (e) {}
          if (muxErr) throw muxErr;
          muxer.finalize();
          var mp4 = new Blob([muxer.target.buffer], { type: 'video/mp4' });
          return padBlob(mp4, S.padMB);
        }).then(function (padded) {
          downloadBlob(padded, baseName + '.mp4');
          log('Turbo WebCodecs main-thread: MP4 diunduh (' + (padded.size / 1048576).toFixed(1) + ' MB, codec ' + codecUsed + ').');
          setRenderProgress(1, 'Selesai — Turbo MP4 terunduh.');
          resolve({ blob: padded, mime: 'video/mp4', ext: 'mp4', codec: codecUsed, path: 'WebCodecs main-thread' });
        }).catch(reject);
      }
      tryNext();
    });
  }
  function renderVideo(off, octx, total, baseName) {
    var isAlpha = S.format === 'mov';
    var mimes = isAlpha
      ? ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      : ['video/mp4;codecs="avc1.42E01E,mp4a.40.2"', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
    var mime = pickMime(mimes);
    if (mime === null) { log('MediaRecorder tidak didukung browser ini.'); alert('Browser ini tidak mendukung MediaRecorder. Coba Chrome/Edge terbaru.'); return Promise.resolve(null); }
    if (!mime) { log('Tidak ada mime video yang didukung browser ini.'); alert('Tidak ada format video yang didukung browser ini.'); return Promise.resolve(null); }
    log('MediaRecorder mime terpilih: ' + mime + (isAlpha ? ' — ini WebM VP9 alpha (transparan), BUKAN ProRes 4444.' : (mime.indexOf('mp4') === -1 ? ' — fallback WebM karena video/mp4 tidak didukung browser ini.' : '')));
    log('Pacing render (MediaRecorder real-time): video ' + S.duration + ' dtk butuh ~' + S.duration + ' dtk render supaya kecepatannya sama persis dengan preview — frame ke-i ditahan sampai deadline start + (i+1)/fps. TURBO (WebCodecs Worker) TIDAK memakai deadline ini: ia memakai timestamp eksplisit per frame dan bisa lebih cepat dari real-time.');
    var stream = off.captureStream(0);
    var rec;
    try { rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: S.bitrateMbps * 1000000 }); }
    catch (e) { log('MediaRecorder gagal dibuat: ' + e.message); alert('MediaRecorder gagal: ' + e.message); return Promise.resolve(null); }
    var chunks = [];
    rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    var stopped = new Promise(function (resolve) { rec.onstop = resolve; });
    rec.start(250);
    // MediaRecorder memberi timestamp dari WAKTU DINDING saat requestFrame
    // dipanggil, bukan dari i/fps. Karena itu frame ke-i ditahan sampai
    // deadline start + (i+1) * interval, supaya durasi hasil = durasi target.
    var startMs = Date.now();
    var intervalMs = 1000 / S.fps;
    var lateFrames = 0;
    var chain = Promise.resolve();
    for (var i = 0; i < total; i++) {
      (function (i) {
        chain = chain.then(function () {
          return renderFrame(octx, S.width, S.height, i / S.fps).then(function () {
            var track = stream.getVideoTracks()[0];
            if (track && track.requestFrame) track.requestFrame();
            var deadline = startMs + (i + 1) * intervalMs;
            var wait = deadline - Date.now();
            if (wait <= 0) { lateFrames++; return Promise.resolve(); }
            return new Promise(function (r) { setTimeout(r, wait); });
          }).then(function () { setRenderProgress((i + 1) / total, 'Frame ' + (i + 1) + '/' + total); });
        });
      })(i);
    }
    return chain.then(function () {
      // Tahan frame terakhir sampai akhir durasi penuh (start + total*interval),
      // bukan jeda tetap 300ms — jeda tetap dulu menambah ~0,3 dtk ke durasi.
      var endMs = startMs + total * intervalMs;
      var wait = endMs - Date.now();
      if (wait <= 0) return Promise.resolve();
      return new Promise(function (r) { setTimeout(r, wait); });
    }).then(function () {
      rec.stop();
      return stopped;
    }).then(function () {
      var wallSec = (Date.now() - startMs) / 1000;
      var lateMsg = lateFrames > 0 ? ' PERINGATAN: renderFrame lebih lambat dari interval frame (' + lateFrames + '/' + total + ' late) — hasil bisa sedikit melar, turunkan resolusi/fps.' : '';
      log('Render video: durasi target ' + S.duration + ' dtk, durasi wall-clock ' + wallSec.toFixed(2) + ' dtk, late frame ' + lateFrames + '/' + total + '.' + lateMsg);
      var type = mime.split(';')[0];
      var blob = new Blob(chunks, { type: type });
      var ext = isAlpha ? 'alpha.webm' : (type.indexOf('mp4') !== -1 ? 'mp4' : 'webm');
      return padBlob(blob, S.padMB).then(function (padded) {
        downloadBlob(padded, baseName + '.' + ext);
        log('Video diunduh: ' + (padded.size / 1048576).toFixed(1) + ' MB, format sebenarnya: ' + type + (isAlpha ? ' (WebM VP9 alpha — transparan di browser/After Effects; untuk ProRes gunakan PNG SEQ).' : '.'));
        setRenderProgress(1, 'Selesai — video terunduh (' + ext.toUpperCase() + '). Target ' + S.duration + ' dtk, wall-clock ' + wallSec.toFixed(2) + ' dtk, late frame ' + lateFrames + '/' + total + '.' + (lastFallbackNote ? ' Catatan: ' + lastFallbackNote : ''));
        return { blob: padded, mime: type, ext: ext, path: 'MediaRecorder real-time' };
      });
    }).catch(function (e) {
      try { rec.stop(); } catch (err) {}
      log('Render video gagal: ' + e.message); alert('Render gagal: ' + e.message);
      return null;
    });
  }

  /* ---------------- cover ---------------- */
  function downloadCover() {
    var t = S.coverTime;
    var off = document.createElement('canvas');
    off.width = S.width * S.coverScale; off.height = S.height * S.coverScale;
    var octx = off.getContext('2d');
    var prevFormat = S.format; S.format = 'mp4'; // grain ikut, watermark ikut (Free)
    renderFrame(octx, off.width, off.height, t).then(function () {
      S.format = prevFormat;
      var mime = S.coverFormat === 'jpg' ? 'image/jpeg' : S.coverFormat === 'webp' ? 'image/webp' : 'image/png';
      off.toBlob(function (b) {
        if (!b) { log('Cover gagal dibuat.'); return; }
        downloadBlob(b, currentFilenameBase() + '-cover-' + t + 's.' + S.coverFormat);
        log('Cover diunduh: frame ' + t + 's, ' + off.width + '×' + off.height + ', ' + S.coverFormat.toUpperCase() + '.');
      }, mime, 0.92);
    }).catch(function (e) { S.format = prevFormat; log('Cover gagal: ' + e.message); });
  }

  /* ---------------- mode & editor ---------------- */
  var SVG_PRESETS = {
    float: 'function draw(svg, width, height, frame, progress) {\n  var NS = "http://www.w3.org/2000/svg";\n  var c = document.createElementNS(NS, "circle");\n  c.setAttribute("cx", width / 2);\n  c.setAttribute("cy", height / 2 + Math.sin(progress * Math.PI * 2) * 40);\n  c.setAttribute("r", 90); c.setAttribute("fill", "#C6F135");\n  svg.appendChild(c);\n}',
    text: 'function draw(svg, width, height, frame, progress) {\n  var NS = "http://www.w3.org/2000/svg";\n  var t = document.createElementNS(NS, "text");\n  t.setAttribute("x", width / 2); t.setAttribute("y", height / 2);\n  t.setAttribute("text-anchor", "middle"); t.setAttribute("font-size", 120);\n  t.setAttribute("font-family", "sans-serif"); t.setAttribute("font-weight", "bold");\n  t.setAttribute("fill", "#F2F5F7");\n  t.setAttribute("opacity", Math.min(1, progress * 3));\n  t.textContent = "HALO";\n  svg.appendChild(t);\n}',
    frame: 'function draw(svg, width, height, frame, progress) {\n  var NS = "http://www.w3.org/2000/svg";\n  var r = document.createElementNS(NS, "rect");\n  r.setAttribute("x", 40); r.setAttribute("y", 40);\n  r.setAttribute("width", width - 80); r.setAttribute("height", height - 80);\n  r.setAttribute("fill", "none"); r.setAttribute("stroke", "#C6F135");\n  r.setAttribute("stroke-width", 10);\n  r.setAttribute("transform", "rotate(" + (progress * 360) + " " + (width/2) + " " + (height/2) + ")");\n  svg.appendChild(r);\n}',
    circle: 'function draw(svg, width, height, frame, progress) {\n  var NS = "http://www.w3.org/2000/svg";\n  var c = document.createElementNS(NS, "circle");\n  c.setAttribute("cx", width / 2); c.setAttribute("cy", height / 2);\n  c.setAttribute("r", 40 + progress * 160);\n  c.setAttribute("fill", "none"); c.setAttribute("stroke", "#0E7C6B");\n  c.setAttribute("stroke-width", 8); c.setAttribute("opacity", 1 - progress);\n  svg.appendChild(c);\n}'
  };
  var JS_DEFAULT = '// Script JS penuh — definisikan draw(ctx, time, width, height).\n// Bisa juga memakai nama render() atau animate().\nfunction draw(ctx, time, width, height) {\n  var g = ctx.createLinearGradient(0, 0, width, height);\n  g.addColorStop(0, "#FFD166"); g.addColorStop(1, "#F97316");\n  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);\n  var x = width / 2 + Math.cos(time * 1.5) * width * 0.25;\n  var y = height / 2 + Math.sin(time * 1.5) * height * 0.2;\n  ctx.fillStyle = "#0B0F14";\n  ctx.beginPath(); ctx.arc(x, y, 70, 0, Math.PI * 2); ctx.fill();\n}\n';
  var SVG_DEFAULT = SVG_PRESETS.float;

  function setMode(mode) {
    S.mode = mode;
    $$('#modeSeg button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-mode') === mode); });
    var ed = $('codeEditor');
    if (mode === 'svg') { ed.value = S.svgCode || SVG_DEFAULT; S.svgCode = ed.value; }
    else if (mode === 'js') { ed.value = S.jsCode || JS_DEFAULT; S.jsCode = ed.value; }
    else { ed.value = S.code; }
    var sigs = {
      canvas: 'function draw(ctx, time, width, height)',
      svg: 'function draw(svg, width, height, frame, progress)',
      js: 'function draw(ctx, time, width, height) — atau render() / animate()',
      visual: 'Visual Layer — layer digambar di atas hasil draw()'
    };
    $('modeSig').textContent = sigs[mode];
    $('svgPresetRow').style.display = mode === 'svg' ? '' : 'none';
    compiledDraw = null; lintCode(); drawPreview();
    log('Mode: ' + mode.toUpperCase() + '.');
  }
  function beautify(code) {
    var out = [], depth = 0, lines = code.split('\n');
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { out.push(''); return; }
      if (/^[}\])]/.test(line)) depth = Math.max(0, depth - 1);
      out.push('  '.repeat(depth) + line);
      var opens = (line.match(/[{[]/g) || []).length, closes = (line.match(/[}\]]/g) || []).length;
      depth = Math.max(0, depth + opens - closes);
    });
    return out.join('\n');
  }

  /* ================================================================
     LANGKAH 01 — STOCK BRIEF BUILDER
     ================================================================ */
  var NICHES = {
    abstract: { label: 'Abstract Loops', title: 'Abstract', cat: 'Backgrounds/Textures',
      kw: ['abstract background', 'seamless loop', 'abstract loop', 'motion background', 'animated background', 'flowing shapes', 'gradient flow', 'smooth animation', 'looping background', 'digital art', 'colorful waves', 'soft gradient', 'modern abstract', 'ambient motion', 'elegant motion', 'fluid movement', 'geometric shapes', 'light waves', 'calm background', 'minimal background'] },
    aitech: { label: 'AI / Tech', title: 'Technology', cat: 'Technology',
      kw: ['technology background', 'artificial intelligence', 'digital network', 'data flow', 'futuristic', 'cyber background', 'neural network', 'tech loop', 'innovation', 'circuit pattern', 'digital particles', 'ai concept', 'high tech', 'connected dots', 'data stream', 'software background', 'machine learning', 'robotics concept', 'virtual world', 'tech abstract'] },
    business: { label: 'Business & Finance', title: 'Business', cat: 'Business',
      kw: ['business background', 'finance', 'stock market', 'corporate background', 'growth chart', 'financial data', 'economy', 'investment', 'money concept', 'business loop', 'professional background', 'market graph', 'success concept', 'corporate loop', 'analytics', 'trading background', 'banking', 'profit growth', 'office background', 'business motion'] },
    nature: { label: 'Nature', title: 'Nature', cat: 'Nature',
      kw: ['nature background', 'natural light', 'calm nature', 'organic motion', 'leaves', 'water flow', 'forest light', 'peaceful nature', 'earth tones', 'soft breeze', 'green background', 'sunlight rays', 'serene landscape', 'natural texture', 'outdoor background', 'gentle waves', 'morning light', 'eco concept', 'botanical', 'tranquil'] },
    seasonal: { label: 'Seasonal', title: 'Seasonal', cat: 'Holidays/Seasonal',
      kw: ['seasonal background', 'holiday background', 'celebration', 'festive loop', 'new year', 'christmas lights', 'winter background', 'autumn leaves', 'spring blossom', 'summer glow', 'party background', 'golden celebration', 'festive lights', 'seasonal motion', 'holiday season', 'fireworks', 'confetti', 'warm celebration', 'year end', 'festive glow'] },
    health: { label: 'Health Calm', title: 'Wellness', cat: 'Health/Medical',
      kw: ['calm background', 'wellness', 'meditation', 'relaxing loop', 'peaceful motion', 'mindfulness', 'soft light', 'breathing space', 'spa background', 'zen', 'healing light', 'gentle flow', 'relaxation', 'mental health', 'tranquil background', 'slow motion', 'serene', 'balance', 'harmony', 'wellbeing'] },
    overlay: { label: 'Overlay', title: 'Overlay', cat: 'Backgrounds/Textures',
      kw: ['overlay', 'light overlay', 'bokeh overlay', 'film grain', 'light leak', 'particle overlay', 'dust particles', 'lens flare', 'glow overlay', 'texture overlay', 'vintage overlay', 'dreamy overlay', 'transparent background', 'alpha overlay', 'cinematic overlay', 'soft particles', 'floating dust', 'light rays', 'film burn', 'grunge texture'] },
    countdown: { label: 'Countdown', title: 'Countdown', cat: 'Backgrounds/Textures',
      kw: ['countdown', 'timer', 'countdown timer', 'numbers', 'new year countdown', 'intro countdown', '10 seconds', 'timer background', 'counting down', 'event countdown', 'launch countdown', 'minimal timer', 'digital countdown', 'clock animation', 'waiting screen', 'start timer', 'presentation intro', 'broadcast countdown', 'game countdown', 'live countdown'] }
  };
  var PALETTES = {
    emerald: { label: 'Emerald', colors: ['#0B3D2E', '#10B981', '#A7F3D0'], words: ['emerald', 'green', 'mint'] },
    gold: { label: 'Gold', colors: ['#1A1207', '#D4A017', '#FDE68A'], words: ['golden', 'gold', 'amber'] },
    aurora: { label: 'Aurora', colors: ['#0B1026', '#7C3AED', '#22D3EE'], words: ['aurora', 'violet', 'cyan'] },
    sunset: { label: 'Sunset', colors: ['#2A0E12', '#F97316', '#FDBA74'], words: ['sunset', 'orange', 'warm'] },
    mono: { label: 'Mono', colors: ['#0B0F14', '#64748B', '#F1F5F9'], words: ['monochrome', 'black and white', 'minimal'] }
  };
  var CATEGORIES = ['Backgrounds/Textures', 'Technology', 'Business', 'Nature', 'Holidays/Seasonal', 'Health/Medical', 'Abstract', 'Lifestyle', 'Science', 'Transportation'];
  var FORBIDDEN = [
    { w: 'nike', s: 'hapus nama brand — pakai kata generik seperti “sport shoes”' },
    { w: 'adidas', s: 'hapus nama brand — pakai kata generik' },
    { w: 'apple', s: 'hapus nama brand — pakai “fruit” bila maksudnya buah, atau “technology”' },
    { w: 'google', s: 'hapus nama brand — pakai “search engine” / “technology”' },
    { w: 'disney', s: 'hapus nama studio — pakai deskripsi generik' },
    { w: 'marvel', s: 'hapus nama franchise — pakai deskripsi generik' },
    { w: 'coca-cola', s: 'hapus nama brand — pakai “soft drink”' },
    { w: 'pepsi', s: 'hapus nama brand — pakai “soft drink”' },
    { w: 'starbucks', s: 'hapus nama brand — pakai “coffee shop”' },
    { w: 'netflix', s: 'hapus nama brand — pakai “streaming”' },
    { w: 'tesla', s: 'hapus nama brand — pakai “electric car”' },
    { w: 'iphone', s: 'hapus nama produk — pakai “smartphone”' },
    { w: 'samsung', s: 'hapus nama brand — pakai “smartphone” / “technology”' },
    { w: 'lego', s: 'hapus nama brand — pakai “toy bricks”' },
    { w: 'barbie', s: 'hapus nama brand — pakai “doll”' },
    { w: 'pokemon', s: 'hapus nama franchise — pakai deskripsi generik' },
    { w: 'batman', s: 'hapus nama karakter — pakai deskripsi generik' },
    { w: 'spiderman', s: 'hapus nama karakter — pakai deskripsi generik' },
    { w: 'vector', s: 'jangan pakai kata “vector” di judul/keyword video (aturan Adobe)' },
    { w: 'illustration', s: 'jangan pakai kata “illustration” di judul/keyword video (aturan Adobe)' },
    { w: 'video', s: 'jangan pakai kata “video” di keyword (aturan Adobe)' },
    { w: 'logo', s: 'jangan pakai logo / kata “logo” — risiko trademark' },
    { w: 'trademark', s: 'jangan pakai kata “trademark” di metadata' }
  ];
  var RANDOM_SUBJECTS = [
    'Emerald Aurora Flow', 'Golden Bokeh Particles', 'Soft Pastel Waves',
    'Geometric Wave Lines', 'Diagonal Light Streaks', 'Midnight City Glow',
    'Floating Glass Orbs', 'Crimson Sunset Drift', 'Silver Mist Flow',
    'Neon Grid Pulse', 'Ocean Light Rays', 'Autumn Leaves Drift',
    'Crystal Ice Shimmer', 'Desert Dunes Light', 'Lavender Dream Clouds'
  ];
  var MOOD_WORDS = { calm: 'calm', energetic: 'energetic', luxury: 'luxurious', dreamy: 'dreamy', minimal: 'minimal', festive: 'festive' };

  /* ---- BRIEF AUTO-ISI: niche + subjek mengisi mood, gerak, palet & loop ----
     Aturan: (1) default per niche; (2) kata kunci di subjek menimpa default,
     dicek berurutan — aturan yang disebut belakangan menang per field.
     Contoh: Seasonal + "Soft Pastel Waves" -> mood calm, gerak flowing waves,
     palet pastel kustom. "Emerald Aurora Flow" -> dreamy, flowing waves, aurora.
     Murni (tanpa DOM) supaya bisa diuji: deriveBriefAuto(niche, subject). */
  var PASTEL_CUSTOM = ['#FBCFE8', '#BFDBFE', '#FDE68A'];
  // Palet kustom untuk konsep New Year 2027 v2 (diferensiasi anti-Similar-content).
  var PAPER_CUSTOM = ['#F8F3E8', '#7A2323', '#2D5016'];
  var DAWN_CUSTOM = ['#E8B4B8', '#BFDBFE', '#F8F3E8'];
  var FLATLAY_CUSTOM = ['#0F1B2D', '#F8F3E8', '#FF7F6B'];
  var NICHE_AUTO = {
    abstract: { mood: 'dreamy', motion: 'flowing waves', palette: 'aurora', loop: 'seamless' },
    aitech: { mood: 'energetic', motion: 'rotating orbit', palette: 'aurora', loop: 'seamless' },
    business: { mood: 'minimal', motion: 'slow drift', palette: 'gold', loop: 'seamless' },
    nature: { mood: 'calm', motion: 'slow drift', palette: 'emerald', loop: 'seamless' },
    seasonal: { mood: 'festive', motion: 'floating particles', palette: 'gold', loop: 'seamless' },
    health: { mood: 'calm', motion: 'slow drift', palette: 'emerald', loop: 'seamless' },
    overlay: { mood: 'dreamy', motion: 'floating particles', palette: 'gold', loop: 'seamless' },
    countdown: { mood: 'energetic', motion: 'pulsing glow', palette: 'mono', loop: 'non-loop' }
  };
  var SUBJECT_RULES = [
    { re: /emerald|forest|green|leaves|nature/i, set: { palette: 'emerald' } },
    { re: /gold|golden|amber/i, set: { palette: 'gold' } },
    { re: /sunset|dusk|desert|dunes/i, set: { palette: 'sunset', motion: 'slow drift' } },
    // Kembang api generik (emas) — ditaruh SEBELUM aturan aurora supaya
    // "Aurora Fireworks Over Frozen Lake" tetap dimenangkan aurora.
    { re: /fireworks|firework/i, set: { mood: 'festive', motion: 'floating particles', palette: 'gold' } },
    { re: /crystal|\bice\b|silver|mist|frost|winter/i, set: { palette: 'mono', mood: 'calm', motion: 'slow drift' } },
    { re: /aurora|borealis/i, set: { mood: 'dreamy', motion: 'slow drift', palette: 'aurora' } },
    { re: /moon/i, set: { mood: 'dreamy', motion: 'slow drift', palette: 'mono' } },
    { re: /city|midnight|urban/i, set: { palette: 'aurora', mood: 'dreamy' } },
    { re: /neon|cyber/i, set: { mood: 'energetic', motion: 'pulsing glow', palette: 'aurora' } },
    { re: /geometric|lines|shapes|network|data|tech|circuit|digital/i, set: { motion: 'rotating orbit' } },
    { re: /bokeh|particles|dust|stars/i, set: { motion: 'floating particles' } },
    { re: /lantern/i, set: { mood: 'festive', motion: 'floating particles', palette: 'gold' } },
    { re: /constellation|star map/i, set: { mood: 'dreamy', motion: 'slow drift', palette: 'aurora' } },
    { re: /confetti|celebrat|christmas|new year|festive|party/i, set: { mood: 'festive', motion: 'floating particles', palette: 'gold' } },
    { re: /autumn|falling|\bfall\b|harvest/i, set: { palette: 'sunset', mood: 'calm', motion: 'slow drift' } },
    { re: /\bpastel\b|\bsoft\b|lavender|cloud/i, set: { mood: 'calm', custom: PASTEL_CUSTOM } },
    // Konsep New Year 2027 v2 (lihat PROMPTS.md v2).
    { re: /papercraft|paper cut/i, set: { mood: 'calm', motion: 'slow drift', custom: PAPER_CUSTOM } },
    { re: /champagne|bubbles/i, set: { mood: 'luxury', motion: 'rising light', palette: 'gold' } },
    { re: /flat lay|gift box/i, set: { mood: 'festive', motion: 'slow drift', custom: FLATLAY_CUSTOM } },
    { re: /dawn|pine forest/i, set: { mood: 'calm', motion: 'slow drift', custom: DAWN_CUSTOM } },
    { re: /ocean|seaside|\bsea\b|water|waves|wave|flow|river/i, set: { motion: 'flowing waves' } },
    { re: /rays|light|glow|streaks/i, set: { motion: 'rising light' } },
    { re: /pulse|beat/i, set: { motion: 'pulsing glow' } },
    { re: /minimal|clean|simple/i, set: { mood: 'minimal', palette: 'mono' } },
    { re: /luxury|premium|elegant/i, set: { mood: 'luxury', palette: 'gold' } },
    // Kata pendek diikat \b supaya tidak cocok di tengah kata lain
    // ("zen" di "Frozen", "soft" di "software", "spa" di "space").
    { re: /\bcalm|\bpeace|\bzen\b|\brelax|\bmeditat|\bspa\b|\bserene|\btranquil/i, set: { mood: 'calm', motion: 'slow drift' } },
    { re: /energy|energetic|dynamic|vibrant/i, set: { mood: 'energetic' } },
    { re: /dream|ethereal|magic/i, set: { mood: 'dreamy' } }
  ];
  function deriveBriefAuto(nicheKey, subject) {
    var base = NICHE_AUTO[nicheKey] || NICHE_AUTO.abstract;
    var out = { mood: base.mood, motion: base.motion, palette: base.palette, custom: null, loop: base.loop };
    var s = String(subject || '');
    SUBJECT_RULES.forEach(function (r) {
      if (!r.re.test(s)) return;
      if (r.set.mood) out.mood = r.set.mood;
      if (r.set.motion) out.motion = r.set.motion;
      if (r.set.palette) { out.palette = r.set.palette; out.custom = null; }
      if (r.set.custom) { out.palette = null; out.custom = r.set.custom.slice(); }
    });
    return out;
  }
  // Terapkan hasil derive ke form Brief + state S (palet & loop ikut UI-nya).
  function applyBriefAuto(source) {
    var d = deriveBriefAuto($('briefNiche').value, $('briefSubject').value);
    $('briefMood').value = d.mood;
    $('briefMotion').value = d.motion;
    if (d.custom) {
      S.customPalette = d.custom.slice();
      $('customColor1').value = d.custom[0]; $('customColor2').value = d.custom[1]; $('customColor3').value = d.custom[2];
      $$('#paletteGrid .palette').forEach(function (x) { x.classList.remove('active'); });
    } else {
      S.palette = d.palette; S.customPalette = null;
      $$('#paletteGrid .palette').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-palette') === d.palette); });
    }
    S.loop = d.loop;
    $$('#loopSeg button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-loop') === d.loop); });
    var palLabel = d.custom ? 'Pastel kustom' : (PALETTES[d.palette] || {}).label || d.palette;
    log('Brief auto-isi (' + source + '): Mood ' + d.mood + ' · Gerak ' + d.motion + ' · Palet ' + palLabel + ' · Loop ' + d.loop + '.');
    return d;
  }

  function slugify(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-{2,}/g, '-') || 'rj-motion';
  }
  function wordsOf(s) {
    return (s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
  }
  function uniq(arr) {
    var seen = {}, out = [];
    arr.forEach(function (x) { var k = String(x).toLowerCase().trim(); if (k && !seen[k]) { seen[k] = 1; out.push(String(x).trim()); } });
    return out;
  }
  function paletteColors() {
    if (S.customPalette) return S.customPalette;
    return (PALETTES[S.palette] || PALETTES.emerald).colors;
  }
  function paletteWords() {
    if (S.customPalette) return [];
    return (PALETTES[S.palette] || PALETTES.emerald).words;
  }

  function buildBrief() {
    var nicheKey = $('briefNiche').value;
    var niche = NICHES[nicheKey] || NICHES.abstract;
    var subject = ($('briefSubject').value || 'Abstract Motion Flow').trim();
    var mood = $('briefMood').value;
    var motion = $('briefMotion').value;
    var loop = S.loop;
    var platform = $('briefPlatform').value;
    var colors = paletteColors();
    var dims = S.width + 'x' + S.height;

    // --- a) Prompt Kode AI (Inggris, stock-safe) ---
    var prompt = 'Create a single self-contained JavaScript draw(ctx, time, width, height) function for an HTML5 canvas animation.\n' +
      'Subject: ' + subject + '. Niche: ' + niche.label + '. Mood: ' + (MOOD_WORDS[mood] || mood) + '. Motion: ' + motion + '.\n' +
      'Palette (hex): ' + colors.join(', ') + ' on a dark background.\n' +
      'Duration: ' + S.duration + ' seconds, resolution ' + dims + ', ' + S.fps + ' fps, aspect ratio ' + activeRatio() + '.\n' +
      'Loop type: ' + (loop === 'seamless' ? 'seamless loop — the last frame must match the first frame exactly (use phase = (time / duration) * Math.PI * 2 for all periodic motion)' : 'non-looping clip with a clear beginning and end') + '.\n' +
      'STOCK-SAFE RULES (mandatory):\n' +
      '- No text, no brand marks, no brand names, no trademarks, no people, no faces, no celebrity names.\n' +
      '- Use a seeded pseudo-random function (for example mulberry32 with a fixed seed), never raw Math.random() — the same time value must always render the same frame.\n' +
      '- Seamless loop: end state must match start state; no jump cut at the loop point.\n' +
      '- No flicker: avoid sudden brightness jumps between frames; use smooth easing.\n' +
      '- Enough contrast and brightness: the scene must never be near-black or near-empty; keep visible motion in every frame.\n' +
      '- No plain black frames, no solid flat color filling the whole frame.\n' +
      '- Add subtle film grain (about 3%) to prevent color banding on large gradients.\n' +
      '- Pure Canvas 2D API only, no external assets, no watermark. Return only the code.';
    $('briefPromptOut').value = prompt;

    // --- b) Metadata Stock (Inggris) ---
    var titleBase = subject + ' ' + niche.title + ' ' + (MOOD_WORDS[mood] || '') + ' ' + motion.split(' ')[0] + ' Seamless Loop Background';
    titleBase = titleBase.replace(/\s+/g, ' ').trim();
    var title = titleBase;
    if (title.length > 70) {
      title = title.slice(0, 70);
      var cut = title.lastIndexOf(' ');
      if (cut > 40) title = title.slice(0, cut);
      title = title.trim();
    }
    var desc = 'A ' + (MOOD_WORDS[mood] || 'calm') + ' ' + niche.title.toLowerCase() + ' animation of ' + subject.toLowerCase() + ' with ' + motion + ' in ' + paletteWords().join(', ') + ' tones, designed as a seamless loop background for creative projects.';
    desc = desc.replace(/,\s*tones/, ' tones').replace(/\s+/g, ' ').trim();
    var subjectKw = wordsOf(subject).filter(function (w) { return w.length > 2; });
    var kws = uniq(subjectKw.concat(paletteWords(), niche.kw, [
      loop === 'seamless' ? 'seamless loop' : 'motion clip',
      S.width >= 3840 ? '4k' : 'hd', 'full hd', 'motion graphics', 'stock footage',
      'loop background', 'abstract motion', 'smooth loop'
    ]));
    kws = kws.slice(0, 40);
    var category = niche.cat;
    var filename = slugify(subject) + '-' + dims + '.mp4';

    $('metaTitle').value = title;
    $('metaDesc').value = desc;
    $('metaKeywords').value = kws.join(', ');
    $('metaCategory').value = category;
    $('metaFilename').value = filename;

    S.brief = { niche: nicheKey, subject: subject, mood: mood, motion: motion, loop: loop, platform: platform,
      title: title, description: desc, keywords: kws, category: category, filename: filename, prompt: prompt };
    refreshMetaUI();
    checkForbidden();
    log('Brief dibuat: "' + subject + '" (' + niche.label + ', ' + platform + '). Title ' + title.length + ' karakter, ' + kws.length + ' keyword.');
  }

  function currentMeta() {
    return {
      title: ($('metaTitle').value || '').trim(),
      description: ($('metaDesc').value || '').trim(),
      keywords: ($('metaKeywords').value || '').split(',').map(function (s) { return s.trim(); }).filter(Boolean),
      category: $('metaCategory').value || '',
      filename: ($('metaFilename').value || '').trim()
    };
  }
  function refreshMetaUI() {
    var m = currentMeta();
    var tc = $('titleCount');
    tc.textContent = m.title.length + ' / 70 ideal (maks 200)';
    var tw = $('titleWarn');
    if (!m.title) { tw.textContent = 'Judul masih kosong.'; tw.className = 'warn-line bad'; }
    else if (m.title.length > 200) { tw.textContent = 'Terlalu panjang: ' + m.title.length + ' karakter, maks 200.'; tw.className = 'warn-line bad'; }
    else if (m.title.length > 70) { tw.textContent = 'Boleh, tapi di atas ideal 70 — pertimbangkan memendekkan.'; tw.className = 'warn-line warn'; }
    else { tw.textContent = 'Panjang judul ideal.'; tw.className = 'warn-line ok'; }
    var dw = $('descWarn');
    var wc = m.description ? m.description.split(/\s+/).filter(Boolean).length : 0;
    if (wc < 5) { dw.textContent = 'Deskripsi butuh kalimat lengkap, minimal 5 kata (sekarang ' + wc + ').'; dw.className = 'warn-line bad'; }
    else { dw.textContent = wc + ' kata — cukup.'; dw.className = 'warn-line ok'; }
    var kw = $('kwCount');
    var first10 = m.keywords.slice(0, 10).map(function (k) { return '★ ' + k; });
    kw.textContent = m.keywords.length + ' keyword' + (m.keywords.length ? ' — 10 pertama: ' + first10.join(', ') : '');
    var kwW = $('kwWarn');
    if (m.keywords.length < 5) { kwW.textContent = 'Terlalu sedikit — Adobe butuh min 5, Shutterstock min 7.'; kwW.className = 'warn-line bad'; }
    else if (m.keywords.length > 50) { kwW.textContent = 'Terlalu banyak — maks 50 (Shutterstock) / 49 (Adobe).'; kwW.className = 'warn-line bad'; }
    else if (m.keywords.length < 20) { kwW.textContent = 'Boleh, tapi 20–49 keyword memberi peluang ditemukan lebih besar.'; kwW.className = 'warn-line warn'; }
    else { kwW.textContent = 'Jumlah keyword ideal (20–49).'; kwW.className = 'warn-line ok'; }
    var fw = $('fileWarn');
    if (!/^[a-z0-9-]+\.mp4$/.test(m.filename)) { fw.textContent = 'Filename harus hanya [a-z0-9-] + .mp4 — contoh: emerald-aurora-flow-1920x1080.mp4'; fw.className = 'warn-line bad'; }
    else { fw.textContent = 'Filename valid.'; fw.className = 'warn-line ok'; }
    syncExportUI();
  }
  function checkForbidden() {
    var hay = (($('metaTitle').value || '') + ' ' + ($('metaKeywords').value || '') + ' ' + ($('briefPromptOut').value || '')).toLowerCase();
    var hits = [];
    FORBIDDEN.forEach(function (f) {
      var re = new RegExp('\\b' + f.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
      if (re.test(hay)) hits.push(f);
    });
    $$('#forbiddenList .fw').forEach(function (el) {
      el.classList.toggle('hit', hits.some(function (h) { return h.w === el.getAttribute('data-fw'); }));
    });
    var res = $('forbiddenResult');
    if (!hits.length) { res.textContent = '✓ Bersih — tidak ada kata terlarang di title, keyword, atau prompt.'; res.className = 'warn-line ok'; }
    else {
      res.innerHTML = '✕ Ditemukan ' + hits.length + ' kata terlarang: ' + hits.map(function (h) { return '<b>' + h.w + '</b> — ' + h.s; }).join('; ');
      res.className = 'warn-line bad';
    }
    return hits;
  }
  function saveBrief() {
    try {
      var m = currentMeta();
      var data = { niche: $('briefNiche').value, subject: $('briefSubject').value, mood: $('briefMood').value,
        motion: $('briefMotion').value, loop: S.loop, platform: $('briefPlatform').value, palette: S.palette,
        customPalette: S.customPalette ? S.customPalette.slice() : null,
        prompt: $('briefPromptOut').value, title: m.title, description: m.description,
        keywords: m.keywords, category: m.category, filename: m.filename };
      localStorage.setItem('rjmotion_brief_v2', JSON.stringify(data));
      log('Brief disimpan ke localStorage.');
    } catch (e) { log('Gagal menyimpan brief: ' + e.message); }
  }
  function loadBrief() {
    try {
      var raw = localStorage.getItem('rjmotion_brief_v2');
      if (!raw) return false;
      var d = JSON.parse(raw);
      if (d.niche) $('briefNiche').value = d.niche;
      if (d.subject != null) $('briefSubject').value = d.subject;
      if (d.mood) $('briefMood').value = d.mood;
      if (d.motion) $('briefMotion').value = d.motion;
      if (d.platform) $('briefPlatform').value = d.platform;
      if (d.loop) { S.loop = d.loop; $$('#loopSeg button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-loop') === d.loop); }); }
      if (d.palette) { S.palette = d.palette; $$('#paletteGrid .palette').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-palette') === d.palette); }); }
      if (d.customPalette && d.customPalette.length === 3) {
        S.customPalette = d.customPalette.slice();
        $('customColor1').value = d.customPalette[0]; $('customColor2').value = d.customPalette[1]; $('customColor3').value = d.customPalette[2];
        $$('#paletteGrid .palette').forEach(function (b) { b.classList.remove('active'); });
      }
      if (d.prompt) $('briefPromptOut').value = d.prompt;
      if (d.title) $('metaTitle').value = d.title;
      if (d.description) $('metaDesc').value = d.description;
      if (d.keywords) $('metaKeywords').value = d.keywords.join(', ');
      if (d.category) $('metaCategory').value = d.category;
      if (d.filename) $('metaFilename').value = d.filename;
      refreshMetaUI(); checkForbidden();
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- metadata: nama file & ekspor ---------------- */
  function currentFilenameBase() {
    var m = currentMeta();
    if (m.filename) return m.filename.replace(/\.mp4$/i, '');
    return slugify($('briefSubject').value || 'rj-motion') + '-' + S.width + 'x' + S.height;
  }
  function csvEscape(v) {
    v = String(v == null ? '' : v);
    if (/[",\n]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
    return v;
  }
  function buildAdobeCSV() {
    var m = currentMeta();
    var rows = [['Filename', 'Title', 'Description', 'Keywords', 'Category']];
    rows.push([m.filename, m.title, m.description, m.keywords.join(', '), m.category]);
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\n');
  }
  function buildShutterstockCSV() {
    var m = currentMeta();
    var rows = [['Filename', 'Description', 'Keywords', 'Categories', 'Mature content', 'Editorial']];
    rows.push([m.filename, m.description, m.keywords.join(', '), m.category, 'No', 'No']);
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\n');
  }
  function buildGenericCSV() {
    var m = currentMeta();
    var rows = [['Filename', 'Title', 'Description', 'Keywords', 'Category', 'Width', 'Height', 'FPS', 'Duration', 'Platform']];
    rows.push([m.filename, m.title, m.description, m.keywords.join(', '), m.category, S.width, S.height, S.fps, S.duration, $('briefPlatform').value]);
    return rows.map(function (r) { return r.map(csvEscape).join(','); }).join('\n');
  }
  function buildMetaJSON() {
    var m = currentMeta();
    return JSON.stringify({ title: m.title, description: m.description, keywords: m.keywords,
      category: m.category, filename: m.filename, platform: $('briefPlatform').value,
      width: S.width, height: S.height, fps: S.fps, duration: S.duration, format: S.format,
      niche: $('briefNiche').value, subject: $('briefSubject').value }, null, 2);
  }
  function validateMeta() {
    var m = currentMeta();
    var missing = [];
    if (!m.title) missing.push('judul kosong');
    if (m.title.length > 200) missing.push('judul lebih dari 200 karakter');
    if (m.keywords.length < 5) missing.push('keyword kurang dari 5 (min Adobe 5 / Shutterstock 7)');
    if (!m.category) missing.push('kategori kosong');
    if (!m.description || m.description.split(/\s+/).filter(Boolean).length < 5) missing.push('deskripsi kurang dari 5 kata');
    if (!/^[a-z0-9-]+\.mp4$/.test(m.filename)) missing.push('filename tidak valid');
    if (checkForbidden().length) missing.push('ada kata terlarang di metadata/prompt');
    return missing;
  }
  function syncExportUI() {
    var m = currentMeta();
    var fn = $('exportFilename'); if (fn) fn.textContent = m.filename || '—';
    var pn = $('projectName'); if (pn) pn.textContent = m.filename || '—';
    var sm = $('exportSummary'); if (sm) sm.textContent = S.width + '×' + S.height + ' · ' + S.fps + ' fps · ' + S.duration + ' dtk · ' + S.format.toUpperCase() + ' · ' + S.bitrateMbps + ' Mbps';
    var v = $('exportValid'); if (!v) return;
    var missing = validateMeta();
    if (!missing.length) { v.textContent = '✓ Metadata valid — siap diunduh.'; v.className = 'warn-line ok'; }
    else { v.textContent = 'Belum bisa unduh metadata — yang kurang: ' + missing.join('; ') + '.'; v.className = 'warn-line bad'; }
  }

  /* ---------------- preset platform ---------------- */
  function buildPlatformButtons() {
    var wrap = $('platformGrid'); wrap.innerHTML = '';
    Object.keys(PLATFORMS).forEach(function (key) {
      var p = PLATFORMS[key];
      var b = document.createElement('button');
      b.textContent = p.label; b.setAttribute('data-platform', key);
      b.addEventListener('click', function () { applyPlatformPreset(key); });
      wrap.appendChild(b);
    });
  }
  function applyPlatformPreset(key) {
    var p = PLATFORMS[key];
    if (!p) return;
    S.platform = key;
    $$('#platformGrid button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-platform') === key); });
    // rasio dari preset: horizontal default; pertahankan rasio aktif bila vertikal/square dipilih user
    S.fps = p.fps; S.duration = p.duration; S.format = p.format; S.bitrateMbps = p.bitrateMbps;
    $('durationRange').value = p.duration;
    var h = p.height;
    setRes(h);
    $$('#fpsSeg button').forEach(function (b) { b.classList.toggle('active', parseInt(b.getAttribute('data-fps'), 10) === p.fps); });
    $$('#resSeg button').forEach(function (b) { b.classList.toggle('active', parseInt(b.getAttribute('data-res'), 10) === h); });
    syncFormatUI(); syncConfigUI(); enforceFreeLimits();
    $('platformNote').textContent = p.label + ': ' + p.note;
    $('briefPlatform').value = key;
    log('Preset platform diterapkan: ' + p.label + ' (' + S.width + '×' + S.height + ', ' + p.fps + ' fps, ' + p.duration + ' dtk, ' + p.format.toUpperCase() + ').');
  }

  /* ================================================================
     LANGKAH 03 — STOCK SCORE + QA OTOMATIS
     Berjalan pada frame preview yang sudah dirender (offscreen canvas).
     ================================================================ */
  var qaCanvas = null, qaCtx = null;
  function getQACanvas() {
    if (!qaCanvas) { qaCanvas = document.createElement('canvas'); qaCtx = qaCanvas.getContext('2d'); }
    // QA di resolusi kerja maks 640px lebar agar cepat; cek resolusi
    // memakai nilai S.width/S.height (bukan pixel QA).
    var scale = Math.min(1, 640 / S.width);
    qaCanvas.width = Math.max(160, Math.round(S.width * scale));
    qaCanvas.height = Math.max(90, Math.round(S.height * scale));
    return qaCanvas;
  }
  function frameStats(ctx, w, h) {
    var d = ctx.getImageData(0, 0, w, h).data;
    var n = w * h, sum = 0, sum2 = 0;
    var step = Math.max(1, Math.floor(n / 20000)); // sampel maks ~20rb pixel
    var count = 0;
    for (var i = 0; i < d.length; i += 4 * step) {
      var b = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
      sum += b; sum2 += b * b; count++;
    }
    var mean = sum / count;
    var variance = Math.max(0, sum2 / count - mean * mean);
    return { mean: mean, std: Math.sqrt(variance), n: count };
  }
  function frameDiff(a, b) {
    // rata-rata selisih absolut per channel (0-255), sampel coarsely
    var da = a.data, db = b.data;
    var step = Math.max(4, Math.floor(da.length / 4 / 20000) * 4);
    var sum = 0, count = 0;
    for (var i = 0; i < da.length; i += step) {
      sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      count++;
    }
    return count ? sum / count / 3 : 0;
  }
  function sampleFrames(times) {
    // render tiap waktu ke canvas QA, kembalikan {stats[], images[]}
    var cv = getQACanvas(), ctx = qaCtx, w = cv.width, h = cv.height;
    var out = { stats: [], images: [] };
    var chain = Promise.resolve();
    times.forEach(function (t, idx) {
      chain = chain.then(function () {
        return renderFrame(ctx, w, h, t).then(function () {
          out.stats[idx] = frameStats(ctx, w, h);
          out.images[idx] = ctx.getImageData(0, 0, w, h);
        });
      });
    });
    return chain.then(function () { return out; });
  }

  function qaFixes() {
    return {
      setDuration10: function () { S.duration = 10; $('durationRange').value = 10; syncConfigUI(); enforceFreeLimits(); log('Perbaiki: durasi diatur ke 10 detik.'); },
      setRes1080: function () { setRes(1080); $$('#resSeg button').forEach(function (b) { b.classList.toggle('active', parseInt(b.getAttribute('data-res'), 10) === 1080); }); enforceFreeLimits(); log('Perbaiki: resolusi dinaikkan ke 1920×1080.'); },
      setFps30: function () { S.fps = 30; $$('#fpsSeg button').forEach(function (b) { b.classList.toggle('active', parseInt(b.getAttribute('data-fps'), 10) === 30); }); syncConfigUI(); log('Perbaiki: fps diatur ke 30.'); },
      setGrain3: function () { S.grain = 3; $('grainRange').value = 3; syncConfigUI(); log('Perbaiki: grain diaktifkan 3%.'); },
      setBitrate: function () { S.bitrateMbps = BITRATES[S.height] || 25; syncConfigUI(); log('Perbaiki: bitrate disetel ke standar resolusi (' + S.bitrateMbps + ' Mbps).'); },
      openBrief: function () { setStep(1); log('Perbaiki: buka panel Brief untuk melengkapi metadata.'); },
      openCode: function () { setStep(2); openDrawer(); log('Perbaiki: buka editor kode untuk menambah gerak/elemen.'); }
    };
  }

  // Bobot pass tiap cek QA — jumlah maksimal HARUS 100:
  // res 13 + dur 8 + fps 8 + audio 6 + bitrate 6 + loop 13 + bright 10
  // + flicker 8 + motion 11 + banding 4 + brand 6 + meta maks 7 = 100.
  var QA_WEIGHTS = { res: 13, dur: 8, fps: 8, audio: 6, bitrate: 6, loop: 13,
    bright: 10, flicker: 8, motion: 11, banding: 4, brand: 6, meta: 7 };
  function qaMaxWeight() {
    var s = 0;
    for (var k in QA_WEIGHTS) s += QA_WEIGHTS[k];
    return s;
  }

  function runQA() {
    if (!lintCode()) { alert('Kode belum CLEAN — perbaiki error sintaks di editor dulu.'); return Promise.resolve(null); }
    var btn = $('btnRunQA');
    btn.disabled = true; btn.textContent = 'Memeriksa…';
    var chip = $('topScoreChip');
    if (chip) { chip.textContent = 'Skor …'; chip.className = 'score-chip'; }
    var fixes = qaFixes();
    var d = S.duration;
    var times = [0, d * 0.25, d * 0.5, d * 0.75, Math.max(0, d - 1 / S.fps)];
    return sampleFrames(times).then(function (res) {
      var stats = res.stats, imgs = res.images;
      var checks = [];
      function add(id, name, status, detail, fix, pts) {
        checks.push({ id: id, name: name, status: status, detail: detail, fix: fix || null, pts: pts });
      }
      var m = currentMeta();
      var minSide = Math.min(S.width, S.height);

      // 1. Teknis: resolusi
      if (minSide >= 1080 && S.width >= 1920) add('res', 'Resolusi', 'pass', S.width + '×' + S.height + ' — memenuhi syarat Adobe (min 1080 px di kedua sisi).', null, QA_WEIGHTS.res);
      else if (minSide >= 1080) add('res', 'Resolusi', 'warn', S.width + '×' + S.height + ' — sisi terpendek ≥1080 px, tapi Adobe ideal 1920×1080 ke atas.', 'setRes1080', 6);
      else add('res', 'Resolusi', 'fail', S.width + '×' + S.height + ' — di bawah 1080 px di salah satu sisi (video AI min 1080 px).', 'setRes1080', 0);
      // 2. Durasi
      if (d >= 5 && d <= 60) add('dur', 'Durasi', 'pass', d + ' detik — dalam rentang 5–60 detik (ideal 10–30).', null, QA_WEIGHTS.dur);
      else add('dur', 'Durasi', 'fail', d + ' detik — di luar rentang 5–60 detik.', 'setDuration10', 0);
      // 3. FPS
      if (ALLOWED_FPS.indexOf(S.fps) !== -1) add('fps', 'Frame rate', 'pass', S.fps + ' fps — ada di daftar yang diizinkan Adobe/Shutterstock.', null, QA_WEIGHTS.fps);
      else add('fps', 'Frame rate', 'fail', S.fps + ' fps — tidak ada di daftar yang diizinkan.', 'setFps30', 0);
      // 4. Audio
      add('audio', 'Tanpa audio', 'pass', 'Render canvas tidak membawa audio — lolos by design.', null, QA_WEIGHTS.audio);
      // 5. Bitrate
      var needBr = BITRATES[S.height] || 25;
      if (S.bitrateMbps >= needBr) add('bitrate', 'Bitrate', 'pass', S.bitrateMbps + ' Mbps — cukup untuk ' + S.height + 'p (standar ' + needBr + ' Mbps).', null, QA_WEIGHTS.bitrate);
      else add('bitrate', 'Bitrate', 'warn', S.bitrateMbps + ' Mbps — di bawah standar ' + needBr + ' Mbps untuk ' + S.height + 'p.', 'setBitrate', 3);

      // 6. Loop seamless: frame 0 vs frame terakhir
      var loopDiff = frameDiff(imgs[0], imgs[4]);
      var loopSim = Math.max(0, 100 - loopDiff / 2.55);
      if (S.loop === 'non-loop') add('loop', 'Loop seamless', 'warn', 'Mode Non-loop dipilih — klip tetap bisa diupload, tapi loop seamless lebih laku. Kemiripan frame awal/akhir ' + loopSim.toFixed(1) + '%.', null, 4);
      else if (loopDiff <= 4) add('loop', 'Loop seamless', 'pass', 'Frame awal vs akhir nyaris identik (selisih rata-rata ' + loopDiff.toFixed(2) + '/255, kemiripan ' + loopSim.toFixed(1) + '%).', null, QA_WEIGHTS.loop);
      else if (loopDiff <= 12) add('loop', 'Loop seamless', 'warn', 'Ada lompatan kecil di titik loop (selisih ' + loopDiff.toFixed(2) + '/255, kemiripan ' + loopSim.toFixed(1) + '%). Pakai phase = (time/duration)*2π untuk semua gerak periodik.', 'openCode', 6);
      else add('loop', 'Loop seamless', 'fail', 'Lompatan besar di titik loop (selisih ' + loopDiff.toFixed(2) + '/255, kemiripan ' + loopSim.toFixed(1) + '%). Reviewer menolak loop yang patah.', 'openCode', 0);

      // 7. Anti-kosong / anti-gelap + 8. Flicker + 9. Jumlah gerak
      var means = stats.map(function (s) { return s.mean; });
      var stds = stats.map(function (s) { return s.std; });
      var avgMean = means.reduce(function (a, b) { return a + b; }, 0) / means.length;
      var avgStd = stds.reduce(function (a, b) { return a + b; }, 0) / stds.length;
      var minMean = Math.min.apply(null, means), maxMean = Math.max.apply(null, means);
      if (avgMean < 8) add('bright', 'Kecerahan / anti-gelap', 'fail', 'Rata-rata kecerahan ' + avgMean.toFixed(1) + '/255 — terlalu gelap (<8), nyaris hitam.', 'openCode', 0);
      else if (avgMean > 245) add('bright', 'Kecerahan / anti-gelap', 'fail', 'Rata-rata kecerahan ' + avgMean.toFixed(1) + '/255 — terlalu terang (>245), nyaris putih polos.', 'openCode', 0);
      else if (avgStd < 3) add('bright', 'Kecerahan / anti-gelap', 'fail', 'Frame nyaris kosong: stddev kecerahan hanya ' + avgStd.toFixed(2) + ' (kontras hampir nol).', 'openCode', 0);
      else if (avgMean < 20 || avgMean > 235) add('bright', 'Kecerahan / anti-gelap', 'warn', 'Kecerahan rata-rata ' + avgMean.toFixed(1) + '/255 — mendekati batas gelap/terang.', 'openCode', 5);
      else add('bright', 'Kecerahan / anti-gelap', 'pass', 'Kecerahan rata-rata ' + avgMean.toFixed(1) + '/255, stddev ' + avgStd.toFixed(1) + ' — frame berisi dan tidak gelap.', null, QA_WEIGHTS.bright);

      // Flicker: hitung maxJump HANYA dari lompatan antar frame sampel
      // INTERIOR — interval yang menyentuh 0,5 dtk pertama / terakhir
      // diabaikan, karena fade in/out (mis. draw-v3: fade 0,45 dtk)
      // membuat lonjakan palsu di tepi. Bila sampel interior < 2
      // interval (video sangat pendek), fallback ke semua interval.
      var maxJump = 0, interiorJumps = 0;
      for (var i = 1; i < means.length; i++) {
        if (times[i - 1] >= 0.5 && times[i] <= d - 0.5) {
          maxJump = Math.max(maxJump, Math.abs(means[i] - means[i - 1]));
          interiorJumps++;
        }
      }
      if (interiorJumps < 2) {
        maxJump = 0;
        for (var i2 = 1; i2 < means.length; i2++) maxJump = Math.max(maxJump, Math.abs(means[i2] - means[i2 - 1]));
      }
      var flickerNote = ' (tepi 0,5 dtk pertama/terakhir diabaikan karena fade in/out).';
      if (maxJump > 60) add('flicker', 'Flicker', 'fail', 'Lonjakan kecerahan antar frame sampel sampai ' + maxJump.toFixed(1) + ' — flicker tajam, risiko ditolak.' + flickerNote, 'openCode', 0);
      else if (maxJump > 30) add('flicker', 'Flicker', 'warn', 'Lonjakan kecerahan ' + maxJump.toFixed(1) + ' antar frame — waspada flicker, haluskan easing.' + flickerNote, 'openCode', 4);
      else add('flicker', 'Flicker', 'pass', 'Kecerahan antar frame stabil (lonjakan maks ' + maxJump.toFixed(1) + ').' + flickerNote, null, QA_WEIGHTS.flicker);

      var motion = 0;
      for (var j = 1; j < imgs.length; j++) motion = Math.max(motion, frameDiff(imgs[j - 1], imgs[j]));
      var motionDetail = 'Selisih frame antar sampel maks ' + motion.toFixed(2) + '/255.';
      if (motion < 0.5) add('motion', 'Jumlah gerak (Anti-Jelek)', 'fail', motionDetail + ' Nyaris statis — TERLALU POLOS. Saran cepat: (1) tambah partikel yang bergerak, (2) tambah lapisan depth (latar + tengah + depan), (3) naikkan kontras / gerak kamera pelan.', 'openCode', 0);
      else if (motion < 2) add('motion', 'Jumlah gerak (Anti-Jelek)', 'warn', motionDetail + ' Gerak sangat pelan — pertimbangkan tambah partikel atau lapisan depth.', 'openCode', 4);
      else add('motion', 'Jumlah gerak (Anti-Jelek)', 'pass', motionDetail + ' Gerak terlihat jelas di semua sampel.', null, QA_WEIGHTS.motion);

      // 10. Banding
      var code = currentCode();
      var hasGradient = /createLinearGradient|createRadialGradient/.test(code);
      if (S.format === 'mov') add('banding', 'Banding', 'pass', 'Format MOV Alpha — grain memang nonaktif agar alpha bersih.', null, QA_WEIGHTS.banding);
      else if (S.grain === 0 && hasGradient) add('banding', 'Banding', 'warn', 'Gradien luas tanpa grain (0%) — berisiko banding di kompresi video. Aktifkan grain 3%.', 'setGrain3', 2);
      else add('banding', 'Banding', 'pass', S.grain > 0 ? 'Grain ' + S.grain + '% aktif — membantu mencegah banding.' : 'Tidak ada gradien luas yang berisiko banding.', null, QA_WEIGHTS.banding);

      // 11. Teks / brand
      var hasText = /fillText|createElementNS[\s\S]{0,200}text/.test(code) || S.layers.some(function (L) { return L.type === 'text'; });
      var brandHits = checkForbidden();
      if (brandHits.length) add('brand', 'Teks / brand', 'fail', 'Kata terlarang ditemukan: ' + brandHits.map(function (h) { return h.w; }).join(', ') + '. Hapus dari title/keyword/prompt.', 'openBrief', 0);
      else if (hasText && !$('chkIntentionalText').checked) add('brand', 'Teks / brand', 'warn', 'Kode mengandung teks (fillText / layer teks). Stock lebih aman tanpa teks — kecuali memang disengaja, centang “teks memang disengaja”.', 'openCode', 3);
      else add('brand', 'Teks / brand', 'pass', hasText ? 'Teks ditandai disengaja oleh user.' : 'Tidak ada teks atau brand di kode & metadata.', null, QA_WEIGHTS.brand);

      // 12. Metadata — maks 7 poin (judul 2 + deskripsi 1 + keyword 2
      // + kategori 1 + filename 1) = QA_WEIGHTS.meta.
      var metaPts = 0, metaDetail = [];
      if (!m.title) metaDetail.push('judul kosong');
      else if (m.title.length > 200) metaDetail.push('judul >200 karakter');
      else if (m.title.length > 70) { metaDetail.push('judul ' + m.title.length + ' karakter (di atas ideal 70)'); metaPts += 1; }
      else { metaDetail.push('judul ' + m.title.length + ' karakter'); metaPts += 2; }
      var descWords = m.description ? m.description.split(/\s+/).filter(Boolean).length : 0;
      if (descWords < 5) metaDetail.push('deskripsi <5 kata');
      else { metaDetail.push('deskripsi ' + descWords + ' kata'); metaPts += 1; }
      var kwMin = $('briefPlatform').value === 'shutterstock' ? 7 : 5;
      if (m.keywords.length < kwMin) metaDetail.push('keyword ' + m.keywords.length + ' (min ' + kwMin + ')');
      else if (m.keywords.length > 50) metaDetail.push('keyword ' + m.keywords.length + ' (maks 50)');
      else { metaDetail.push(m.keywords.length + ' keyword'); metaPts += 2; }
      if (!m.category) metaDetail.push('kategori kosong'); else { metaDetail.push('kategori: ' + m.category); metaPts += 1; }
      if (!/^[a-z0-9-]+\.mp4$/.test(m.filename)) metaDetail.push('filename tidak valid'); else metaPts += 1;
      var metaStatus = metaPts >= 6 ? 'pass' : metaPts >= 3 ? 'warn' : 'fail';
      add('meta', 'Metadata', metaStatus, metaDetail.join(' · ') + '.', metaStatus === 'pass' ? null : 'openBrief', metaPts);

      // --- skor & verdict ---
      var score = checks.reduce(function (s, c) { return s + c.pts; }, 0);
      score = Math.max(0, Math.min(100, score));
      // Frame kosong/gelap itu diskualifikasi: betapa pun bagusnya angka
      // lain, video nyaris hitam tidak boleh lolos.
      var brightCheck = checks.filter(function (c) { return c.id === 'bright'; })[0];
      if (brightCheck && brightCheck.status === 'fail') score = Math.min(score, 45);
      var verdict, vclass, reason;
      if (score >= 85) { verdict = 'SIAP UPLOAD'; vclass = 'good'; reason = 'Semua cek penting lolos. Tetap cek sekali lagi di preview sebelum upload — keputusan akhir di reviewer.'; }
      else if (score >= 60) { verdict = 'PERLU PERBAIKAN'; vclass = 'mid'; reason = 'Ada cek Warn/Fail — pakai tombol “Perbaiki” di bawah tiap cek, lalu jalankan lagi.'; }
      else { verdict = 'JANGAN UPLOAD'; vclass = 'bad'; reason = 'Terlalu banyak cek gagal — video ini kemungkinan besar ditolak reviewer. Perbaiki dulu.'; }
      S.qa = { score: score, verdict: verdict, checks: checks, stats: stats, loopDiff: loopDiff, loopSim: loopSim, motion: motion, maxJump: maxJump };
      renderQAResults(score, verdict, vclass, reason, checks);
      renderFilmstrip(stats, times);
      log('Stock Score: ' + score + '/100 — ' + verdict + ' (' + checks.filter(function (c) { return c.status === 'pass'; }).length + ' pass, ' + checks.filter(function (c) { return c.status === 'warn'; }).length + ' warn, ' + checks.filter(function (c) { return c.status === 'fail'; }).length + ' fail).');
      return S.qa;
    }).catch(function (e) {
      log('QA gagal: ' + (e && e.message ? e.message : e));
      alert('Pemeriksaan gagal: ' + (e && e.message ? e.message : e));
      return null;
    }).finally(function () {
      btn.disabled = false; btn.textContent = '▶ Jalankan Pemeriksaan';
    });
  }

  function renderQAResults(score, verdict, vclass, reason, checks) {
    var num = $('scoreNum');
    num.textContent = score;
    num.className = 'score-num ' + vclass;
    // Lencana skor kecil di topbar — selalu terlihat, update tiap QA.
    var chip = $('topScoreChip');
    if (chip) {
      chip.textContent = 'Skor ' + score + ' — ' + verdict;
      chip.className = 'score-chip ' + vclass;
      chip.title = 'Stock Score ' + score + '/100: ' + verdict + '. ' + reason + ' (klik untuk sorot inspector QA)';
    }
    $('scoreBar').style.width = score + '%';
    $('scoreBar').style.background = vclass === 'good' ? 'var(--green)' : vclass === 'mid' ? 'var(--amber)' : 'var(--red)';
    var v = $('scoreVerdict');
    v.textContent = verdict; v.className = 'score-verdict ' + vclass;
    $('scoreReason').textContent = reason;
    var host = $('qaList'); host.innerHTML = '';
    var fixes = qaFixes();
    checks.forEach(function (c) {
      var div = document.createElement('div');
      div.className = 'qa-item ' + c.status;
      var badge = c.status === 'pass' ? 'PASS' : c.status === 'warn' ? 'WARN' : 'FAIL';
      var html = '<div class="qa-head"><span class="qa-badge ' + c.status + '">' + badge + '</span><span class="qa-name">' + c.name + '</span></div>' +
        '<div class="qa-detail">' + c.detail + '</div>';
      if (c.fix) html += '<button class="btn small qa-fix" data-fix="' + c.fix + '">🛠 Perbaiki</button>';
      div.innerHTML = html;
      host.appendChild(div);
    });
    $$('.qa-fix', host).forEach(function (b) {
      b.addEventListener('click', function () {
        var fn = fixes[b.getAttribute('data-fix')];
        if (fn) { fn(); runQA(); }
      });
    });
  }

  /* ---------------- contact sheet / filmstrip ---------------- */
  function renderFilmstrip(stats, times) {
    var host = $('filmstrip'); host.innerHTML = '';
    var cv = getQACanvas(), ctx = qaCtx, w = cv.width, h = cv.height;
    var chain = Promise.resolve();
    times.forEach(function (t, idx) {
      chain = chain.then(function () {
        return renderFrame(ctx, w, h, t).then(function () {
          var st = stats ? stats[idx] : frameStats(ctx, w, h);
          var cell = document.createElement('div');
          cell.className = 'thumb';
          cell.innerHTML = '<canvas width="' + w + '" height="' + h + '"></canvas>' +
            '<span class="t-label">' + (idx * 25) + '% · ' + t.toFixed(2) + 's</span>' +
            '<span class="t-bright">☀ ' + st.mean.toFixed(0) + ' · σ ' + st.std.toFixed(1) + '</span>';
          var tc = cell.querySelector('canvas');
          tc.getContext('2d').drawImage(cv, 0, 0);
          cell.addEventListener('click', function () {
            S.time = t; setPlaying(false); drawPreview(); syncSeek();
            log('Lompat ke frame ' + t.toFixed(2) + 's (contact sheet ' + (idx * 25) + '%).');
          });
          host.appendChild(cell);
        });
      });
    });
    return chain;
  }
  function refreshFilmstrip() {
    var d = S.duration;
    var times = [0, d * 0.25, d * 0.5, d * 0.75, Math.max(0, d - 1 / S.fps)];
    return renderFilmstrip(null, times);
  }

  /* ---------------- Bulk ZIP — batch render video ----------------
     Tiap file .txt berisi kode draw() lengkap. File dirender satu per
     satu lewat jalur normal renderAll() (Turbo WebCodecs bila bisa,
     fallback tercatat di Log + renderStatus), blob video dikumpulkan
     ke SATU ZIP. Nama dasar render = slug nama file .txt (hanya
     [a-z0-9-]); nama video di dalam ZIP = prefix + counter seperti
     sebelumnya. Batas: maks 50 file, 50 MB/file, 500 MB total.
     Hanya Lifetime. Prompt generator tetap ada di langkah 01 Brief. */
  var BULK_MAX_FILES = 50, BULK_MAX_FILE_MB = 50, BULK_MAX_TOTAL_MB = 500;
  function slugifyName(name) {
    return String(name || '').toLowerCase().replace(/\.txt$/i, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'animasi';
  }
  function runBulkWithFiles(files, opts) {
    opts = opts || {};
    if (isFree()) { log('Bulk ZIP hanya untuk Lifetime.'); alert('Bulk ZIP hanya tersedia di lisensi Lifetime.'); return Promise.resolve(null); }
    if (typeof JSZip === 'undefined') { log('JSZip CDN tidak terjangkau — Bulk ZIP tidak bisa.'); alert('JSZip (CDN) tidak terjangkau. Bulk ZIP butuh koneksi internet.'); return Promise.resolve(null); }
    if (!files || !files.length) { alert('Pilih dulu file .txt (atau .zip berisi .txt).'); return Promise.resolve(null); }
    if (files.length > BULK_MAX_FILES) { alert('Maks ' + BULK_MAX_FILES + ' file. Kamu memilih ' + files.length + ' file.'); return Promise.resolve(null); }
    var over = files.filter(function (f) { return (f.size || f.text.length) > BULK_MAX_FILE_MB * 1024 * 1024; });
    if (over.length) { alert('File melebihi ' + BULK_MAX_FILE_MB + ' MB: ' + over.map(function (f) { return f.name; }).join(', ')); return Promise.resolve(null); }
    var totalBytes = files.reduce(function (s, f) { return s + (f.size || f.text.length); }, 0);
    if (totalBytes > BULK_MAX_TOTAL_MB * 1024 * 1024) { alert('Total melebihi ' + BULK_MAX_TOTAL_MB + ' MB.'); return Promise.resolve(null); }
    var prefix = ($('bulkPrefix').value || 'animasi').replace(/[^\w\-]+/g, '-');
    var start = parseInt($('bulkCounter').value, 10) || 1;
    var pad = $('bulkPad').checked;
    var width = pad ? String(start + files.length - 1).length : 0;
    function outName(i, ext) {
      var n = pad ? String(start + i).padStart(Math.max(2, width), '0') : String(start + i);
      return prefix + '-' + n + '.' + ext;
    }
    // Paksa setting batch: mode canvas + MP4 (Turbo bila bisa).
    // Pengaturan lain (resolusi/fps/durasi/bitrate/padding) mengikuti
    // pengaturan saat ini. Setting pengguna dikembalikan di akhir.
    var saved = { mode: S.mode, format: S.format, code: S.code, jsCode: S.jsCode };
    S.mode = 'canvas'; S.format = 'mp4';
    var results = [];
    var zip = new JSZip();
    var chain = Promise.resolve();
    log('Bulk render mulai: ' + files.length + ' file kode .txt → video, prefix "' + prefix + '", ' + S.width + '×' + S.height + ' · ' + S.fps + ' fps · ' + S.duration + ' dtk · padding ' + S.padMB + ' MB/video.');
    files.forEach(function (f, i) {
      chain = chain.then(function () {
        var slug = slugifyName(f.name);
        S.code = f.text; S.jsCode = f.text;
        setMode('canvas');
        var t0 = Date.now();
        return renderAll({ baseName: slug, quiet: true }).then(function (res) {
          var wallSec = (Date.now() - t0) / 1000;
          if (!res || !res.blob) {
            results.push({ name: f.name, slug: slug, ok: false, path: null, targetSec: S.duration, wallSec: +wallSec.toFixed(2) });
            log('Bulk [' + (i + 1) + '/' + files.length + '] ' + f.name + ' — GAGAL dirender (cek log di atas).');
            $('renderStatus').textContent = 'Bulk ' + (i + 1) + '/' + files.length + ': ' + f.name + ' — GAGAL.';
            return;
          }
          var ext = res.ext || 'mp4';
          var out = outName(i, ext);
          zip.file(out, res.blob);
          results.push({ name: f.name, slug: slug, ok: true, outName: out, path: res.path || '?', codec: res.codec || '', targetSec: S.duration, wallSec: +wallSec.toFixed(2), bytes: res.blob.size, ext: ext });
          log('Bulk [' + (i + 1) + '/' + files.length + '] ' + f.name + ' → ' + out + ' · jalur: ' + (res.path || '?') + ' · target ' + S.duration + ' dtk, wall ' + wallSec.toFixed(2) + ' dtk · ' + (res.blob.size / 1048576).toFixed(2) + ' MB.');
          $('renderStatus').textContent = 'Bulk ' + (i + 1) + '/' + files.length + ': ' + f.name + ' → ' + out + ' (' + (res.path || '?') + ')';
        });
      });
    });
    return chain.then(function () {
      S.mode = saved.mode; S.format = saved.format; S.code = saved.code; S.jsCode = saved.jsCode;
      compiledDraw = null; setMode(saved.mode); syncFormatUI();
      var okCount = results.filter(function (r) { return r.ok; }).length;
      if (!okCount) {
        log('Bulk selesai: semua file gagal dirender — ZIP tidak dibuat.');
        alert('Bulk gagal: semua file gagal dirender. Cek log.');
        return { results: results, zipBlob: null, zipName: null };
      }
      return zip.generateAsync({ type: 'blob' }).then(function (blob) {
        var zipName = prefix + '-bulk-' + okCount + '-video.zip';
        if (opts.downloadZip !== false) downloadBlob(blob, zipName);
        log('Bulk ZIP diunduh: ' + okCount + '/' + files.length + ' video dalam satu ZIP (' + zipName + ', ' + (blob.size / 1048576).toFixed(1) + ' MB).');
        $('renderStatus').textContent = 'Bulk selesai: ' + okCount + '/' + files.length + ' video dalam ' + zipName + '.';
        return { results: results, zipBlob: blob, zipName: zipName };
      });
    }).catch(function (e) {
      S.mode = saved.mode; S.format = saved.format; S.code = saved.code; S.jsCode = saved.jsCode;
      compiledDraw = null; setMode(saved.mode); syncFormatUI();
      log('Bulk gagal: ' + (e && e.message ? e.message : e));
      return { results: results, zipBlob: null, zipName: null, error: String(e && e.message ? e.message : e) };
    });
  }
  function readFileAsText(f) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve({ name: f.name, size: f.size, text: String(r.result || '') }); };
      r.onerror = function () { reject(new Error('Gagal membaca ' + f.name)); };
      r.readAsText(f);
    });
  }
  function runBulk() {
    var txtFiles = Array.prototype.slice.call(($('bulkTxtFiles').files || []));
    var zipFile = $('bulkZipFile').files && $('bulkZipFile').files[0];
    var reads = txtFiles.map(readFileAsText);
    if (zipFile) {
      reads.push(JSZip.loadAsync(zipFile).then(function (zip) {
        var names = Object.keys(zip.files).filter(function (n) { return /\.txt$/i.test(n) && !zip.files[n].dir; });
        return Promise.all(names.map(function (n) {
          return zip.files[n].async('string').then(function (t) { return { name: n.split('/').pop(), size: t.length, text: t }; });
        }));
      }).catch(function (e) { log('Bulk: file ZIP tidak bisa dibaca (' + (e && e.message ? e.message : e) + ').'); alert('File ZIP tidak bisa dibaca.'); return []; }));
    }
    Promise.all(reads).then(function (groups) {
      var files = [];
      groups.forEach(function (g) { files = files.concat(g); });
      if (!files.length) { alert('Pilih dulu file .txt (atau .zip berisi .txt).'); return; }
      runBulkWithFiles(files, { downloadZip: true });
    });
  }
  function refreshBulkFileList() {
    var host = $('bulkFileList');
    var txtFiles = Array.prototype.slice.call(($('bulkTxtFiles').files || []));
    var zipFile = $('bulkZipFile').files && $('bulkZipFile').files[0];
    var lines = txtFiles.map(function (f) { return f.name + ' (' + (f.size / 1024).toFixed(0) + ' KB)'; });
    if (!lines.length && !zipFile) { host.textContent = 'Belum ada file dipilih.'; return; }
    if (zipFile) {
      lines.push(zipFile.name + ' (ZIP — isinya dibaca saat tombol ditekan)');
      host.textContent = lines.join('\n');
      if (typeof JSZip !== 'undefined') {
        JSZip.loadAsync(zipFile).then(function (zip) {
          var names = Object.keys(zip.files).filter(function (n) { return /\.txt$/i.test(n) && !zip.files[n].dir; });
          host.textContent = (txtFiles.map(function (f) { return f.name; }).join('\n') + (txtFiles.length ? '\n' : '')) + zipFile.name + ' berisi ' + names.length + ' file .txt:\n' + names.join('\n');
        }).catch(function () { /* biarkan teks awal */ });
      }
      return;
    }
    host.textContent = lines.join('\n');
  }

  /* ---------------- autotest (?autotest=1, headless) ---------------- */
  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onload = function () { resolve(r.result); };
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
  }
  function runAutotest() {
    var out = { ok: false, steps: [] };
    var tTurbo0 = 0, tRt0 = 0, tTl0 = 0;
    function step(name, data) { out.steps.push({ name: name, data: data }); log('AUTOTEST ' + name + ': ' + JSON.stringify(data)); }
    setTimeout(function () {
      try {
        // 1) Brief contoh: Emerald Aurora Flow
        $('briefNiche').value = 'abstract';
        $('briefSubject').value = 'Emerald Aurora Flow';
        $('briefMood').value = 'calm';
        $('briefMotion').value = 'flowing waves';
        S.loop = 'seamless';
        $('briefPlatform').value = 'adobe';
        buildBrief();
        var m = currentMeta();
        var ssCsv = buildShutterstockCSV();
        step('brief', { title: m.title, titleLen: m.title.length, kwCount: m.keywords.length,
          descWords: m.description.split(/\s+/).filter(Boolean).length, category: m.category,
          filename: m.filename, shutterHeader: ssCsv.split('\n')[0], shutterRows: ssCsv.split('\n').length,
          adobeHeader: buildAdobeCSV().split('\n')[0] });
        // 2) QA contoh draw-v3 (default) — draw-v3 loop internal 10 detik,
        // jadi durasi ekspor diset 10 dtk agar titik loop sejajar.
        S.duration = 10; $('durationRange').value = 10; syncConfigUI();
        runQA().then(function (qa1) {
          var fl1 = qa1 ? qa1.checks.filter(function (c) { return c.id === 'flicker'; })[0] : null;
          step('qa_example', qa1 ? { score: qa1.score, verdict: qa1.verdict, loopDiff: +qa1.loopDiff.toFixed(2), loopSim: +qa1.loopSim.toFixed(1), motion: +qa1.motion.toFixed(2), maxJump: +qa1.maxJump.toFixed(1), flickerStatus: fl1 ? fl1.status : null, flickerDetail: fl1 ? fl1.detail : null, fails: qa1.checks.filter(function (c) { return c.status === 'fail'; }).map(function (c) { return c.id; }) } : null);
          // 3) QA kode kosong hitam
          S.code = 'function draw(ctx, time, width, height) {\n  ctx.fillStyle = "#000000";\n  ctx.fillRect(0, 0, width, height);\n}\n';
          setMode('canvas');
          return runQA();
        }).then(function (qa2) {
          step('qa_blank', qa2 ? { score: qa2.score, verdict: qa2.verdict, fails: qa2.checks.filter(function (c) { return c.status === 'fail'; }).map(function (c) { return c.id; }) } : null);
          // 3b) Bobot pass maksimal QA harus 100 (dulu 97).
          step('qa_maxweight', { maxWeight: qaMaxWeight(), weights: QA_WEIGHTS });
          // 3c) Prompt AI: modal 4 tab menghasilkan prompt + variasi scene=1.
          (function () {
            var paOk = !!window.RJ_PROMPT_AI;
            var lens = {};
            if (paOk) {
              $('btnPromptAI').click();
              lens.modalOpen = $('modalPromptAI').classList.contains('open');
              lens.template = $('paOutTemplate').value;
              lens.single = $('psOut').value;
              lens.icon = $('piOut').value;
              lens.footage = $('pfOut').value;
              $('psScenes').value = '1'; $('psBg').value = 'transparent';
              $('psScenes').dispatchEvent(new Event('input', { bubbles: true }));
              lens.singleScene1 = $('psOut').value;
              closeModal('modalPromptAI');
            }
            step('promptai', { loaded: paOk, modalOpen: !!lens.modalOpen,
              templateLen: (lens.template || '').length, templateHasPro: (lens.template || '').indexOf('ATURAN KUALITAS PRO') !== -1,
              singleLen: (lens.single || '').length, singleHasQuality: (lens.single || '').indexOf('KUALITAS VIDEO') !== -1,
              singleScene1Line: (lens.singleScene1 || '').indexOf('Jika jumlah scene hanya 1') !== -1,
              iconLen: (lens.icon || '').length, iconHasConfig: (lens.icon || '').indexOf('ICON_COUNT:') !== -1,
              footageLen: (lens.footage || '').length, footageHasConfig: (lens.footage || '').indexOf('FORMAT:') !== -1 });
          })();
          // 4) Render pembanding 2 dtk 1280x720 30fps dari draw-v3 (Turbo)
          S.code = window.RJ_EXAMPLES.newYear2027; setMode('canvas');
          S.duration = 2; $('durationRange').value = 2;
          S.format = 'mp4'; S.engine = 'turbo'; S.padMB = 0;
          setRes(720); syncFormatUI(); syncConfigUI();
          tTurbo0 = Date.now();
          return renderAll();
        }).then(function (res) {
          if (!res || !res.blob) { step('render', { error: 'no blob' }); }
          else {
            return blobToBase64(res.blob).then(function (b64) {
              step('render', { bytes: res.blob.size, mime: res.mime, ext: res.ext, path: res.path || null, targetSec: 2, wallSec: +((Date.now() - tTurbo0) / 1000).toFixed(2), base64: b64 });
            });
          }
        }).then(function () {
          // 5) Pacing Real-time: kode ringan 3 dtk, engine realtime
          S.code = 'function draw(ctx, time, width, height) {\n  var g = ctx.createLinearGradient(0, 0, width, height);\n  g.addColorStop(0, "#0B3D2E"); g.addColorStop(1, "#10B981");\n  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);\n  ctx.fillStyle = "#A7F3D0";\n  ctx.beginPath(); ctx.arc(width / 2 + Math.sin(time * 2) * 80, height / 2, 60, 0, Math.PI * 2); ctx.fill();\n}\n';
          setMode('canvas');
          S.duration = 3; $('durationRange').value = 3;
          S.format = 'mp4'; S.engine = 'realtime'; S.padMB = 0;
          setRes(720); syncFormatUI(); syncConfigUI();
          tRt0 = Date.now();
          return renderAll().then(function (res) {
            if (!res || !res.blob) { step('realtime', { error: 'no blob' }); return null; }
            return blobToBase64(res.blob).then(function (b64) {
              step('realtime', { bytes: res.blob.size, mime: res.mime, ext: res.ext, path: res.path || null, targetSec: 3, wallSec: +((Date.now() - tRt0) / 1000).toFixed(2), base64: b64 });
            });
          });
        }).then(function () {
          // 6) Turbo ringan: kode ringan 3 dtk 1280x720 30fps
          S.code = 'function draw(ctx, time, width, height) {\n  var g = ctx.createLinearGradient(0, 0, width, height);\n  g.addColorStop(0, "#0B3D2E"); g.addColorStop(1, "#10B981");\n  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);\n  ctx.fillStyle = "#A7F3D0";\n  ctx.beginPath(); ctx.arc(width / 2 + Math.sin(time * 2) * 80, height / 2, 60, 0, Math.PI * 2); ctx.fill();\n}\n';
          setMode('canvas');
          S.duration = 3; $('durationRange').value = 3;
          S.format = 'mp4'; S.engine = 'turbo'; S.padMB = 0;
          setRes(720); syncFormatUI(); syncConfigUI();
          tTl0 = Date.now();
          return renderAll().then(function (res) {
            if (!res || !res.blob) { step('turbo_light', { error: 'no blob' }); return null; }
            return blobToBase64(res.blob).then(function (b64) {
              step('turbo_light', { bytes: res.blob.size, mime: res.mime, ext: res.ext, path: res.path || null, targetSec: 3, wallSec: +((Date.now() - tTl0) / 1000).toFixed(2), base64: b64 });
            });
          });
        }).then(function () {
          // 7) PNG SEQ 1 dtk 30fps = 30 file PNG (butuh Lifetime)
          S.license = 'lifetime'; applyLicenseUI();
          S.code = window.RJ_EXAMPLES.newYear2027; setMode('canvas');
          S.duration = 1; $('durationRange').value = 1;
          S.format = 'pngseq'; S.engine = 'turbo'; S.padMB = 0;
          setRes(720); syncFormatUI(); syncConfigUI();
          return renderAll().then(function (res) {
            var blob = (res && res.blob) ? res.blob : res;
            if (!blob || !(blob instanceof Blob)) { step('pngseq', { error: 'no blob' }); return null; }
            return JSZip.loadAsync(blob).then(function (zip) {
              var names = Object.keys(zip.files).filter(function (n) { return /\.png$/i.test(n); });
              // Cek signature PNG (89 50 4E 47) file pertama di dalam halaman;
              // base64 ZIP TIDAK dimasukkan ke autotestOut (30 PNG 720p bisa
              // puluhan MB dan membuat DOM membengkak).
              return zip.files[names[0]].async('uint8array').then(function (u8) {
                var sig = u8.length >= 4 && u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4E && u8[3] === 0x47;
                step('pngseq', { files: names.length, sample: names.slice(0, 2), firstBytes: u8.length, pngSignature: sig, zipBytes: blob.size });
              });
            });
          });
        }).then(function () {
          // 8) Bulk render 3 file .txt ringan (Turbo, 2 dtk, 720p)
          S.license = 'lifetime'; applyLicenseUI(); // Bulk hanya Lifetime; autotest memakai mode Lifetime lokal di tab ini
          S.duration = 2; $('durationRange').value = 2;
          S.format = 'mp4'; S.engine = 'turbo'; S.padMB = 0;
          setRes(720); syncFormatUI(); syncConfigUI();
          var files = [1, 2, 3].map(function (n) {
            return { name: 'bulk-test-' + n + '.txt', size: 0, text: 'function draw(ctx, time, width, height) {\n  var g = ctx.createLinearGradient(0, 0, width, height);\n  g.addColorStop(0, "#0B3D2E"); g.addColorStop(1, "#10B981");\n  ctx.fillStyle = g; ctx.fillRect(0, 0, width, height);\n  ctx.fillStyle = "#A7F3D0";\n  ctx.beginPath(); ctx.arc(width / 2 + Math.sin(time * 2 + ' + n + ') * 80, height / 2, 60, 0, Math.PI * 2); ctx.fill();\n}\n' };
          });
          return runBulkWithFiles(files, { downloadZip: false }).then(function (bulk) {
            if (!bulk || !bulk.zipBlob) { step('bulk', { error: 'no zip', results: bulk ? bulk.results : null }); return; }
            return blobToBase64(bulk.zipBlob).then(function (b64) {
              step('bulk', { count: bulk.results.length, okCount: bulk.results.filter(function (r) { return r.ok; }).length, results: bulk.results, zipBytes: bulk.zipBlob.size, zipBase64: b64 });
            });
          });
        }).then(function () {
          out.ok = true;
          $('autotestOut').textContent = JSON.stringify(out);
          document.title = 'AUTOTEST-DONE';
          log('AUTOTEST selesai.');
        }).catch(function (e) {
          step('error', { message: String(e && e.message ? e.message : e) });
          $('autotestOut').textContent = JSON.stringify(out);
          document.title = 'AUTOTEST-DONE';
        });
      } catch (e) {
        step('error', { message: String(e && e.message ? e.message : e) });
        $('autotestOut').textContent = JSON.stringify(out);
        document.title = 'AUTOTEST-DONE';
      }
    }, 800);
  }

  /* ---------------- init & wiring ---------------- */
  function init() {
    // contoh awal: draw-v3 milik user (examples.js — jangan diubah)
    S.code = (window.RJ_EXAMPLES && window.RJ_EXAMPLES.newYear2027) || JS_DEFAULT;
    S.svgCode = SVG_DEFAULT; S.jsCode = JS_DEFAULT;
    $('codeEditor').value = S.code;
    loadLicense();
    buildAssetSlots();
    buildPlatformButtons();
    setRes(1080);
    syncFormatUI(); syncConfigUI();
    // kategori + forbidden list
    var cat = $('metaCategory');
    CATEGORIES.forEach(function (c) { var o = document.createElement('option'); o.textContent = c; cat.appendChild(o); });
    cat.value = 'Backgrounds/Textures';
    var fl = $('forbiddenList');
    FORBIDDEN.forEach(function (f) {
      var s = document.createElement('span');
      s.className = 'fw'; s.setAttribute('data-fw', f.w); s.textContent = f.w; s.title = f.s;
      fl.appendChild(s);
    });
    // spesifikasi bantuan
    function fillSpecs(id, arr) {
      var ul = $(id); if (!ul) return;
      (arr || []).forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
    }
    fillSpecs('helpAdobe', SPECS.adobe);
    fillSpecs('helpShutter', SPECS.shutterstock);
    // muat brief tersimpan (bila ada) — brief tersimpan menang atas auto-isi.
    var savedBriefLoaded = !!loadBrief();
    if (savedBriefLoaded) log('Brief tersimpan dimuat dari localStorage.');
    // Nama file default di topbar — jangan biarkan "PROYEK —" kosong.
    if (!$('metaFilename').value) $('metaFilename').value = currentFilenameBase() + '.mp4';
    refreshMetaUI();
    log('RJ Motion Stock Flow v2 siap. Contoh New Year 2027 dimuat di editor.');
    log('MediaRecorder MP4 didukung: ' + (window.MediaRecorder ? (MediaRecorder.isTypeSupported('video/mp4') ? 'ya (video/mp4)' : 'tidak — fallback WebM') : 'tidak (browser ini).'));
    log('JSZip (PNG SEQ / Bulk ZIP): ' + (typeof JSZip !== 'undefined' ? 'tersedia.' : 'TIDAK terjangkau — cek koneksi internet.'));

    // ---- TOPBAR: Render & Periksa / Ekspor / Simpan Brief ----
    $('btnRenderAndCheck').addEventListener('click', renderAndCheck);
    $('btnTopExport').addEventListener('click', function () { syncExportUI(); openModal('modalExport'); });
    $('btnTopSaveBrief').addEventListener('click', function () { saveBrief(); alert('Brief disimpan di browser ini (localStorage).'); });
    $('topScoreChip').addEventListener('click', function () { setStep(3); });
    $('btnShortcuts').addEventListener('click', function () { openModal('modalShortcuts'); });

    // ---- REL KIRI: satu panel alat terbuka dalam satu waktu ----
    $$('#rail .rail-btn[data-toolpanel]').forEach(function (b) {
      b.addEventListener('click', function () { toggleToolPanel(b.getAttribute('data-toolpanel')); });
    });
    $('btnCollapsePanel').addEventListener('click', closeToolPanel);
    $('btnCloseTool').addEventListener('click', closeToolPanel);
    $('btnToggleInspector').addEventListener('click', toggleInspector);
    $('btnCloseInspector').addEventListener('click', closeInspector);
    $('drawerBackdrop').addEventListener('click', closeDrawers);
    $('btnFocusEditor').addEventListener('click', function () { $('codeEditor').focus(); });

    // ---- TAB EDITOR BAWAH: Kode / Konsol-Log ----
    $$('#editorTabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#editorTabs button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        $$('#editorStrip .dtab').forEach(function (d) { d.classList.remove('active'); });
        $('dtab-' + b.getAttribute('data-dtab')).classList.add('active');
      });
    });

    // ---- DRAG HANDLE: ubah tinggi strip editor (default 35%) ----
    (function () {
      var drag = $('editorDrag'), center = $('panelBuild'), strip = $('editorStrip');
      if (!drag || !center || !strip) return;
      drag.addEventListener('pointerdown', function (e) {
        e.preventDefault();
        var startY = e.clientY;
        var startH = strip.getBoundingClientRect().height;
        var totalH = center.getBoundingClientRect().height;
        function move(ev) {
          var pct = (startH + (startY - ev.clientY)) / totalH * 100;
          pct = Math.max(18, Math.min(65, pct));
          center.style.setProperty('--ed-h', pct.toFixed(1) + '%');
        }
        function up() {
          document.removeEventListener('pointermove', move);
          document.removeEventListener('pointerup', up);
        }
        document.addEventListener('pointermove', move);
        document.addEventListener('pointerup', up);
      });
    })();

    // ---- BRIEF ----
    $$('#paletteGrid .palette').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#paletteGrid .palette').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        S.palette = b.getAttribute('data-palette'); S.customPalette = null;
      });
    });
    ['customColor1', 'customColor2', 'customColor3'].forEach(function (id) {
      $(id).addEventListener('input', function () {
        S.customPalette = [$('customColor1').value, $('customColor2').value, $('customColor3').value];
        $$('#paletteGrid .palette').forEach(function (x) { x.classList.remove('active'); });
      });
    });
    $$('#loopSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#loopSeg button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); S.loop = b.getAttribute('data-loop');
      });
    });
    // ---- BRIEF AUTO-ISI: ganti niche / subjek / 🎲 Acak -> mood, gerak,
    // palet & loop terisi sendiri sesuai niche + kata kunci subjek. ----
    $('briefNiche').addEventListener('change', function () { applyBriefAuto('niche'); });
    $('briefSubject').addEventListener('change', function () { applyBriefAuto('subject'); });
    $('btnRandomSubject').addEventListener('click', function () {
      $('briefSubject').value = RANDOM_SUBJECTS[Math.floor(Math.random() * RANDOM_SUBJECTS.length)];
      applyBriefAuto('acak');
    });
    $('btnBuildBrief').addEventListener('click', buildBrief);
    // Auto-isi awal hanya bila tidak ada brief tersimpan (yang tersimpan menang).
    if (!savedBriefLoaded) applyBriefAuto('init');
    $$('#briefTabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#briefTabs button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        $$('#panelBrief .btab').forEach(function (t) { t.classList.remove('active'); });
        $('btab-' + b.getAttribute('data-btab')).classList.add('active');
      });
    });
    $('btnCopyPrompt').addEventListener('click', function () {
      var txt = $('briefPromptOut').value;
      if (!txt) { alert('Buat brief dulu (tombol “Buat Prompt & Metadata”).'); return; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { log('Prompt disalin (' + txt.length + ' karakter).'); });
      else { $('briefPromptOut').select(); document.execCommand('copy'); log('Prompt disalin.'); }
    });
    $('btnCopyMeta').addEventListener('click', function () {
      var m = currentMeta();
      var txt = 'Title: ' + m.title + '\nDescription: ' + m.description + '\nKeywords: ' + m.keywords.join(', ') + '\nCategory: ' + m.category + '\nFilename: ' + m.filename;
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(function () { log('Metadata disalin.'); });
      else { log('Clipboard tidak tersedia — salin manual dari kolom metadata.'); }
    });
    $('btnSaveBrief').addEventListener('click', function () { saveBrief(); alert('Brief disimpan di browser ini (localStorage).'); });
    ['metaTitle', 'metaDesc', 'metaKeywords', 'metaFilename'].forEach(function (id) {
      $(id).addEventListener('input', function () { refreshMetaUI(); checkForbidden(); });
    });
    $('metaCategory').addEventListener('change', refreshMetaUI);

    // ---- MODE & EDITOR ----
    $$('#modeSeg button').forEach(function (b) { b.addEventListener('click', function () { setMode(b.getAttribute('data-mode')); }); });
    $$('[data-svgpreset]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.svgCode = SVG_PRESETS[b.getAttribute('data-svgpreset')];
        $('codeEditor').value = S.svgCode; compiledDraw = null; lintCode(); drawPreview();
      });
    });
    var ed = $('codeEditor');
    ed.addEventListener('input', function () { setCurrentCode(ed.value); compiledDraw = null; lintCode(); });
    ed.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') { e.preventDefault(); var s = ed.selectionStart; ed.value = ed.value.slice(0, s) + '  ' + ed.value.slice(ed.selectionEnd); ed.selectionStart = ed.selectionEnd = s + 2; }
    });
    $('btnFormat').addEventListener('click', function () { ed.value = beautify(ed.value); setCurrentCode(ed.value); lintCode(); log('Format diterapkan.'); });
    $('btnBeautify').addEventListener('click', function () { ed.value = beautify(ed.value); setCurrentCode(ed.value); lintCode(); log('Beautify diterapkan.'); });
    $('btnClear').addEventListener('click', function () { if (confirm('Hapus semua kode di editor?')) { ed.value = ''; setCurrentCode(''); compiledDraw = null; lintCode(); } });
    $('btnPaste').addEventListener('click', function () {
      function afterPaste(text) {
        if (!text) { log('Paste: clipboard kosong / izin ditolak.'); return; }
        ed.value = text; setCurrentCode(text); compiledDraw = null; lintCode();
        var solid = /fillRect\(\s*0\s*,\s*0\s*,\s*width\s*,\s*height\s*\)/.test(text) || /fillStyle\s*=\s*['"]#[0-9a-fA-F]{6}['"]/.test(text);
        var fmt = solid ? 'mp4' : 'mov';
        if (isFree()) fmt = 'mp4';
        S.format = fmt; syncFormatUI();
        log('Paste: ' + text.length + ' karakter. Auto-detect latar: ' + (solid ? 'solid → format MP4.' : 'transparan → format MOV Alpha.') + (isFree() ? ' (Free: dipaksa MP4.)' : ''));
      }
      if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(afterPaste).catch(function () { log('Paste: izin clipboard ditolak browser. Tempel manual dengan Ctrl/Cmd+V.'); });
      else log('Paste: clipboard API tidak tersedia — tempel manual dengan Ctrl/Cmd+V.');
    });
    $('btnRenderPreview').addEventListener('click', function () {
      compiledDraw = null; lastFrameErr = '';
      if (!lintCode()) { log('Render Preview dibatalkan: kode belum CLEAN.'); return; }
      S.time = 0; drawPreview(); setPlaying(true);
      log('Render Preview: preview di-render ulang dari frame 0.');
    });
    $('btnLoadExample').addEventListener('click', function () {
      S.code = window.RJ_EXAMPLES.newYear2027; setMode('canvas');
      log('Contoh New Year 2027 dimuat ke editor.');
    });
    $('editorSize').addEventListener('change', function (e) {
      var h = { sm: '22%', md: '35%', lg: '50%', xl: '65%' }[e.target.value] || '35%';
      $('panelBuild').style.setProperty('--ed-h', h);
      log('Tinggi editor: ' + h + ' dari area tengah.');
    });
    $('btnSampleAssets2').addEventListener('click', loadSampleAssets);

    // layer
    $$('[data-add-layer]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.layers.push(layerDefaults(b.getAttribute('data-add-layer')));
        renderLayerList(); drawPreview();
        log('Layer ditambah (' + b.getAttribute('data-add-layer') + '). Total: ' + S.layers.length + '.');
      });
    });
    renderLayerList();

    // ---- VIEWPORT ----
    $('btnPlay').addEventListener('click', function () { setPlaying(!S.playing); });
    $('btnRestart').addEventListener('click', function () { S.time = 0; drawPreview(); syncSeek(); log('Preview diulang dari awal.'); });
    $('btnCover75').addEventListener('click', function () { S.time = 7.5; S.coverTime = 7.5; $('coverTime').value = 7.5; $('coverTimeLabel').textContent = '7.5 detik'; drawPreview(); syncSeek(); log('Lompat ke frame 7.5 detik (cover).'); });
    $('btnFullscreen').addEventListener('click', function () {
      var st = $('stage');
      if (document.fullscreenElement) document.exitFullscreen();
      else if (st.requestFullscreen) st.requestFullscreen();
    });
    $('seekBar').addEventListener('input', function (e) { S.time = parseFloat(e.target.value) || 0; setPlaying(false); drawPreview(); syncSeek(); });
    $('bgSelect').addEventListener('change', function (e) {
      S.bg = e.target.value;
      var st = $('stage');
      st.className = 'stage' + (S.bg === 'checker' ? ' checker' : S.bg === 'green' ? ' green' : S.bg === 'blue' ? ' blue' : '');
      drawPreview();
      log('Latar viewport: ' + S.bg + '.');
    });
    $('btnGrid').addEventListener('click', toggleGrid);
    $('gridMode').addEventListener('change', function (e) { S.grid.mode = e.target.value; drawGridOverlay(); });
    $('gridColor').addEventListener('change', function (e) { S.grid.color = e.target.value; drawGridOverlay(); });
    $('gridOpacity').addEventListener('change', function (e) { S.grid.opacity = parseFloat(e.target.value); drawGridOverlay(); });
    document.addEventListener('keydown', function (e) {
      // Esc menutup drawer / modal — berlaku juga dari dalam input.
      if (e.key === 'Escape') {
        var anyModal = $$('.modal-back.open');
        if (anyModal.length) { anyModal.forEach(function (m) { m.classList.remove('open'); }); return; }
        closeDrawers(); return;
      }
      // Ctrl/Cmd+Enter berlaku juga dari dalam editor/textarea.
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); renderAndCheck(); return; }
      var tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key === 'g' || e.key === 'G') toggleGrid();
      if (e.key === ' ') { e.preventDefault(); setPlaying(!S.playing); }
      if (e.key === '?') { e.preventDefault(); openModal('modalShortcuts'); }
    });
    function toggleGrid() {
      S.grid.on = !S.grid.on; drawGridOverlay();
      $('btnGrid').textContent = S.grid.on ? '▦ Grid: ON (G)' : '▦ Grid (G)';
      log('Grid ' + (S.grid.on ? 'aktif (' + S.grid.mode + ').' : 'nonaktif.'));
    }
    $('btnRefreshStrip').addEventListener('click', function () { refreshFilmstrip(); log('Contact sheet diperbarui.'); });
    $('btnToggleStrip').addEventListener('click', function () {
      var card = document.querySelector('.stage-card');
      var collapsed = card.classList.toggle('strip-collapsed');
      $('btnToggleStrip').textContent = collapsed ? '▸' : '▾';
      $('btnToggleStrip').title = collapsed ? 'Tampilkan contact sheet' : 'Lipat / tampilkan contact sheet';
      log('Contact sheet ' + (collapsed ? 'dilipat.' : 'ditampilkan.'));
    });

    // ---- CONFIG (preset resolusi sudah digabung ke seg Resolusi;
    // [data-preset] dihapus dari HTML — preset platform di
    // applyPlatformPreset tetap menyinkronkan seg Resolusi) ----
    $$('#ratioSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#ratioSeg button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); setRes(S.height);
      });
    });
    $$('#resSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#resSeg button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); setRes(parseInt(b.getAttribute('data-res'), 10));
        enforceFreeLimits();
      });
    });
    $$('#fpsSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#fpsSeg button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); S.fps = parseInt(b.getAttribute('data-fps'), 10); syncConfigUI();
      });
    });
    $('durationRange').addEventListener('input', function (e) { S.duration = parseInt(e.target.value, 10); syncConfigUI(); enforceFreeLimits(); });
    $('grainRange').addEventListener('input', function (e) { S.grain = parseInt(e.target.value, 10); syncConfigUI(); });
    $('zoomRange').addEventListener('input', function (e) { S.zoom = parseFloat(e.target.value); syncConfigUI(); });
    $('padRange').addEventListener('input', function (e) { S.padMB = parseInt(e.target.value, 10); syncConfigUI(); });
    $$('#formatSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        S.format = b.getAttribute('data-format');
        if (isFree() && S.format !== 'mp4') { alert('Format ini hanya untuk Lifetime. Mode Free hanya MP4.'); S.format = 'mp4'; }
        syncFormatUI(); syncConfigUI();
      });
    });
    $$('#engineSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#engineSeg button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); S.engine = b.getAttribute('data-engine');
      });
    });

    // ---- QA ----
    $('btnRunQA').addEventListener('click', function () { runQA(); });
    $('chkIntentionalText').addEventListener('change', function () { if (S.qa) runQA(); });
    $('btnGoExport').addEventListener('click', function () { setStep(4); });

    // ---- EKSPOR (modal) ----
    $('btnRender').addEventListener('click', function () { renderAll(); });
    $('btnDownloadCover').addEventListener('click', downloadCover);
    $$('#coverFormatSeg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#coverFormatSeg button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active'); S.coverFormat = b.getAttribute('data-cf');
      });
    });
    $('coverScale').addEventListener('input', function (e) { S.coverScale = parseInt(e.target.value, 10); $('coverScaleLabel').textContent = S.coverScale + '×'; });
    $('coverTime').addEventListener('input', function (e) { S.coverTime = parseFloat(e.target.value); $('coverTimeLabel').textContent = S.coverTime + ' detik'; });
    function dlMeta(kind) {
      var missing = validateMeta();
      if (missing.length) { alert('Metadata belum lengkap — yang kurang: ' + missing.join('; ') + '.'); syncExportUI(); return; }
      var name = currentFilenameBase();
      if (kind === 'json') downloadBlob(new Blob([buildMetaJSON()], { type: 'application/json' }), name + '-metadata.json');
      if (kind === 'adobe') downloadBlob(new Blob([buildAdobeCSV()], { type: 'text/csv' }), name + '-metadata-adobe.csv');
      if (kind === 'shutter') downloadBlob(new Blob([buildShutterstockCSV()], { type: 'text/csv' }), name + '-metadata-shutterstock.csv');
      if (kind === 'generic') downloadBlob(new Blob([buildGenericCSV()], { type: 'text/csv' }), name + '-metadata.csv');
      log('Metadata diunduh (' + kind + ').');
    }
    $('btnDlMetaJson').addEventListener('click', function () { dlMeta('json'); });
    $('btnDlMetaAdobe').addEventListener('click', function () { dlMeta('adobe'); });
    $('btnDlMetaShutter').addEventListener('click', function () { dlMeta('shutter'); });
    $('btnDlMetaCsv').addEventListener('click', function () { dlMeta('generic'); });

    // ---- LOGS ----
    $('btnClearLogs').addEventListener('click', function () { logLines = []; $('logBox').textContent = ''; });
    $('btnDownloadLogs').addEventListener('click', function () {
      downloadBlob(new Blob([logLines.join('\n')], { type: 'text/plain' }), 'rj-motion-logs.txt');
    });

    // ---- BULK (batch render video dari file kode .txt) ----
    $('bulkTxtFiles').addEventListener('change', refreshBulkFileList);
    $('bulkZipFile').addEventListener('change', refreshBulkFileList);
    $('btnBulkStart').addEventListener('click', runBulk);

    // ---- PROMPT AI (modal 4 tab: template / single / icon / footage) ----
    // Builder + data ada di window.RJ_PROMPT_AI (assets/js/prompt-ai.js).
    var PA = window.RJ_PROMPT_AI || null;
    function paFillSelect(id, arr, selected) {
      var el = $(id); if (!el) return;
      el.innerHTML = '';
      arr.forEach(function (v) {
        var o = document.createElement('option');
        o.value = v; o.textContent = v;
        if (selected != null && String(v) === String(selected)) o.selected = true;
        el.appendChild(o);
      });
    }
    function paFillBg(id, selected) {
      var el = $(id); if (!el) return;
      el.innerHTML = '';
      PA.BG_OPTIONS.forEach(function (b) {
        var o = document.createElement('option');
        o.value = b.id; o.textContent = b.label;
        if (b.id === selected) o.selected = true;
        el.appendChild(o);
      });
    }
    function paFillCount() {
      var el = $('piCount'); el.innerHTML = '';
      PA.ICON_COUNTS.forEach(function (c) {
        var o = document.createElement('option');
        o.value = String(c.n); o.textContent = c.label;
        if (c.n === 1) o.selected = true;
        el.appendChild(o);
      });
    }
    function paFillChips(id, arr, cls) {
      var el = $(id); el.innerHTML = '';
      arr.forEach(function (v) {
        var lab = document.createElement('label');
        var c = document.createElement('input');
        c.type = 'checkbox'; c.className = cls; c.value = v;
        lab.appendChild(c); lab.appendChild(document.createTextNode(v));
        el.appendChild(lab);
      });
    }
    function paRatio(group) {
      var b = document.querySelector('.pa-ratio[data-pa-ratio-group="' + group + '"] button.active');
      return b ? b.getAttribute('data-ratio') : '16:9';
    }
    function paChecked(containerId) {
      return $$('#' + containerId + ' input:checked').map(function (c) { return c.value; });
    }
    function paBuildTemplate() {
      var out = PA.buildTemplate({
        tema: $('paTheme').value, duration: $('paDuration').value, scenes: $('paScenes').value,
        style: $('paStyle').value, ratio: paRatio('template'), resHeight: $('paRes').value,
        bg: $('paBg').value
      });
      $('paOutTemplate').value = out; return out;
    }
    function paBuildSingle() {
      var out = PA.buildSingle({
        tema: $('psTheme').value, konsep: $('psKonsep').value, duration: $('psDuration').value,
        scenes: $('psScenes').value, style: $('psStyle').value, ratio: paRatio('single'),
        resHeight: S.height, bg: $('psBg').value
      });
      $('psOut').value = out; return out;
    }
    function paBuildIcon() {
      var out = PA.buildIcon({
        icon: $('piIcon').value, style: $('piStyle').value, anim: $('piAnim').value,
        count: $('piCount').value, loop: $('piLoop').value, palette: $('piPalette').value,
        accents: paChecked('piAccents'), duration: $('piDuration').value,
        ratio: paRatio('icon'), resHeight: S.height, bg: $('piBg').value
      });
      $('piOut').value = out; return out;
    }
    function paBuildFootage() {
      var out = PA.buildFootage({
        tema: $('pfTheme').value, type: $('pfType').value, camera: $('pfCamera').value,
        mood: $('pfMood').value, speed: $('pfSpeed').value, density: $('pfDensity').value,
        palette: $('pfPalette').value, fx: paChecked('pfFx'), duration: $('pfDuration').value,
        ratio: paRatio('footage'), resHeight: S.height, bg: $('pfBg').value
      });
      $('pfOut').value = out; return out;
    }
    function paBuildAll() {
      if (!PA) return;
      paBuildTemplate(); paBuildSingle(); paBuildIcon(); paBuildFootage();
    }
    // Terapkan pengaturan prompt ke studio aktif (durasi, rasio, resolusi, format).
    function paApplySync(s) {
      $$('#ratioSeg button').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-ratio') === s.ratio); });
      $$('#resSeg button').forEach(function (b) { b.classList.toggle('active', parseInt(b.getAttribute('data-res'), 10) === s.resHeight); });
      setRes(s.resHeight);
      S.duration = s.duration; $('durationRange').value = s.duration; syncConfigUI();
      S.format = s.format; syncFormatUI();
      enforceFreeLimits();
      drawPreview();
    }
    function paCopy(outId, statusId, sync) {
      var txt = $(outId).value;
      if (!txt) return;
      var done = function () {
        var st = $(statusId);
        st.textContent = 'BERHASIL DISALIN!';
        setTimeout(function () { st.textContent = ''; }, 2500);
        paApplySync(sync);
        log('Prompt AI disalin (' + txt.length + ' karakter). Pengaturan studio disinkronkan: ' + sync.duration + ' dtk · ' + sync.ratio + ' · ' + sync.resHeight + 'p · ' + sync.format.toUpperCase() + '.');
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done).catch(function () { $(outId).select(); document.execCommand('copy'); done(); });
      else { $(outId).select(); document.execCommand('copy'); done(); }
    }
    function paSyncTemplate() { return PA.syncFromPrompt({ duration: $('paDuration').value, ratio: paRatio('template'), resHeight: $('paRes').value, bg: $('paBg').value }); }
    function paSyncSingle() { return PA.syncFromPrompt({ duration: $('psDuration').value, ratio: paRatio('single'), resHeight: S.height, bg: $('psBg').value }); }
    function paSyncIcon() { return PA.syncFromPrompt({ duration: $('piDuration').value, ratio: paRatio('icon'), resHeight: S.height, bg: $('piBg').value }); }
    function paSyncFootage() { return PA.syncFromPrompt({ duration: $('pfDuration').value, ratio: paRatio('footage'), resHeight: S.height, bg: $('pfBg').value }); }
    // Dropdown preset spesifik: hanya kategori terverifikasi yang punya daftar.
    function paRefreshPick(kind) {
      var catEl = kind === 'theme' ? $('paThemeCat') : $('paStyleCat');
      var pickEl = kind === 'theme' ? $('paThemePick') : $('paStylePick');
      var noteEl = kind === 'theme' ? $('paThemeNote') : $('paStyleNote');
      var presets = kind === 'theme' ? PA.THEME_PRESETS : PA.STYLE_PRESETS;
      // Tema: gabungkan preset terverifikasi situs asli + preset buatan Stock Flow.
      var list = kind === 'theme' ? PA.themeList(catEl.value) : (presets[catEl.value] || []);
      pickEl.innerHTML = '';
      var ph = document.createElement('option');
      ph.value = '';
      ph.textContent = list.length ? '— Pilih preset —' : '— Belum ada preset terverifikasi —';
      pickEl.appendChild(ph);
      list.forEach(function (v) { var o = document.createElement('option'); o.value = v; o.textContent = v; pickEl.appendChild(o); });
      if (kind === 'theme' && (PA.THEME_PRESETS_SF[catEl.value] || []).length) {
        noteEl.textContent = 'Preset New Year 2027 buatan Stock Flow (diferensiasi v2) — bukan preset situs asli.';
      } else {
        noteEl.textContent = list.length ? '' : 'Preset kategori ini belum terverifikasi — ketik bebas di kolom di atas.';
      }
    }
    // Cari preset: substring, maks 5 hasil, klik hasil mengisi field.
    function paWireSearch(searchId, resultsId, getList, onPick) {
      var s = $(searchId), box = $(resultsId);
      s.addEventListener('input', function () {
        var list = getList();
        var hits = PA.searchPresets(list, s.value);
        box.innerHTML = '';
        if (!s.value.trim()) { box.classList.remove('open'); return; }
        if (!list.length) {
          var n = document.createElement('div'); n.className = 'pa-note';
          n.textContent = 'Preset kategori ini belum terverifikasi — ketik bebas di kolom di atas.';
          box.appendChild(n);
        } else if (!hits.length) {
          var n2 = document.createElement('div'); n2.className = 'pa-note';
          n2.textContent = 'Tidak ada preset yang cocok.';
          box.appendChild(n2);
        } else {
          hits.forEach(function (h) {
            var b = document.createElement('button'); b.type = 'button'; b.textContent = h;
            b.addEventListener('click', function () { onPick(h); box.classList.remove('open'); s.value = ''; });
            box.appendChild(b);
          });
        }
        box.classList.add('open');
      });
      document.addEventListener('click', function (e) {
        if (e.target !== s && !box.contains(e.target)) box.classList.remove('open');
      });
    }
    if (PA) {
      paFillSelect('paThemeCat', PA.THEME_CATEGORIES, 'Business & Finance');
      paFillSelect('paStyleCat', PA.STYLE_CATEGORIES, 'Vector & Flat Design');
      paFillSelect('paDuration', PA.DURATIONS.map(String), '10');
      paFillSelect('piDuration', PA.ICON_DURATIONS.map(String), '10');
      paFillSelect('pfDuration', PA.ICON_DURATIONS.map(String), '10');
      paFillSelect('piStyle', PA.ICON_STYLES, 'Flat');
      paFillSelect('piAnim', PA.ICON_ANIMS, 'Bounce');
      paFillCount();
      paFillSelect('piLoop', PA.LOOP_MODES, 'Seamless loop');
      paFillSelect('piPalette', PA.PALETTES, 'Bebas / pilihan AI');
      paFillSelect('pfType', PA.FOOTAGE_TYPES, 'Aurora / Langit Malam');
      paFillSelect('pfCamera', PA.CAMERA_MOVES, 'Slow zoom in');
      paFillSelect('pfMood', PA.MOODS, 'Calm & elegan');
      paFillSelect('pfSpeed', PA.SPEEDS, 'Lambat');
      paFillSelect('pfDensity', PA.DENSITIES, 'Sedang (seimbang)');
      paFillSelect('pfPalette', PA.PALETTES, 'Bebas / pilihan AI');
      paFillBg('paBg', 'ai'); paFillBg('psBg', 'ai'); paFillBg('piBg', 'transparent'); paFillBg('pfBg', 'dark');
      paFillChips('piAccents', PA.ICON_ACCENTS, 'pa-accent');
      paFillChips('pfFx', PA.FX_LAYERS, 'pa-fx');
      paRefreshPick('theme'); paRefreshPick('style');
      $('paThemeCat').addEventListener('change', function () { paRefreshPick('theme'); paBuildAll(); });
      $('paStyleCat').addEventListener('change', function () { paRefreshPick('style'); paBuildAll(); });
      $('paThemePick').addEventListener('change', function () { if (this.value) { $('paTheme').value = this.value; paBuildAll(); } });
      $('paStylePick').addEventListener('change', function () { if (this.value) { $('paStyle').value = this.value; paBuildAll(); } });
      paWireSearch('paThemeSearch', 'paThemeResults', function () { return PA.themeList($('paThemeCat').value); }, function (h) { $('paTheme').value = h; $('paThemePick').value = h; paBuildAll(); });
      paWireSearch('paStyleSearch', 'paStyleResults', function () { return PA.STYLE_PRESETS[$('paStyleCat').value] || []; }, function (h) { $('paStyle').value = h; $('paStylePick').value = h; paBuildAll(); });
      $$('#promptAiTabs button').forEach(function (b) {
        b.addEventListener('click', function () {
          $$('#promptAiTabs button').forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active');
          $$('#modalPromptAI .mtab').forEach(function (m) { m.classList.remove('active'); });
          $('ptab-' + b.getAttribute('data-ptab')).classList.add('active');
          paBuildAll();
        });
      });
      $$('.pa-ratio button').forEach(function (b) {
        b.addEventListener('click', function () {
          $$('button', b.parentElement).forEach(function (x) { x.classList.remove('active'); });
          b.classList.add('active'); paBuildAll();
        });
      });
      $$('[data-ps-dur]').forEach(function (b) {
        b.addEventListener('click', function () { $('psDuration').value = b.getAttribute('data-ps-dur'); paBuildAll(); });
      });
      $$('#modalPromptAI input, #modalPromptAI select').forEach(function (el) {
        el.addEventListener('input', paBuildAll);
        el.addEventListener('change', paBuildAll);
      });
      $('paCopyTemplate').addEventListener('click', function () { paBuildTemplate(); paCopy('paOutTemplate', 'paStatusTemplate', paSyncTemplate()); });
      $('psCopy').addEventListener('click', function () { paBuildSingle(); paCopy('psOut', 'psStatus', paSyncSingle()); });
      $('piCopy').addEventListener('click', function () { paBuildIcon(); paCopy('piOut', 'piStatus', paSyncIcon()); });
      $('pfCopy').addEventListener('click', function () { paBuildFootage(); paCopy('pfOut', 'pfStatus', paSyncFootage()); });
      paBuildAll();
    } else {
      log('Prompt AI: prompt-ai.js tidak termuat — modal Prompt AI tidak aktif.');
    }
    $('btnPromptAI').addEventListener('click', function () {
      if (!PA) { alert('Prompt AI tidak termuat (prompt-ai.js).'); return; }
      paBuildAll(); openModal('modalPromptAI');
    });

    // ---- MODAL LAIN ----
    $('btnHelp').addEventListener('click', function () { openModal('modalHelp'); });
    $('btnHelpMov').addEventListener('click', function () { closeModal('modalHelp'); openModal('modalMov'); });
    $('btnLicense').addEventListener('click', function () { applyLicenseUI(); openModal('modalLicense'); });
    $$('[data-close]').forEach(function (b) {
      b.addEventListener('click', function () { closeModal(b.getAttribute('data-close')); });
    });
    $$('.modal-back').forEach(function (m) {
      m.addEventListener('click', function (e) { if (e.target === m) m.classList.remove('open'); });
    });
    $$('#movTabs button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('#movTabs button').forEach(function (x) { x.classList.remove('active'); });
        b.classList.add('active');
        $$('#modalMov .mtab').forEach(function (m) { m.classList.remove('active'); });
        $('mtab-' + b.getAttribute('data-mtab')).classList.add('active');
      });
    });

    // ---- LISENSI ----
    $('btnActivate').addEventListener('click', function () {
      var code = ($('licenseCode').value || '').trim().toUpperCase();
      var prefix = (CFG.LICENSE_KEY_PREFIX || 'RJ-LIFE-');
      var ok = code.indexOf(prefix) === 0 && code.length > prefix.length + 3 && /^[A-Z0-9-]+$/.test(code);
      if (!ok) { alert('Kode tidak valid. Format: ' + prefix + 'xxxx (contoh: ' + prefix + 'A1B2).'); log('Aktivasi gagal: format kode salah.'); return; }
      try { localStorage.setItem('rjmotion_license', JSON.stringify({ type: 'lifetime', code: code, at: new Date().toISOString() })); } catch (e) {}
      S.license = 'lifetime'; applyLicenseUI();
      log('Lisensi Lifetime diaktifkan (validasi lokal placeholder, kode disimpan di localStorage).');
      alert('Lisensi Lifetime aktif. Semua batas dibuka.');
      closeModal('modalLicense');
    });
    $('btnRemoveLicense').addEventListener('click', function () {
      try { localStorage.removeItem('rjmotion_license'); } catch (e) {}
      S.license = 'free'; applyLicenseUI(); enforceFreeLimits();
      log('Lisensi dihapus — kembali ke mode Free.');
    });

    // preview awal + contact sheet
    lintCode();
    drawPreview();
    setPlaying(true);
    refreshFilmstrip();

    // autotest headless (?autotest=1)
    if (window.location.search.indexOf('autotest') !== -1) runAutotest();
  }
  document.addEventListener('DOMContentLoaded', init);
})();
