// Uji PROMPT AI (Node, tanpa browser): builder 4 tab, search preset, sync.
// Teks yang dicek di sini adalah VERBATIM dari situs asli
// (motion.loncengstock.my.id, didokumentasikan browser-task 28d5da0e).
// Pakai: node test-prompt-ai.mjs
// Exit 0 bila semua cek lolos; menulis prompt-ai-samples.txt (4 contoh prompt).
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const PA = require('./src/assets/js/prompt-ai.js');

let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}
function has(s, sub) { return s.indexOf(sub) !== -1; }

// ---------- data preset terverifikasi ----------
check('theme-categories-9', PA.THEME_CATEGORIES.length === 9);
check('theme-business-19', PA.THEME_PRESETS['Business & Finance'].length === 19);
check('theme-presets-hanya-1-kategori-terverifikasi', Object.keys(PA.THEME_PRESETS).length === 1);
check('style-categories-9', PA.STYLE_CATEGORIES.length === 9);
check('style-vector-15', PA.STYLE_PRESETS['Vector & Flat Design'].length === 15);
check('style-presets-hanya-1-kategori-terverifikasi', Object.keys(PA.STYLE_PRESETS).length === 1);

// ---------- preset buatan Stock Flow (New Year 2027 v2, BUKAN situs asli) ----------
check('theme-sf-10', PA.THEME_PRESETS_SF['Holidays & Celebrations'].length === 10);
check('theme-sf-tidak-di-preset-terverifikasi', !('Holidays & Celebrations' in PA.THEME_PRESETS));
check('themeList-holidays-10', PA.themeList('Holidays & Celebrations').length === 10);
check('themeList-business-19', PA.themeList('Business & Finance').length === 19);
check('themeList-unknown-0', PA.themeList('Nature, Travel & Services').length === 0);
check('themeList-isi-v2', PA.themeList('Holidays & Celebrations').includes('Papercraft Winter Village') && PA.themeList('Holidays & Celebrations').includes('Constellation World Map'));
check('isSfTheme-benar', PA.isSfTheme('Holidays & Celebrations', 'Aurora Fireworks Over Frozen Lake') === true);
check('isSfTheme-salah', PA.isSfTheme('Business & Finance', 'Business') === false);
check('icon-anims-12', PA.ICON_ANIMS.length === 12);
check('footage-types-11', PA.FOOTAGE_TYPES.length === 11);
check('icon-accents-7', PA.ICON_ACCENTS.length === 7);
check('fx-layers-6', PA.FX_LAYERS.length === 6);
check('bg-options-7', PA.BG_OPTIONS.length === 7);
check('palettes-9', PA.PALETTES.length === 9);
check('moods-7', PA.MOODS.length === 7);
check('densities-3', PA.DENSITIES.length === 3);
check('icon-counts-5', PA.ICON_COUNTS.length === 5);

// ---------- search preset ----------
check('search-trad', JSON.stringify(PA.searchPresets(PA.THEME_PRESETS['Business & Finance'], 'trad')) === JSON.stringify(['Trading Dashboard']));
check('search-pay-2', PA.searchPresets(PA.THEME_PRESETS['Business & Finance'], 'pay').length === 2);
check('search-max-5', PA.searchPresets(PA.THEME_PRESETS['Business & Finance'], 'a').length === 5);
check('search-kosong', PA.searchPresets(PA.THEME_PRESETS['Business & Finance'], '').length === 0);
check('search-tidak-cocok', PA.searchPresets(PA.THEME_PRESETS['Business & Finance'], 'xyz').length === 0);
check('search-case-insensitive', PA.searchPresets(PA.STYLE_PRESETS['Vector & Flat Design'], 'FLAT').length > 0);

