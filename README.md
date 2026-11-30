# RJ Motion — Stock Flow v2

Studio video canvas di browser, kini dengan alur **Stock Flow** 4 langkah
untuk membuat video loop yang siap dijual di microstock: **01 Brief →
02 Buat → 03 Periksa → 04 Ekspor**.

Dibangun dari nol (HTML/CSS/JS vanilla, tanpa framework). Bukan salinan
situs lain: semua kode, desain, dan teks di sini orisinal. Contoh draw()
New Year 2027 adalah kode milik pemilik studio (`assets/js/examples.js` —
jangan diubah). Source langsung bisa dijalankan tanpa build; build
(`npm run build`) hanya dipakai untuk menghasilkan folder `dist/` yang
siap deploy (JS di-minify + obfuscasi ringan, tanpa source map).

> **Bukan garansi lolos.** Stock Score & QA meningkatkan peluang lolos
> review, tapi keputusan akhir tetap di reviewer masing-masing platform.

## Jalankan lokal

```bash
cd ~/motion.by-rj.com
python3 -m http.server 8080
```

Lalu buka **http://localhost:8080** di Chrome/Edge terbaru.

> Catatan: buka lewat `http://` (bukan `file://`) supaya clipboard,
> MediaRecorder, dan CDN JSZip bekerja normal.

## Alur 4 langkah

### 01 — BRIEF (panel kiri)
Isi niche (Abstract Loops, AI/Tech, Business & Finance, Nature,
Seasonal, Health Calm, Overlay, Countdown), subjek/tema (+ tombol acak),
mood, jenis gerak, palet (5 preset + kustom), jenis loop (Seamless /
Non-loop), dan target platform. Tekan **Buat Prompt & Metadata** —
keluar 3 output sekaligus di tab panel Brief:

- **Prompt Kode AI** (Inggris, siap copy): `draw(ctx, time, w, h)` +
  durasi, scene, resolusi, fps, plus aturan STOCK-SAFE: tanpa
  teks/logo/brand/trademark/orang, seeded random (bukan `Math.random`
  mentah), seamless loop, tanpa flicker, kontras cukup, tanpa frame
  hitam polos, grain halus anti-banding.
- **Metadata Stock** (Inggris): Title (hitung karakter live, target
  ≤70, maks 200), Description (kalimat ≥5 kata), Keywords (20–49,
  urut relevansi, 10 pertama ditandai ★), Category, Filename slug
  otomatis (hanya `[a-z0-9-]`, contoh
  `emerald-aurora-flow-1920x1080.mp4`).
- **Cek Kata Terlarang**: brand umum, nama artis/karakter, `vector`,
  `illustration`, `video`, `logo`, `trademark` — bila muncul di
  title/keyword/prompt, disorot merah + saran ganti.

Brief tersimpan otomatis ke localStorage (tombol 💾 Simpan Brief).

### 02 — BUAT (tengah + drawer bawah)
- Stage besar + contact sheet 5 frame (0/25/50/75/100%) dengan label
  kecerahan; klik thumbnail untuk lompat ke detik itu.
- Mode **CANVAS / SVG / KODE JS / VISUAL LAYER** sebagai segmented
  control di atas stage. Editor kode jadi **drawer bawah** yang bisa
  dibuka/tutup (tombol **⌨ Kode** di topbar), dengan tab Kode / Layer /
  Aset / Bulk ZIP / Log.
- Preview rAF `draw(ctx, time, w, h)`, mode SVG
  (`draw(svg, w, h, frame, progress)` + 4 preset), Kode JS penuh,
  Visual Layer (tambah layer teks/bentuk/gambar), background
  Transparan/Checker/Gelap/Green/Blue, grid 6 mode, cover 7.5s,
  play/pause/restart/seek, resolusi HD/FHD/2K/4K, rasio 16:9/9:16/1:1,
  fps 24/30/60, durasi 5–60 (step 5), bitrate, grain 0–8% (default
  3%), zoom, padding ukuran file, format MP4/MOV Alpha/PNG SEQ, engine
  Turbo/Real-time/Compat, Assets 4 slot, Bulk ZIP — batch render video
  dari banyak file kode .txt (maks 50 file) jadi satu ZIP video,
  lisensi Free vs Lifetime.
