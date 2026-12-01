/* RJ Motion — Stock Flow: PROMPT AI (4 tab).
   File murni (tanpa DOM): data preset + pembangun teks prompt.
   Dipakai app.js untuk modal PROMPT AI; bisa diuji langsung di Node
   (window.RJ_PROMPT_AI, plus module.exports bila tersedia).
   TEKS VERBATIM (2026-11-30): isi prompt di sini sama kata per kata
   dengan yang di-generate https://motion.loncengstock.my.id/
   (modal PROMPT PEMBUAT KODE CANVAS AI) — didokumentasikan browser-task
   28d5da0e: role line, parameter, ATURAN KONSEP, KUALITAS VIDEO,
   ATURAN KODE, ATURAN BACKGROUND, STRUKTUR KODE WAJIB, INSTRUKSI
   EKSEKUSI, ATURAN KHUSUS, dan blok CONFIG. Satu-satunya tambahan
   adalah seksi "ATURAN KUALITAS PRO (tambahan Stock Flow)".
   Yang TIDAK sempat tertangkap verbatim (tidak di-generate di sesi
   browser): aturan background Light Clean, Gradient, dan Green/Blue
   Screen — ketiganya ditulis ulang dengan gaya yang sama (3 butir "·").
   Hanya daftar preset yang terverifikasi yang dimasukkan (lihat
   THEME_PRESETS / STYLE_PRESETS); kategori lain sengaja kosong. */