// ---------- helper ----------
check('dims-9-16', JSON.stringify(PA.dimsForRatio(1080, '9:16')) === JSON.stringify({ w: 608, h: 1080 }));
check('dims-1-1', JSON.stringify(PA.dimsForRatio(2160, '1:1')) === JSON.stringify({ w: 2160, h: 2160 }));
check('reslabel-2k', PA.resLabel(1440) === '2K (Quad HD)');
check('reslabel-4k', PA.resLabel(2160) === '4K (Ultra HD)');
check('bgvalue-template-transparan', PA.bgValue('transparent', false) === 'Transparan / Alpha Channel (Clean Canvas Tanpa Background)');
check('bgvalue-icon-dark', PA.bgValue('dark', true) === 'Dark Modern Premium (#0a0d14 / Deep Black)');
check('sync-transparent-mov', PA.syncFromPrompt({ duration: 30, ratio: '9:16', resHeight: 2160, bg: 'transparent' }).format === 'mov');
check('sync-dark-mp4', PA.syncFromPrompt({ duration: 10, ratio: '16:9', resHeight: 1080, bg: 'dark' }).format === 'mp4');
check('sync-clamp-durasi', PA.syncFromPrompt({ duration: 99, ratio: '16:9', resHeight: 1080, bg: 'ai' }).duration === 60);

// ---------- TAB 1: TEMPLATE default (verbatim) ----------
const t1 = PA.buildTemplate({ tema: 'Corporate Infographics & Charts', duration: 10, scenes: 3, style: 'Flat Vector', ratio: '16:9', resHeight: 1080, bg: 'ai' });
check('t1-role', has(t1, 'Kamu adalah Motion Graphics Designer profesional dan JavaScript Canvas API Developer untuk video microstock premium.'));
check('t1-header', has(t1, 'Buat 10 konsep video motion graphics berbeda dan kreatif untuk Motion Studio berdasarkan tema, gaya, dan format berikut ini:'));
check('t1-tema', has(t1, 'TEMA: Corporate Infographics & Charts'));
check('t1-durasi', has(t1, 'DURASI VIDEO: 10 detik'));
check('t1-scene', has(t1, 'JUMLAH SCENE: 3'));
check('t1-gaya', has(t1, 'GAYA VISUAL: Flat Vector'));
check('t1-rasio', has(t1, 'RASIO ASPEK: 16:9'));
check('t1-resolusi', has(t1, 'RESOLUSI: 1080p Full HD'));
check('t1-latar', has(t1, 'LATAR BELAKANG: Bebas AI (Default)'));
check('t1-aturan-konsep', has(t1, '· Setiap konsep harus original, relevan dengan tema, dan cocok untuk pasar microstock internasional.'));
check('t1-aturan-konsep-tren', has(t1, '· Semua konsep harus memiliki gaya visual premium, modern, dan selaras dengan tren microstock tahun 2025-2026.'));
check('t1-kualitas-dash', has(t1, '- Visual harus premium, modern, komersial, dan layak untuk Shutterstock, Adobe Stock, Pond5, Storyblocks, dan Vecteezy.'));
check('t1-kualitas-easing', has(t1, '- Gunakan easing yang halus (easeInOut, easeOutCubic) agar gerakannya terasa natural dan profesional.'));
check('t1-nomor-ketik', has(t1, 'Jika saya mengetik "Nomor 1", "Nomor 2", dan seterusnya, langsung buat kode JavaScript Canvas lengkap berdasarkan konsep tersebut.'));
check('t1-aturan-kode-header', has(t1, 'ATURAN KODE (berlaku saat saya memilih nomor konsep):'));
check('t1-aturan-kode-random', has(t1, '· Jangan memakai fungsi acak Math.random() di dalam kode karena gerakan harus stabil dan dapat direproduksi.'));
check('t1-aturan-kode-durasi', has(t1, '· Durasi animasi total harus mengikuti parameter yang diberikan (10 detik) dan setiap scene muncul secara berurutan.'));
check('t1-aturan-kode-canvasapi', has(t1, '· Jangan gunakan kata "Canvas API" pada teks visual dalam video.'));
check('t1-pro', has(t1, 'ATURAN KUALITAS PRO (tambahan Stock Flow):'));
check('t1-pro-seeded', has(t1, 'mulberry32'));
check('t1-pro-loop', has(t1, 'phase = (time / duration) * Math.PI * 2'));
check('t1-bg-gelap', has(t1, '· Background harus bernuansa gelap modern mewah (#0a0d14 atau #05070c atau radial gradient gelap elegan). Elemen visual utama harus cerah dan kontras.'));
check('t1-struktur', has(t1, '· Wajib menulis function draw(ctx, time, W, H) tanpa function lain.'));
check('t1-eksekusi-nomor1', has(t1, 'Nomor 1: [Judul Konsep]'));
check('t1-eksekusi-terpilih', has(t1, "· Pilih 1 konsep terkuat sebagai 'KONSEP TERPILIH' untuk dieksekusi menjadi kode lengkap."));
check('t1-penutup', has(t1, 'Saat membuat kode, jangan beri penjelasan. Output hanya kode JavaScript siap copy.'));
check('t1-blank-lines', has(t1, '\n\n'));
const t1t = PA.buildTemplate({ tema: 'X', duration: 10, scenes: 3, style: 'Flat Vector', ratio: '16:9', resHeight: 1080, bg: 'transparent' });
check('t1-transparan-wajib', has(t1t, '· Background WAJIB Transparan (Alpha Channel murni).'));
check('t1-transparan-clearrect', has(t1t, '· Pada baris pertama function draw: ctx.clearRect(0, 0, width, height);'));
check('t1-transparan-dilarang', has(t1t, 'DILARANG menggunakan ctx.fillRect background solid atau warna gelap di seluruh kanvas agar latar belakang tetap transparan / alpha channel murni siap dijadikan video overlay.'));
const t1g = PA.buildTemplate({ tema: 'X', duration: 10, scenes: 3, style: 'Flat Vector', ratio: '16:9', resHeight: 1080, bg: 'green' });
check('t1-green-chroma', has(t1g, '#00FF00'));