- **Preset ekspor per platform** (satu klik): Adobe Stock,
  Shutterstock, Pond5, Dreamstime, Envato — masing-masing menerapkan
  resolusi/durasi/fps/bitrate/format sesuai spesifikasi + menampilkan
  ringkasannya.

### 03 — PERIKSA (panel kanan, Stock Score + QA)
Tekan **Jalankan Pemeriksaan** — QA berjalan pada frame preview yang
sudah dirender. Skor 0–100 + gauge + verdict. Jumlah bobot pass
maksimal = **100** (resolusi 13, durasi 8, fps 8, tanpa audio 6,
bitrate 6, loop 13, kecerahan 10, flicker 8, gerak 11, banding 4,
teks/brand 6, metadata maks 7). Cek flicker mengabaikan 0,5 detik
pertama/terakhir (fade in/out) supaya tidak memberi peringatan palsu.

- **SIAP UPLOAD (≥85)** / **PERLU PERBAIKAN (60–84)** /
  **JANGAN UPLOAD (<60)**, beserta alasan.

Cek otomatis (Pass / Warn / Fail, tiap cek punya tombol **Perbaiki**
yang langsung mengubah setting terkait):

| Cek | Isi |
|---|---|
| Resolusi | ≥1920×1080, atau ≥1080 px di kedua sisi (video AI) |
| Durasi | 5–60 detik |
| Frame rate | ada di daftar yang diizinkan (23.98–60) |
| Tanpa audio | lolos by design (render canvas tanpa audio) |
| Bitrate | cukup untuk resolusi |
| Loop seamless | bandingkan pixel frame 0 vs frame terakhir + skor kemiripan |
| Anti-kosong / anti-gelap | kecerahan rata-rata + stddev tiap frame sampel; gagal bila <8, >245, atau nyaris kosong |
| Flicker | lompatan kecerahan antar frame sampel |
| Banding | peringatan bila grain 0% + gradien luas |
| Teks / brand | pindai kode untuk `fillText` + string brand umum (bisa dicentang “teks memang disengaja”) |
| Jumlah gerak (Anti-Jelek) | selisih frame antar sampel; bila nyaris statis → peringatan besar “Terlalu polos — tambah elemen/gerak” + 3 saran perbaikan cepat |
| Metadata | judul ≤70 ideal / ≤200 maks, deskripsi ≥5 kata, keyword 5–49 (Adobe) & 7–50 (Shutterstock), kategori terisi, filename valid |

### 04 — EKSPOR (modal)
- Render & Download Video (MP4/MOV Alpha/PNG SEQ), Download Cover
  (frame 7.5s, PNG/JPG/WebP, skala 1–4×).
- Download metadata: `metadata.json`, `metadata-adobe.csv`,
  `metadata-shutterstock.csv` (kolom persis: `Filename, Description,
  Keywords, Categories, Mature content, Editorial`),
  `metadata.csv` generik. Validasi dulu: ditolak bila judul kosong /
  keyword <5 / kategori kosong — dan diberi tahu apa yang kurang.
- Logs (timestamp, clear, download .txt). Panduan MOV Alpha 3 tab.

## Spesifikasi stock (ringkasan riset)

Sumber: halaman bantuan resmi Adobe Stock Contributor & Shutterstock
Contributor. Angka di bawah yang dipakai preset & QA — jangan mengarang
angka lain.

### Adobe Stock
- Durasi 5–60 detik (ideal 10–30).
- Resolusi: horizontal 1920×1080 / 3840×2160, vertikal 1080×1920,
  square 1080×1080.
