// RJ Motion — Stock Flow v2
// KONFIGURASI LISENSI & KONTAK
// ------------------------------------------------------------------
// PENTING: harga dan nomor WhatsApp BELUM diisi. Isi sendiri di sini
// sebelum membagikan aplikasi ini ke orang lain. Jangan mengarang
// harga / nomor kontak.
//   PRICE_TEXT   : contoh "Rp149.000 sekali bayar" (atau kosongkan)
//   WHATSAPP_URL : contoh "https://wa.me/6281234567890?text=Halo..."
// Bila masih kosong, modal lisensi menampilkan "Belum diisi".
// ------------------------------------------------------------------
window.RJ_CONFIG = {
  PRICE_TEXT: "",        // <-- ISI_SENDIRI, contoh: "Rp149.000 (sekali bayar)"
  WHATSAPP_URL: "",      // <-- ISI_SENDIRI, contoh: "https://wa.me/62xxxxxxxxxx"
  FREE: {
    MAX_DURATION_SEC: 15,
    MAX_HEIGHT: 1080,          // resolusi vertikal maks (720p / 1080p)
    ALLOWED_FORMATS: ["mp4"],  // hanya MP4
    WATERMARK_TEXT: "MOTION BY RJ — FREE",
    ALLOW_BULK_ZIP: false,
    ALLOW_PNG_SEQ: false
  },
  LICENSE_KEY_PREFIX: "RJ-LIFE-"
};

// ------------------------------------------------------------------
// PRESET EKSPOR PER PLATFORM (Stock Flow v2)
// Angka di sini mengikuti riset spesifikasi publik Adobe Stock &
// Shutterstock (lihat README.md + panel Bantuan). Bukan garansi lolos:
// keputusan akhir tetap di reviewer masing-masing platform.
// ------------------------------------------------------------------
window.RJ_PLATFORM_PRESETS = {
  adobe: {
    label: "Adobe Stock",
    width: 1920, height: 1080, fps: 30, duration: 10,
    bitrateMbps: 25, format: "mp4",
    note: "Adobe: 5–60 dtk (ideal 10–30), 1920×1080 / 3840×2160, H.264/ProRes, fps 23.98/24/25/29.97/30/50/59.94/60, tanpa audio, maks 3.9 GB, judul ideal ≤70 karakter (maks 200), keyword 5–49 (10 pertama paling penting)."
  },
  shutterstock: {
    label: "Shutterstock",
    width: 1920, height: 1080, fps: 30, duration: 10,
    bitrateMbps: 25, format: "mp4",
    note: "Shutterstock: MOV/MP4, 5–60 dtk, maks 10 GB, fps 23.98/24/25/29.97/30/48/50/59.94/60, Rec.709, tanpa audio kecuali memperkuat, deskripsi kalimat lengkap min 5 kata, keyword 7–50, kategori 1–2 wajib."
  },
  pond5: {
    label: "Pond5",
    width: 1920, height: 1080, fps: 30, duration: 10,
    bitrateMbps: 25, format: "mp4",
    note: "Pond5: MP4/MOV, 5–60 dtk, 1920×1080 ke atas, 30 fps aman, tanpa audio untuk loop abstrak, keyword 7–50."
  },
  dreamstime: {
    label: "Dreamstime",
    width: 1920, height: 1080, fps: 30, duration: 10,
    bitrateMbps: 25, format: "mp4",
    note: "Dreamstime: MP4/MOV, 5–60 dtk, 1920×1080 ke atas, 30 fps, tanpa audio, judul deskriptif, keyword relevan 7–50."
  },
  envato: {
    label: "Envato",
    width: 1920, height: 1080, fps: 30, duration: 10,
    bitrateMbps: 25, format: "mp4",
    note: "Envato (VideoHive): MP4/MOV, 5–60 dtk, 1920×1080 ke atas, 30 fps, tanpa audio untuk loop, judul + deskripsi lengkap, keyword relevan."
  }
};

// Spesifikasi ringkas untuk panel Bantuan (sumber: halaman bantuan
// resmi Adobe Stock Contributor & Shutterstock Contributor).
window.RJ_STOCK_SPECS = {
  adobe: [
    "Durasi 5–60 detik (ideal 10–30 detik).",
    "Resolusi: horizontal 1920×1080 / 3840×2160, vertikal 1080×1920, square 1080×1080.",
    "Container MOV / MP4 / MPG, codec ProRes / H.264.",
    "Frame rate: 23.98 / 24 / 25 / 29.97 / 30 / 50 / 59.94 / 60 fps.",
    "Tanpa audio. Ukuran maks 3.9 GB.",
    "Judul ideal ≤70 karakter (maks 200). Keyword 5–49, 10 pertama paling penting.",
    "Tanpa nama brand / trademark / nama artis. Tanpa kata “vector”, “illustration”, “video”.",
    "Video AI: minimal 1080 px di kedua sisi."
  ],
  shutterstock: [
    "Format MOV / MP4, durasi 5–60 detik, ukuran maks 10 GB.",
    "Frame rate: 23.98 / 24 / 25 / 29.97 / 30 / 48 / 50 / 59.94 / 60 fps. Rec.709.",
    "Tanpa audio, kecuali audio memperkuat konten.",
    "Deskripsi kalimat lengkap, minimal 5 kata, tanpa karakter spesial.",
    "Keyword 7–50. Kategori 1–2 wajib diisi.",
    "CSV bulk upload kolom: Filename, Description, Keywords, Categories, Mature content, Editorial."
  ]
};