// ---------- TAB 2: SINGLE custom (scene=1, verbatim) ----------
const s1 = PA.buildSingle({ tema: 'Trading Dashboard', konsep: 'Market Pulse 2027', duration: 15, scenes: 1, style: 'Modern Flat Vector', ratio: '9:16', bg: 'transparent' });
check('s1-role', has(s1, 'Kamu adalah Motion Graphics Designer profesional dan JavaScript Canvas API Developer untuk video microstock premium.'));
check('s1-header', has(s1, 'Buat kode JavaScript Canvas lengkap untuk Motion Studio berdasarkan pengaturan berikut:'));
check('s1-tema-bracket', has(s1, 'TEMA VIDEO:\n[Trading Dashboard]'));
check('s1-durasi-bracket', has(s1, 'DURASI:\n[15 detik]'));
check('s1-scene-bracket', has(s1, 'JUMLAH SCENE:\n[1 scene]'));
check('s1-rasio-bracket', has(s1, 'RASIO FRAME:\n[9:16]'));
check('s1-gaya-bracket', has(s1, 'GAYA VISUAL:\n[Modern Flat Vector]'));
check('s1-konsep-bracket', has(s1, 'KONSEP VISUAL:\n[Market Pulse 2027]'));
check('s1-latar-bracket', has(s1, 'LATAR BELAKANG:\n[Transparan / Alpha Channel (Clean Canvas Tanpa Background)]'));
check('s1-tanpa-resolusi', !has(s1, 'RESOLUSI:'));
check('s1-kualitas-dot', has(s1, '· Visual harus premium, modern, komersial, dan layak untuk Shutterstock, Adobe Stock, Pond5, Storyblocks, dan Vecteezy.'));
check('s1-aturan-kode', has(s1, 'ATURAN KODE:'));
check('s1-pro', has(s1, 'ATURAN KUALITAS PRO (tambahan Stock Flow):'));
check('s1-bg', has(s1, 'ATURAN BACKGROUND:'));
check('s1-struktur', has(s1, 'STRUKTUR KODE WAJIB:'));
check('s1-scene1-line', has(s1, '· Jika jumlah scene hanya 1, jangan memaksa pergantian scene. Buat satu visual utama yang tetap hidup sepanjang durasi.'));
check('s1-no-syntax', has(s1, '· Jangan ada error syntax.'));
check('s1-tanpa-penutup', !has(s1, 'Saat membuat kode, jangan beri penjelasan.'));
check('s1-tanpa-blank-lines', !has(s1, '\n\n'));
const s3 = PA.buildSingle({ tema: 'X', konsep: 'Y', duration: 10, scenes: 3, style: 'Flat Vector', ratio: '16:9', bg: 'ai' });
check('s3-tanpa-scene1-line', !has(s3, 'Jika jumlah scene hanya 1'));
check('s3-bg-gelap-tanpa-harus', has(s3, '· Background bernuansa gelap modern mewah (#0a0d14 atau #05070c atau radial gradient gelap elegan).'));