- Container MOV / MP4 / MPG, codec ProRes / H.264.
- Frame rate: 23.98 / 24 / 25 / 29.97 / 30 / 50 / 59.94 / 60 fps.
- Tanpa audio. Ukuran maks 3.9 GB.
- Judul ideal ≤70 karakter (maks 200). Keyword 5–49, 10 pertama
  paling penting.
- Tanpa nama brand / trademark / nama artis. Tanpa kata “vector”,
  “illustration”, “video”.
- Video AI: minimal 1080 px di kedua sisi.

### Shutterstock
- Format MOV / MP4, durasi 5–60 detik, ukuran maks 10 GB.
- Frame rate: 23.98 / 24 / 25 / 29.97 / 30 / 48 / 50 / 59.94 / 60
  fps. Rec.709.
- Tanpa audio, kecuali audio memperkuat konten.
- Deskripsi kalimat lengkap, minimal 5 kata, tanpa karakter spesial.
- Keyword 7–50. Kategori 1–2 wajib.
- CSV bulk upload kolom: `Filename, Description, Keywords,
  Categories, Mature content, Editorial`.

## Build (deploy-ready) + serve dist/

Source asli tetap di root repo (MacBook) dan langsung bisa dijalankan
tanpa build. Yang di-deploy hanya hasil build di `dist/`:

```bash
cd ~/motion.by-rj.com
npm install   # sekali saja — memasang esbuild (devDependency)
npm run build # hasil: dist/ (index.html + assets/js/bundle.js + assets/css/style.css)
npm run serve # serve dist/ di http://localhost:8080
```

Build memakai esbuild: JS digabung + di-minify + obfuscasi ringan
(rename variabel lokal, hapus komentar), CSS di-minify. **Tidak ada
source map** di dist/, dan README internal, AUDIT-v2.md,
v1-backup-2026-11-30/, scripts/, dan package.json tidak ikut ke dist/.
`dist/` sudah ada di `.gitignore`.

## Deploy ke Cloudflare Pages + custom domain motion.by-rj.com

1. Push folder ini ke repo Git (mis. `motion.by-rj.com`).
2. Cloudflare Dashboard → Workers & Pages → Create → Pages →
   Connect to Git → pilih repo → Framework preset: **None** →
   Build command: `npm run build` → Output directory: `dist`.
   (Alternatif tanpa build: Build command kosong, Output directory `/`
   — men-deploy source apa adanya, tidak di-minify.)
3. Setelah deploy, Pages memberi URL `*.pages.dev`. Cek dulu di sana.
4. Custom domain: Pages project → Custom domains → Set up a custom
   domain → isi `motion.by-rj.com` → Continue → Activate domain.
   Cloudflare menambahkan DNS otomatis untuk domain itu.
5. Tunggu DNS propagasi, lalu buka https://motion.by-rj.com.

## Isi harga & WhatsApp (lisensi Lifetime)

Buka `assets/js/config.js`, isi dua nilai ini:

```js
PRICE_TEXT: "Rp149.000 (sekali bayar)",        // contoh — isi harga sendiri
WHATSAPP_URL: "https://wa.me/6281234567890",  // contoh — isi nomor sendiri
```

Selama masih kosong, modal lisensi menampilkan "Belum diisi".
Jangan mengarang harga/nomor orang lain. Preset platform &
spesifikasi stock juga ada di `config.js` (`RJ_PLATFORM_PRESETS`,
`RJ_STOCK_SPECS`).

## Keterbatasan yang jujur (baca sebelum jualan)

- **MP4 via MediaRecorder.** Chrome/Edge umumnya mendukung
  `video/mp4`. Bila tidak, aplikasi memakai fallback **WebM** dan
  mencatat format sebenarnya di LOGS. Nama file mengikuti format
  yang benar-benar dihasilkan.