(function () {
  'use strict';

  var PA = {};

  /* ---------------- data ---------------- */
  PA.BG_OPTIONS = [
    { id: 'ai', label: 'Bebas AI (Default)', value: 'Bebas AI (Default)', longValue: 'Bebas / Disesuaikan secara artistik oleh AI', format: 'mp4' },
    { id: 'transparent', label: 'Transparan', value: 'Transparan / Alpha Channel (Clean Canvas Tanpa Background)', longValue: 'Transparan / Alpha Channel (Clean Canvas Tanpa Background)', format: 'mov' },
    { id: 'green', label: 'Green Screen', value: 'Green Screen', longValue: 'Green Screen Chroma Key (#00FF00) - Standar Transparansi / Keying Microstock', format: 'mp4' },
    { id: 'dark', label: 'Dark Modern', value: 'Dark Modern', longValue: 'Dark Modern Premium (#0a0d14 / Deep Black)', format: 'mp4' },
    { id: 'light', label: 'Light Clean', value: 'Light Clean', longValue: 'Light Clean Minimalist (#FFFFFF / Off-White)', format: 'mp4' },
    { id: 'gradient', label: 'Gradient', value: 'Gradient', longValue: 'Modern Aesthetic Gradient', format: 'mp4' },
    { id: 'blue', label: 'Blue Screen', value: 'Blue Screen', longValue: 'Blue Screen Chroma Key (#0000FF) - Alternatif Chroma Key', format: 'mp4' }
  ];
  PA.RESOLUTIONS = [
    { h: 1080, label: '1080p Full HD' },
    { h: 720, label: '720p HD' },
    { h: 1440, label: '2K (Quad HD)' },
    { h: 2160, label: '4K (Ultra HD)' }
  ];
  PA.RATIOS = ['16:9', '9:16', '1:1'];
  PA.DURATIONS = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
  PA.ICON_DURATIONS = [5, 8, 10, 15, 20, 30];

  // Preset TERVERIFIKASI (dari laporan situs asli). Kategori lain belum
  // terverifikasi — daftarnya sengaja tidak dikarang; UI memakai textbox bebas.
  PA.THEME_CATEGORIES = ['Business & Finance', 'Technology & AI', 'E-Commerce & Marketing', 'Education & Healthcare', 'Lifestyle, Fitness & Sports', 'Holidays & Celebrations', 'Nature, Travel & Services', 'Architecture & Legal Services', 'UI Elements & Backdrops'];
  PA.THEME_PRESETS = {
    'Business & Finance': ['Business', 'Finance', 'Investment', 'Banking', 'Digital Payment', 'Cryptocurrency', 'Blockchain', 'Stock Market', 'Trading Dashboard', 'Tax & Accounting', 'Invoice & Payment', 'Business Growth', 'Startup', 'Teamwork', 'Corporate Presentation', 'Remote Work', 'Office Workflow', 'Project Management', 'Productivity']
  };
  // Preset BUATAN STOCK FLOW (BUKAN dari situs asli): 10 konsep New Year 2027 v2,
  // ditulis ulang setelah Prompt 1 v1 ditolak Adobe ("Similar content").
  // Tiap konsep beda dari yang lain di setting, palet, komposisi, dan skenario.
  // Sumber: ~/workspace/loncengstock-newyear-10-prompts-v2/PROMPTS.md
  PA.THEME_PRESETS_SF = {
    'Holidays & Celebrations': [
      'Aurora Fireworks Over Frozen Lake',
      '2027 Dissolves Into Fireworks',
      'Papercraft Winter Village',
      'Champagne Bubbles Macro',
      'Snowfall Through Pine Forest at Dawn',
      'Neon Countdown Tunnel',
      'Sky Lanterns Over Rice Terraces',
      'Clock Tower Under Giant Moon',
      'Gift Boxes Flat Lay',
      'Constellation World Map'
    ]
  };
  // Daftar tema gabungan: preset terverifikasi situs asli + preset buatan Stock Flow.
  PA.themeList = function (cat) {
    return (PA.THEME_PRESETS[cat] || []).concat(PA.THEME_PRESETS_SF[cat] || []);
  };
  // Apakah sebuah preset tema adalah buatan Stock Flow (bukan situs asli)?
  PA.isSfTheme = function (cat, name) {
    return (PA.THEME_PRESETS_SF[cat] || []).indexOf(name) !== -1;
  };
  PA.STYLE_CATEGORIES = ['Vector & Flat Design', 'Corporate & Minimal', 'Gradients & Backdrops', 'Modern UI & 3D Glass', 'Cyber, Tech & AI HUD', 'High Contrast & Retro', 'Textures & Materials', 'Industry & Motion Niches', 'Green Screen & Transparent'];
  PA.STYLE_PRESETS = {
    'Vector & Flat Design': ['Flat Vector', 'Modern Flat Vector', 'Bold Vector', 'Minimal Vector', 'Premium Vector', 'Line Art', 'Outline Style', 'Monoline', 'Thick Stroke', 'Doodle Style', 'Hand Drawn', 'Cartoon Vector', 'Cute Rounded', 'Playful Colorful', 'Pastel Soft']
  };

  PA.PALETTES = ['Bebas / pilihan AI', 'Biru korporat & putih', 'Neon cyan & magenta', 'Emas & hitam (premium)', 'Pastel lembut', 'Gradien sunset (oranye-ungu)', 'Hijau emerald & gelap', 'Monokrom (hitam-putih)', 'Merah & putih (energik)'];
  PA.ICON_STYLES = ['Flat', 'Line / Outline', 'Glyph (solid)', 'Duotone', 'Gradient modern', 'Glassmorphism', '3D Isometrik', 'Neon Glow'];
  PA.ICON_ANIMS = ['Bounce', 'Pulse (berdenyut)', 'Spin / Rotate', 'Shake / Wiggle', 'Float (melayang)', 'Morph antar bentuk', 'Draw-On (garis tergambar)', 'Ripple / Gelombang', 'Flip', 'Pop-in berurutan', 'Orbit (elemen mengelilingi)', 'Bebas / pilihan AI'];
  PA.ICON_COUNTS = [
    { n: 1, label: '1 icon besar di tengah' },
    { n: 3, label: 'Set 3 icon' },
    { n: 6, label: 'Set 6 icon (grid 3x2)' },
    { n: 9, label: 'Set 9 icon (grid 3x3)' },
    { n: 12, label: 'Set 12 icon (grid 4x3)' }
  ];
  PA.LOOP_MODES = ['Seamless loop', 'Sekali main (intro-aksi-ending)'];
  PA.ICON_ACCENTS = ['Shadow halus', 'Glow', 'Partikel kecil', 'Lingkaran / badge latar', 'Garis ripple', 'Sparkle', 'Tanpa aksen'];
  PA.FOOTAGE_TYPES = ['Abstract Background Loop', 'Particle Field', 'Gradient Mesh Flow', 'Geometric Pattern', 'Liquid / Wave', 'Tech Grid / HUD', 'Bokeh Light', 'Data Network / Konstelasi', 'Aurora / Langit Malam', 'Light Leaks / Overlay', 'Tunnel / Warp'];
  PA.CAMERA_MOVES = ['Statis', 'Slow zoom in', 'Slow zoom out', 'Pan horizontal pelan', 'Parallax berlapis', 'Orbit / berputar pelan', 'Bebas / pilihan AI'];
  PA.MOODS = ['Calm & elegan', 'Energik', 'Korporat & bersih', 'Futuristik', 'Hangat & sinematik', 'Playful & ceria', 'Misterius & gelap'];
  PA.SPEEDS = ['Sangat lambat', 'Lambat', 'Sedang', 'Cepat'];
  PA.DENSITIES = ['Minimalis (lega)', 'Sedang (seimbang)', 'Padat (kaya detail)'];
  PA.FX_LAYERS = ['Vignette', 'Depth / kedalaman', 'Glow', 'Partikel debu halus', 'Gradien overlay', 'Safe area untuk teks (tengah dibiarkan lega)'];

  /* ---------------- helper ---------------- */
  function num(v, fb) { v = parseInt(v, 10); return isNaN(v) ? fb : v; }
  function txt(v, fb) { v = (v == null ? '' : String(v)).trim(); return v || fb; }
  PA.dimsForRatio = function (height, ratio) {
    height = num(height, 1080);
    var w, h = height;
    if (ratio === '9:16') { w = Math.round(height * 9 / 16); }
    else if (ratio === '1:1') { w = height; }
    else { w = Math.round(height * 16 / 9); }
    return { w: w, h: h };
  };
  PA.resLabel = function (resHeight) {
    var r = null;
    for (var i = 0; i < PA.RESOLUTIONS.length; i++) if (PA.RESOLUTIONS[i].h === num(resHeight, 1080)) r = PA.RESOLUTIONS[i];
    if (!r) r = { h: num(resHeight, 1080), label: num(resHeight, 1080) + 'p' };
    return r.label;
  };
  PA.bgById = function (id) {
    for (var i = 0; i < PA.BG_OPTIONS.length; i++) if (PA.BG_OPTIONS[i].id === id) return PA.BG_OPTIONS[i];
    return PA.BG_OPTIONS[0];
  };
  PA.bgLabel = function (id) { return PA.bgById(id).label; };
  // Nilai latar yang masuk ke teks prompt: template/single pakai `value`,
  // icon/footage pakai `longValue` (label panjang seperti di situs asli).
  PA.bgValue = function (id, long) {
    var b = PA.bgById(id);
    return long ? b.longValue : b.value;
  };
  // Cari preset: substring (case-insensitive), maksimal 5 hasil.
  PA.searchPresets = function (list, q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return [];
    var out = [];
    for (var i = 0; i < list.length && out.length < 5; i++) {
      if (String(list[i]).toLowerCase().indexOf(q) !== -1) out.push(list[i]);
    }
    return out;
  };
  // Hitung pengaturan studio dari sebuah prompt (murni, bisa diuji):
  // durasi, rasio, resolusi, format (Transparan -> MOV Alpha, lainnya MP4).
  PA.syncFromPrompt = function (o) {
    o = o || {};
    return {
      duration: Math.max(1, Math.min(60, num(o.duration, 10))),
      ratio: (o.ratio === '9:16' || o.ratio === '1:1') ? o.ratio : '16:9',
      resHeight: num(o.resHeight, 1080),
      format: PA.bgById(o.bg || 'ai').format
    };
  };

  /* ---------------- blok aturan bersama (verbatim situs asli) ---------------- */
  PA.ROLE = 'Kamu adalah Motion Graphics Designer profesional dan JavaScript Canvas API Developer untuk video microstock premium.';

  PA.proRules = function () {
    return 'ATURAN KUALITAS PRO (tambahan Stock Flow):\n' +
      '· Gunakan seeded pseudo-random (mis. mulberry32 dengan seed tetap), jangan pernah Math.random() mentah — frame yang sama harus selalu menghasilkan gambar yang sama.\n' +
      '· Kedalaman: minimal 3 lapis (latar, tengah, depan) + kabut halus + vignette agar footage terasa hidup dan berdimensi.\n' +
      '· Gerakan kamera satu arah saja (slow zoom-in ATAU pan satu arah), jangan bolak-balik / sinusoidal ping-pong.\n' +
      '· Tanpa flicker: tanpa lompatan kecerahan mendadak antar frame; pakai easing halus.\n' +
      '· Setiap frame harus punya gerakan yang terlihat dan kontras cukup; jangan ada frame nyaris hitam atau nyaris kosong.\n' +
      '· Tambahkan film grain halus (~3%) untuk mencegah banding pada gradien besar.\n' +
      '· Loop sempurna: frame terakhir harus sama dengan frame pertama (pakai phase = (time / duration) * Math.PI * 2 untuk semua gerakan periodik).\n' +
      '· Stock-safe: tanpa teks, tanpa brand/logo, tanpa orang/wajah (kecuali label icon bila diminta).';
  };

  // KUALITAS VIDEO: 6 butir yang sama di semua tab; template memakai
  // bullet "-", tab lain memakai "·".
  PA.qualityVideo = function (bullet) {
    var b = bullet || '·';
    return 'KUALITAS VIDEO:\n' +
      b + ' Visual harus premium, modern, komersial, dan layak untuk Shutterstock, Adobe Stock, Pond5, Storyblocks, dan Vecteezy.\n' +
      b + ' Setiap scene harus memiliki transisi masuk dan keluar yang halus (fade, slide, scale, wipe).\n' +
      b + ' Pastikan tidak ada elemen yang terpotong di tepi kanvas dan tidak ada elemen yang saling bertumpuk secara tidak disengaja.\n' +
      b + ' Gunakan easing yang halus (easeInOut, easeOutCubic) agar gerakannya terasa natural dan profesional.\n' +
      b + ' Pastikan video terlihat bagus dan profesional saat diputar tanpa suara.\n' +
      b + ' Durasi total video harus sesuai dengan durasi video yang diberikan.';
  };

  PA.codeRules = function (o) {
    var d = num(o.duration, 10);
    return 'ATURAN KODE:\n' +
      '· Kode JavaScript harus ditulis dalam fungsi global bernama draw(ctx, time, W, H).\n' +
      '· Jangan mendeklarasikan variabel global atau mengatur canvas.width / canvas.height dari dalam kode.\n' +
      '· Gunakan width dan height yang diberikan oleh Motion Studio agar video sesuai dengan rasio yang dipilih.\n' +
      '· Jangan memakai fungsi acak Math.random() di dalam kode karena gerakan harus stabil dan dapat direproduksi.\n' +
      '· Durasi animasi total harus mengikuti parameter yang diberikan (' + d + ' detik) dan setiap scene muncul secara berurutan.\n' +
      '· Setiap scene harus memiliki transisi masuk dan keluar yang halus (fade, slide, scale, wipe).\n' +
      '· Jangan pakai elemen yang menggunakan emoji, simbol, ikon dari font atau karakter lain.\n' +
      '· Gunakan hanya bentuk geometris dan teks yang sudah disediakan dengan koordinat dan posisi yang tepat dan stabil.\n' +
      '· Animasi harus loop dengan sempurna dan seamless, durasi ' + d + ' detik, dan setiap scene harus tetap bergerak.\n' +
      '· Jangan gunakan kata "Canvas API" pada teks visual dalam video.';
  };

  PA.codeStructure = function () {
    return 'STRUKTUR KODE WAJIB:\n' +
      '· Wajib menulis function draw(ctx, time, W, H) tanpa function lain.\n' +
      '· Gunakan helper function di dalam draw(), misalnya: sceneBackground(), drawGrid(), drawCircle(), drawRect(), drawText(), drawLine() atau helper lain sesuai tema.\n' +
      '· Jangan menulis document.createElement(\'canvas\') atau menciptakan elemen canvas baru di dalam kode.\n' +
      '· Jangan mengatur canvas.width / canvas.height di dalam kode.\n' +
      '· Jangan mengubah warna background di tengah animasi; pertahankan satu background yang konsisten.';
  };

  // ATURAN BACKGROUND. `variant` = 'template' (butir pertama memakai
  // "harus"; transparan memakai " / alpha channel") atau 'other'.
  // 'ai' (Bebas AI) memakai aturan gelap yang sama seperti 'dark'.
  // Footage aurora + latar gelap memakai 3 butir langit malam verbatim.
  // Light / Gradient / Green / Blue: tidak tertangkap verbatim di sesi
  // browser — ditulis ulang dengan gaya yang sama (3 butir "·").
  PA.bgRules = function (bgId, tema, jenis, variant) {
    tema = txt(tema, 'tema yang diminta');
    var isTemplate = variant === 'template';
    if (bgId === 'transparent') {
      var tail = isTemplate ?
        '· DILARANG menggunakan ctx.fillRect background solid atau warna gelap di seluruh kanvas agar latar belakang tetap transparan / alpha channel murni siap dijadikan video overlay.' :
        '· DILARANG menggunakan ctx.fillRect background solid atau warna gelap di seluruh kanvas agar latar belakang tetap transparan alpha channel murni siap dijadikan video overlay.';
      return 'ATURAN BACKGROUND:\n' +
        '· Background WAJIB Transparan (Alpha Channel murni).\n' +
        '· Pada baris pertama function draw: ctx.clearRect(0, 0, width, height);\n' +
        tail;
    }
    if (bgId === 'green') {
      return 'ATURAN BACKGROUND:\n' +
        '· Background harus berupa warna hijau chroma key murni (#00FF00) yang mengisi seluruh frame.\n' +
        '· Pada baris pertama function draw: ctx.fillRect(0, 0, width, height) dengan warna #00FF00.\n' +
        '· Jangan pakai warna hijau pada objek utama agar keying tidak memakan subjek.';
    }
    if (bgId === 'blue') {
      return 'ATURAN BACKGROUND:\n' +
        '· Background harus berupa warna biru chroma key murni (#0000FF) yang mengisi seluruh frame.\n' +
        '· Pada baris pertama function draw: ctx.fillRect(0, 0, width, height) dengan warna #0000FF.\n' +
        '· Jangan pakai warna biru pada objek utama agar keying tidak memakan subjek.';
    }
    if (bgId === 'light') {
      return 'ATURAN BACKGROUND:\n' +
        '· Background harus berupa gradien terang lembut yang bersih dan konsisten di semua scene.\n' +
        '· Elemen visual utama harus cerah dan kontras agar mudah dibaca di atas latar terang.\n' +
        '· Background tidak boleh berubah secara tiba-tiba antar scene, harus tetap konsisten dan stabil.';
    }
    if (bgId === 'gradient') {
      return 'ATURAN BACKGROUND:\n' +
        '· Background harus berupa gradien multi-warna sesuai palet yang mengalir pelan sepanjang video.\n' +
        '· Elemen visual utama harus kontras dan mudah dibaca di atas gradien.\n' +
        '· Background tidak boleh berubah secara tiba-tiba antar scene, harus tetap konsisten dan stabil.';
    }
    if (bgId === 'dark' && jenis === 'Aurora / Langit Malam') {
      return 'ATURAN BACKGROUND:\n' +
        '· Background harus berupa langit malam gelap pekat (#0a0d14) dengan aurora hijau emerald dan bintang kecil.\n' +
        '· Jangan memakai warna terang memenuhi seluruh layar; langit tetap gelap pekat.\n' +
        '· Tambahkan bintang-bintang kecil, cahaya bulan samar, dan gradien langit gelap yang lembut.';
    }
    var first = isTemplate ?
      '· Background harus bernuansa gelap modern mewah (#0a0d14 atau #05070c atau radial gradient gelap elegan). Elemen visual utama harus cerah dan kontras.' :
      '· Background bernuansa gelap modern mewah (#0a0d14 atau #05070c atau radial gradient gelap elegan). Elemen visual utama harus cerah dan kontras.';
    return 'ATURAN BACKGROUND:\n' +
      first + '\n' +
      '· Background tidak boleh berubah secara tiba-tiba antar scene, harus tetap konsisten dan stabil.\n' +
      '· Background harus solid (tidak transparan) dan tidak ada garis tepi putih di sekelilingnya.';
  };

  PA.closing = 'Saat membuat kode, jangan beri penjelasan. Output hanya kode JavaScript siap copy.';

  /* ---------------- TAB 1: TEMPLATE (10 konsep) ---------------- */
  PA.buildTemplate = function (o) {
    o = o || {};
    var tema = txt(o.tema, 'Corporate Infographics & Charts');
    var d = num(o.duration, 10), sc = Math.max(1, Math.min(6, num(o.scenes, 3)));
    var style = txt(o.style, 'Flat Vector');
    var ratio = o.ratio || '16:9';
    var bg = PA.bgById(o.bg || 'ai');
    var base = { duration: d, scenes: sc };
    var out = [];
    out.push(PA.ROLE);
    out.push('Buat 10 konsep video motion graphics berbeda dan kreatif untuk Motion Studio berdasarkan tema, gaya, dan format berikut ini:');
    out.push('');
    out.push('TEMA: ' + tema);
    out.push('DURASI VIDEO: ' + d + ' detik');
    out.push('JUMLAH SCENE: ' + sc);
    out.push('GAYA VISUAL: ' + style);
    out.push('RASIO ASPEK: ' + ratio);
    out.push('RESOLUSI: ' + PA.resLabel(o.resHeight));
    out.push('LATAR BELAKANG: ' + PA.bgValue(bg.id, false));
    out.push('');
    out.push('ATURAN KONSEP:');
    out.push('');
    out.push('· Setiap konsep harus original, relevan dengan tema, dan cocok untuk pasar microstock internasional.');
    out.push('· Berikan judul konsep yang menarik dan deskripsi singkat yang padat dan jelas.');
    out.push('· Setiap konsep harus memuat penjelasan tentang bagaimana elemen visual bergerak dan bertransisi di setiap scene.');
    out.push('· Menggunakan aturan visual yang sama dan palet warna yang konsisten agar tidak terlihat seperti video yang berbeda-beda.');
    out.push('· Semua konsep harus memiliki gaya visual premium, modern, dan selaras dengan tren microstock tahun 2025-2026.');
    out.push('· Setiap konsep harus memiliki nilai komersial dan mampu menjadi video yang laku dijual di berbagai marketplace.');
    out.push('');
    out.push(PA.qualityVideo('-'));
    out.push('');
    out.push('Jika saya mengetik "Nomor 1", "Nomor 2", dan seterusnya, langsung buat kode JavaScript Canvas lengkap berdasarkan konsep tersebut.');
    out.push('');
    out.push('ATURAN KODE (berlaku saat saya memilih nomor konsep):');
    out.push(PA.codeRules(base).split('\n').slice(1).join('\n'));
    out.push('');
    out.push(PA.proRules());
    out.push('');
    out.push(PA.bgRules(bg.id, tema, null, 'template'));
    out.push('');
    out.push(PA.codeStructure());
    out.push('');
    out.push('INSTRUKSI EKSEKUSI:');
    out.push('');
    out.push('· Berikan daftar 10 konsep dengan format berikut:');
    out.push('');
    out.push('Nomor 1: [Judul Konsep]');
    out.push('Deskripsi: [Deskripsi Singkat]');
    out.push('Visual & Gerakan: [Penjelasan gerakan dan transisi setiap scene]');
    out.push('');
    out.push('Nomor 2: [Judul Konsep]');
    out.push('Deskripsi: [Deskripsi Singkat]');
    out.push('Visual & Gerakan: [Penjelasan gerakan dan transisi setiap scene]');
    out.push('');
    out.push('... (lanjutkan sampai Nomor 10)');
    out.push('');
    out.push('· Pilih 1 konsep terkuat sebagai \'KONSEP TERPILIH\' untuk dieksekusi menjadi kode lengkap.');
    out.push('· Jangan beri penjelasan tambahan di luar daftar konsep.');
    out.push('');
    out.push(PA.closing);
    return out.join('\n');
  };

  /* ---------------- TAB 2: SINGLE PROMPT ---------------- */
  PA.buildSingle = function (o) {
    o = o || {};
    var tema = txt(o.tema, 'Teknologi & AI');
    var konsep = txt(o.konsep, 'Flat vector');
    var d = num(o.duration, 10), sc = Math.max(1, num(o.scenes, 1));
    var style = txt(o.style, 'Vector');
    var ratio = o.ratio || '16:9';
    var bg = PA.bgById(o.bg || 'ai');
    var base = { duration: d, scenes: sc };
    var out = [];
    out.push(PA.ROLE);
    out.push('Buat kode JavaScript Canvas lengkap untuk Motion Studio berdasarkan pengaturan berikut:');
    out.push('TEMA VIDEO:');
    out.push('[' + tema + ']');
    out.push('DURASI:');
    out.push('[' + d + ' detik]');
    out.push('JUMLAH SCENE:');
    out.push('[' + sc + ' scene]');
    out.push('RASIO FRAME:');
    out.push('[' + ratio + ']');
    out.push('GAYA VISUAL:');
    out.push('[' + style + ']');
    out.push('KONSEP VISUAL:');
    out.push('[' + konsep + ']');
    out.push('LATAR BELAKANG:');
    out.push('[' + PA.bgValue(bg.id, false) + ']');
    out.push(PA.qualityVideo('·'));
    out.push(PA.codeRules(base));
    out.push(PA.proRules());
    out.push(PA.bgRules(bg.id, tema, null, 'other'));
    out.push(PA.codeStructure());
    out.push('INSTRUKSI EKSEKUSI:');
    if (sc === 1) {
      out.push('· Jika jumlah scene hanya 1, jangan memaksa pergantian scene. Buat satu visual utama yang tetap hidup sepanjang durasi.');
    }
    out.push('· Jangan ada error syntax.');
    return out.join('\n');
  };

  /* ---------------- TAB 3: ANIMASI ICON ---------------- */
  PA.buildIcon = function (o) {
    o = o || {};
    var icon = txt(o.icon, 'lonceng notifikasi');
    var style = txt(o.style, 'Flat');
    var anim = txt(o.anim, 'Bounce');
    var n = num(o.count, 1);
    if ([1, 3, 6, 9, 12].indexOf(n) === -1) n = 1;
    var countLabel = 'Set ' + n + ' icon';
    for (var i = 0; i < PA.ICON_COUNTS.length; i++) if (PA.ICON_COUNTS[i].n === n) countLabel = PA.ICON_COUNTS[i].label;
    var loop = txt(o.loop, 'Seamless loop');
    var palette = txt(o.palette, 'Bebas / pilihan AI');
    var accents = (o.accents && o.accents.length) ? o.accents.join(', ') : 'Tanpa aksen';
    var d = num(o.duration, 10);
    var ratio = o.ratio || '16:9';
    var bg = PA.bgById(o.bg || 'transparent');
    var fmt = bg.id === 'transparent' ? 'TRANSPARENT_MOV' : 'MP4';
    var out = [];
    out.push(PA.ROLE);
    out.push('Buatkan saya ' + n + ' variasi kode JavaScript Canvas untuk animasi icon.');
    out.push('ICON / TEMA:');
    out.push('[' + icon + ']');
    out.push('GAYA ICON:');
    out.push('[' + style + ']');
    out.push('JENIS ANIMASI:');
    out.push('[' + anim + ']');
    out.push('JUMLAH ICON:');
    out.push('[' + countLabel + ']');
    out.push('MODE LOOP:');
    out.push('[' + loop + ']');
    out.push('PALET WARNA:');
    out.push('[' + palette + ']');
    out.push('AKSEN TAMBAHAN:');
    out.push('[' + accents + ']');
    out.push('DURASI:');
    out.push('[' + d + ' detik]');
    out.push('RASIO FRAME:');
    out.push('[' + ratio + ']');
    out.push('LATAR BELAKANG:');
    out.push('[' + PA.bgValue(bg.id, true) + ']');
    out.push(PA.qualityVideo('·'));
    out.push(PA.codeRules({ duration: d }));
    out.push(PA.proRules());
    out.push('ATURAN KHUSUS ANIMASI ICON:');
    out.push('· Icon harus digambar dengan bentuk geometris murni Canvas (path, arc, rect, line).');
    out.push('· Icon harus memiliki bobot visual seimbang, tidak terlalu kecil atau terlalu besar di frame.');
    out.push('· Animasi icon harus halus, hidup, dan sangat terasa (bukan gerakan kaku).');
    out.push('· Jika ada teks label, gunakan font bold yang mudah dibaca dan warna kontras tinggi.');
    out.push('· Setiap icon harus punya momen "hero" — gerakan utama yang menonjol di tengah durasi.');
    out.push('· Gerakan animasi harus loop dengan sempurna (akhir kembali ke awal tanpa lompatan).');
    out.push(PA.bgRules(bg.id, icon, null, 'other'));
    out.push(PA.codeStructure());
    out.push('INSTRUKSI EKSEKUSI:');
    out.push('· Buat ' + n + ' variasi kode berbeda dengan gaya animasi yang sama tetapi timing, arah gerakan, dan aksen berbeda.');
    out.push('· Jangan ada error syntax.');
    out.push('CONFIG:');
    out.push('ICON_COUNT=' + n);
    out.push('DURASI_VIDEO=' + d);
    out.push('RASIO_FRAME=' + ratio);
    out.push('FORMAT=' + fmt);
    return out.join('\n');
  };

  /* ---------------- TAB 4: FOOTAGE ---------------- */
  PA.buildFootage = function (o) {
    o = o || {};
    var tema = txt(o.tema, 'aurora malam');
    var type = txt(o.type, 'Aurora / Langit Malam');
    var camera = txt(o.camera, 'Parallax berlapis');
    var mood = txt(o.mood, 'Calm & elegan');
    var speed = txt(o.speed, 'Lambat');
    var density = txt(o.density, 'Sedang (seimbang)');
    var palette = txt(o.palette, 'Bebas / pilihan AI');
    var fx = (o.fx && o.fx.length) ? o.fx.join(', ') : 'Tanpa lapisan efek';
    var d = num(o.duration, 10);
    var ratio = o.ratio || '16:9';
    var bg = PA.bgById(o.bg || 'dark');
    var fmt = bg.id === 'transparent' ? 'TRANSPARENT_MOV' : 'MP4';
    var out = [];
    out.push(PA.ROLE);
    out.push('Buatkan saya kode JavaScript Canvas untuk footage video loop.');
    out.push('TEMA FOOTAGE:');
    out.push('[' + tema + ']');
    out.push('JENIS FOOTAGE:');
    out.push('[' + type + ']');
    out.push('GERAKAN KAMERA:');
    out.push('[' + camera + ']');
    out.push('MOOD:');
    out.push('[' + mood + ']');
    out.push('KECEPATAN:');
    out.push('[' + speed + ']');
    out.push('KEPADATAN DETAIL:');
    out.push('[' + density + ']');
    out.push('PALET WARNA:');
    out.push('[' + palette + ']');
    out.push('LAPISAN EFEK:');
    out.push('[' + fx + ']');
    out.push('DURASI:');
    out.push('[' + d + ' detik]');
    out.push('RASIO FRAME:');
    out.push('[' + ratio + ']');
    out.push('LATAR BELAKANG:');
    out.push('[' + PA.bgValue(bg.id, true) + ']');
    out.push(PA.qualityVideo('·'));
    out.push(PA.codeRules({ duration: d }));
    out.push(PA.proRules());
    out.push('ATURAN KHUSUS FOOTAGE:');
    out.push('· Footage harus bisa di-loop dengan sempurna (awal dan akhir menyambung tanpa lompatan).');
    out.push('· Gerakan harus sangat halus dan lambat agar nyaman dijadikan background video.');
    out.push('· Tidak boleh ada teks, logo, atau watermark di dalam footage.');
    out.push('· Elemen visual harus memenuhi seluruh frame tanpa area kosong yang mencolok.');
    out.push('· Jika ada partikel atau elemen kecil, pastikan jumlahnya seimbang dan tidak mengganggu fokus utama.');
    out.push('· Gunakan depth dan layering (latar, tengah, depan) agar footage terasa hidup dan berdimensi.');
    out.push(PA.bgRules(bg.id, tema, type, 'other'));
    out.push(PA.codeStructure());
    out.push('INSTRUKSI EKSEKUSI:');
    out.push('· Buat satu kode footage lengkap yang siap dirender dan di-loop tanpa jeda.');
    out.push('· Jangan ada error syntax.');
    out.push('CONFIG:');
    out.push('DURASI_VIDEO=' + d);
    out.push('RASIO_FRAME=' + ratio);
    out.push('FORMAT=' + fmt);
    return out.join('\n');
  };

  var root = (typeof window !== 'undefined') ? window : globalThis;
  root.RJ_PROMPT_AI = PA;
  if (typeof module !== 'undefined' && module.exports) module.exports = PA;
})();