// ---------- TAB 3: ICON custom (verbatim) ----------
const i6 = PA.buildIcon({ icon: 'Chart', style: 'Gradient modern', anim: 'Pop-in berurutan', count: 6, loop: 'Seamless loop', palette: 'Emas & hitam (premium)', accents: ['Glow', 'Sparkle'], duration: 10, ratio: '1:1', bg: 'transparent' });
check('i6-role', has(i6, 'Kamu adalah Motion Graphics Designer profesional dan JavaScript Canvas API Developer untuk video microstock premium.'));
check('i6-kalimat-variasi', has(i6, 'Buatkan saya 6 variasi kode JavaScript Canvas untuk animasi icon.'));
check('i6-icon-bracket', has(i6, 'ICON / TEMA:\n[Chart]'));
check('i6-jumlah-bracket', has(i6, 'JUMLAH ICON:\n[Set 6 icon (grid 3x2)]'));
check('i6-latar-bracket', has(i6, 'LATAR BELAKANG:\n[Transparan / Alpha Channel (Clean Canvas Tanpa Background)]'));
check('i6-tanpa-grid-note', !has(i6, 'Susun 6 icon'));
check('i6-aturan-khusus', has(i6, '· Icon harus digambar dengan bentuk geometris murni Canvas (path, arc, rect, line).'));
check('i6-aturan-khusus-hero', has(i6, '· Setiap icon harus punya momen "hero" — gerakan utama yang menonjol di tengah durasi.'));
check('i6-bg-transparan', has(i6, 'ctx.clearRect(0, 0, width, height)'));
check('i6-config-count', has(i6, 'ICON_COUNT=6'));
check('i6-config-format', has(i6, 'FORMAT=TRANSPARENT_MOV'));
check('i6-config-durasi', has(i6, 'DURASI_VIDEO=10'));
check('i6-config-rasio', has(i6, 'RASIO_FRAME=1:1'));
check('i6-eksekusi', has(i6, '· Buat 6 variasi kode berbeda dengan gaya animasi yang sama tetapi timing, arah gerakan, dan aksen berbeda.'));
check('i6-pro', has(i6, 'ATURAN KUALITAS PRO (tambahan Stock Flow):'));
check('i6-tanpa-penutup', !has(i6, 'Saat membuat kode, jangan beri penjelasan.'));
check('i6-tanpa-blank-lines', !has(i6, '\n\n'));
const i1 = PA.buildIcon({ icon: 'Rocket', style: 'Flat', anim: 'Bounce', count: 1, loop: 'Sekali main (intro-aksi-ending)', palette: 'Bebas / pilihan AI', accents: [], duration: 5, ratio: '16:9', bg: 'ai' });
check('i1-kalimat', has(i1, 'Buatkan saya 1 variasi kode JavaScript Canvas untuk animasi icon.'));
check('i1-jumlah-bracket', has(i1, 'JUMLAH ICON:\n[1 icon besar di tengah]'));
check('i1-format-mp4', has(i1, 'FORMAT=MP4'));
check('i1-latar-bebas', has(i1, 'LATAR BELAKANG:\n[Bebas / Disesuaikan secara artistik oleh AI]'));
const i3g = PA.buildIcon({ icon: 'Heart', style: 'Neon Glow', anim: 'Float (melayang)', count: 3, loop: 'Seamless loop', palette: 'Neon cyan & magenta', accents: ['Glow'], duration: 8, ratio: '16:9', bg: 'green' });
check('i3-kalimat', has(i3g, 'Buatkan saya 3 variasi kode JavaScript Canvas untuk animasi icon.'));
check('i3-green', has(i3g, '#00FF00'));
check('i3-format-mp4', has(i3g, 'FORMAT=MP4'));
check('i3-latar-green', has(i3g, 'LATAR BELAKANG:\n[Green Screen Chroma Key (#00FF00) - Standar Transparansi / Keying Microstock]'));