- **MOV Alpha bukan ProRes 4444.** Browser tidak bisa membuat file
  ProRes 4444 asli. Format "MOV Alpha" di sini merender **WebM VP9
  alpha** via MediaRecorder (transparan, bisa dipakai di browser &
  After Effects). Untuk alpha 100% ke Premiere/Final Cut/DaVinci,
  gunakan **PNG SEQ (ZIP)** — rangkaian PNG transparan per frame.
  Turbo WebCodecs VP9 alpha sudah diselidiki 2026-11-30 di Chrome 158:
  `VideoEncoder.isConfigSupported` MENOLAK `alpha: 'keep'` untuk
  VP9 (`vp09.00.10.08`, `vp09.02.10.10`), VP8, dan AVC, dan mp4-muxer
  menolak codec VP9 (`Unsupported video codec: vp09`) — jadi tidak
  ada jalur Turbo MOV Alpha; MediaRecorder WebM VP9 alpha (yang
  didukung `MediaRecorder.isTypeSupported`) dipertahankan.
- **MP4 di browser tidak menempelkan metadata otomatis ke dalam
  file.** Pakai file CSV di langkah Ekspor untuk bulk upload.
  Bila mau menempel tag ke MP4, pakai ffmpeg, contoh:
  ```bash
  ffmpeg -i emerald-aurora-flow-1920x1080.mp4 \
    -metadata title="Emerald Aurora Flow Abstract Calm Flowing Seamless Loop Background" \
    -metadata comment="keyword1, keyword2, keyword3" \
    -c copy emerald-aurora-flow-tagged.mp4
  ```
  (Catatan: tag MP4 standar tidak punya kolom keyword khusus —
  contributor portal tetap membaca CSV sebagai sumber metadata
  utama.)
- **Bulk ZIP = batch render video.** Pilih banyak file `.txt` (atau
  satu `.zip` berisi `.txt`); tiap file berisi kode `draw()` lengkap
  dan dirender jadi video satu per satu lewat jalur normal (Turbo
  WebCodecs bila bisa — jalur yang benar-benar dipakai dicatat di Log
  per file beserta durasi target vs wall-clock), lalu semua video
  dikemas dalam satu ZIP. Nama video di ZIP: prefix + counter
  (mis. `animasi-001.mp4`); slug nama file .txt dipakai sebagai nama
  dasar render. Batas: maks 50 file, 50 MB/file, 500 MB total.
  Hanya Lifetime. Prompt generator tetap ada di langkah 01 Brief.
- **PNG SEQ & Bulk ZIP butuh JSZip via CDN**
  (`cdn.jsdelivr.net`). Tanpa internet, kedua fitur itu menampilkan
  pesan error yang jelas, bukan gagal diam-diam.
- **Grain nonaktif untuk MOV Alpha** (grain akan merusak alpha).
- **Aset hanya di browser** (memory). Upload gambar/video hilang
  setelah refresh. Aset tersedia di kode sebagai
  `window.MOTION_ASSETS.image1 / image2 / video1 / video2`.