// ---------- TAB 4: FOOTAGE custom (verbatim, contoh dari laporan) ----------
const f1 = PA.buildFootage({ tema: 'Aurora borealis di langit malam', type: 'Aurora / Langit Malam', camera: 'Slow zoom in', mood: 'Dreamy', speed: 'Lambat', density: 'Padat', palette: 'Aurora', fx: ['Vignette', 'Glow', 'Partikel debu halus'], duration: 20, ratio: '16:9', bg: 'dark' });
check('f1-role', has(f1, 'Kamu adalah Motion Graphics Designer profesional dan JavaScript Canvas API Developer untuk video microstock premium.'));
check('f1-header', has(f1, 'Buatkan saya kode JavaScript Canvas untuk footage video loop.'));
check('f1-tema-bracket', has(f1, 'TEMA FOOTAGE:\n[Aurora borealis di langit malam]'));
check('f1-jenis-bracket', has(f1, 'JENIS FOOTAGE:\n[Aurora / Langit Malam]'));
check('f1-kamera-bracket', has(f1, 'GERAKAN KAMERA:\n[Slow zoom in]'));
check('f1-mood-bracket', has(f1, 'MOOD:\n[Dreamy]'));
check('f1-latar-bracket', has(f1, 'LATAR BELAKANG:\n[Dark Modern Premium (#0a0d14 / Deep Black)]'));
check('f1-aturan-khusus', has(f1, '· Footage harus bisa di-loop dengan sempurna (awal dan akhir menyambung tanpa lompatan).'));
check('f1-aturan-khusus-depth', has(f1, '· Gunakan depth dan layering (latar, tengah, depan) agar footage terasa hidup dan berdimensi.'));
check('f1-bg-aurora', has(f1, '· Background harus berupa langit malam gelap pekat (#0a0d14) dengan aurora hijau emerald dan bintang kecil.'));
check('f1-bg-aurora-bintang', has(f1, '· Tambahkan bintang-bintang kecil, cahaya bulan samar, dan gradien langit gelap yang lembut.'));
check('f1-eksekusi', has(f1, '· Buat satu kode footage lengkap yang siap dirender dan di-loop tanpa jeda.'));
check('f1-config-durasi', has(f1, 'DURASI_VIDEO=20'));
check('f1-config-rasio', has(f1, 'RASIO_FRAME=16:9'));
check('f1-config-format', has(f1, 'FORMAT=MP4'));
check('f1-pro', has(f1, 'ATURAN KUALITAS PRO (tambahan Stock Flow):'));
check('f1-tanpa-penutup', !has(f1, 'Saat membuat kode, jangan beri penjelasan.'));
check('f1-tanpa-blank-lines', !has(f1, '\n\n'));
const f1t = PA.buildFootage({ tema: 'Partikel emas', type: 'Particle Field', camera: 'Statis', mood: 'Calm & elegan', speed: 'Sangat lambat', density: 'Minimalis (lega)', palette: 'Emas & hitam (premium)', fx: [], duration: 10, ratio: '16:9', bg: 'transparent' });
check('f1t-format-transparent', has(f1t, 'FORMAT=TRANSPARENT_MOV'));
check('f1t-clearrect', has(f1t, 'ctx.clearRect(0, 0, width, height)'));

// ---------- tulis sampel ----------
const samples = [
  '==================== PROMPT AI — CONTOH OUTPUT ====================',
  'Dibuat oleh test-prompt-ai.mjs dari window.RJ_PROMPT_AI (prompt-ai.js).',
  'Teks VERBATIM situs asli + seksi ATURAN KUALITAS PRO (tambahan Stock Flow).',
  '',
  '==================== 1) TEMPLATE (default) ====================',
  t1,
  '',
  '==================== 2) SINGLE (custom, scene=1, 9:16, transparan) ====================',
  s1,
  '',
  '==================== 3) ICON (custom, 6 icon grid 3x2, 1:1, transparan) ====================',
  i6,
  '',
  '==================== 4) FOOTAGE (custom, aurora + Dark Modern) ====================',
  f1,
  ''
].join('\n');
writeFileSync(new URL('./prompt-ai-samples.txt', import.meta.url), samples, 'utf8');
console.log('Samples ditulis: prompt-ai-samples.txt (' + samples.length + ' karakter)');

console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