- **TURBO GPU (WebCodecs, engine `turbo`, mode CANVAS/KODE JS + MP4):**
  draw() dievaluasi di Web Worker (OffscreenCanvas), tiap frame
  di-encode VideoEncoder dengan timestamp eksplisit i/fps, lalu
  di-mux jadi MP4 dengan mp4-muxer 5.2.0 (CDN jsdelivr). Karena
  timestamp ditentukan nomor frame, Turbo lebih cepat dari real-time
  TANPA mengubah kecepatan video. Bila worker gagal, otomatis dicoba
  VideoEncoder di main thread (log mencatat jalurnya dengan jujur);
  bila WebCodecs tidak tersedia, otomatis memakai COMPAT
  (MediaRecorder real-time). Layer visual **teks/bentuk** ikut
  dirender di Turbo Worker (dikirim ter-serialisasi, digambar setelah
  draw() tiap frame). Mode SVG / VISUAL LAYER, format MOV Alpha,
  kode yang memakai DOM/aset, atau layer **gambar** aktif selalu
  memakai MediaRecorder real-time — fallback ini ditulis juga di
  status render (#renderStatus), bukan hanya di Log.
- **REAL-TIME / COMPAT (MediaRecorder) berjalan real-time di browser:**
  video 10 dtk butuh ~10 dtk render, supaya kecepatannya sama persis
  dengan preview. MediaRecorder memberi timestamp dari waktu dinding,
  jadi frame ke-i ditahan sampai deadline start + (i+1)/fps. Untuk
  render kilat offline tanpa WebCodecs, pakai PNG SEQ + ffmpeg
  (contoh: `ffmpeg -framerate 30 -i frame_%04d.png -c:v libx264
  -pix_fmt yuv420p out.mp4`).
- **PNG SEQ sudah deterministik per frame** (frame ke-i digambar pada
  t = i/fps, tanpa memakai wall-clock), jadi tidak terpengaruh
  masalah kecepatan render video.
- **Padding ukuran file:** bila hasil render lebih kecil dari
  "Output minimal size", byte nol ditambahkan di akhir file. Ini
  padding, bukan kualitas tambahan — dicatat di LOGS.
- **Mode Free:** maks 15 detik, maks 1080p, MP4 saja, watermark
  "MOTION BY RJ — FREE" di hasil render & preview, tanpa Bulk ZIP
  & PNG SEQ. Aktivasi Lifetime memakai kode format `RJ-LIFE-xxxx`
  (validasi lokal placeholder, tersimpan di localStorage).
- **QA memakai frame preview** (maks 640 px lebar untuk kecepatan);
  cek resolusi memakai nilai pengaturan, bukan pixel QA. QA tidak
  bisa mendeteksi masalah kompresi akhir atau kebijakan reviewer
  yang berubah.

## Struktur file

```
index.html                  — layout v2: topbar + stepper 4 langkah,
                              panel Brief kiri, stage tengah, panel QA
                              kanan, drawer editor bawah, modal Ekspor
assets/css/style.css        — tema gelap tinta #0B0F14 + lime #C6F135
assets/js/config.js         — harga/WA placeholder + preset platform
                              + spesifikasi stock
assets/js/examples.js       — contoh draw() New Year 2027 (jangan diubah)
assets/js/app.js            — semua logika (brief, render, QA, ekspor)
scripts/build.mjs           — build dist/ (esbuild: minify + obfuscasi ringan)
package.json                — script build/serve + esbuild (devDependency)
dist/                       — hasil build (deploy-ready, di-.gitignore)
v1-backup-2026-11-30/       — backup v1 (index, style, app, config)
AUDIT-v2.md                 — audit v2 (internal, tidak ikut ke dist/)
```

## Riwayat versi

- **v1** (2026-11-30): layout sidebar kiri + viewport tengah +
  editor bawah + panel kanan, tema krem/coral.
- **v2 "Stock Flow"** (2026-11-30): rebuild total — stepper 4
  langkah, Stock Brief Builder, preset platform, Stock Score + QA
  otomatis, contact sheet, ekspor metadata CSV/JSON, tema gelap
  tinta + lime. Semua kemampuan render v1 dipertahankan.
- **v2.1** (2026-11-30): QA bobot pass maksimal 100 (dulu 97);
  cek flicker abaikan tepi 0,5 dtk (tanpa Warn palsu dari fade);
  Bulk ZIP dibangun ulang jadi batch render video dari file kode
  .txt; layer teks/bentuk didukung Turbo Worker (layer gambar tetap
  fallback MediaRecorder + status terlihat); MOV Alpha tetap WebM
  VP9 alpha — Turbo VP9 alpha terbukti tidak didukung Chrome 158;
  build `dist/` (esbuild, tanpa source map) + `?autotest=1`
  diperluas (Turbo draw-v3, Turbo ringan 3 dtk, pacing Real-time,
  QA skor-maks, flicker, PNG SEQ 30 file, Bulk 3 file).

## Lisensi kode

Kode di repo ini milik Ricky Januari / RJ Motion.
