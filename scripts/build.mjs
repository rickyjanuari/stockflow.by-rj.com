#!/usr/bin/env node
// Build Stock Flow v2 -> dist/ (deploy-ready, tetap vanilla).
//  - JS (config.js + examples.js + prompt-ai.js + app.js, urutan muat dipertahankan)
//    di-minify + obfuscasi ringan (rename variabel lokal, hapus komentar)
//    via esbuild, lalu digabung jadi SATU bundle: assets/js/bundle.js.
//  - CSS di-minify via esbuild -> assets/css/style.css.
//  - index.html disalin, 4 tag <script> lokal diganti 1 tag bundle.
//    Tag CDN (JSZip, mp4-muxer) tetap apa adanya.
//  - TIDAK ikut ke dist/: source map, README, AUDIT-v2.md,
//    v1-backup-2026-11-30/, file contoh mentah, scripts/, package.json.
//  - Source asli tetap di root repo (MacBook); yang di-deploy hanya dist/.
//
// Pakai:  npm install   (sekali saja — memasang esbuild devDependency)
//         npm run build
// Serve:  npm run serve        (serve dist/ di http://localhost:8080)
//         atau: python3 -m http.server 8080 --directory dist
import { createRequire } from 'node:module';
import { rm, mkdir, readFile, writeFile, readdir, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
const require = createRequire(import.meta.url);

let esbuild;
try {
  esbuild = require('esbuild');
} catch (e) {
  console.error('esbuild belum terpasang. Jalankan dulu: npm install');
  process.exit(1);
}

const JS_FILES = ['assets/js/config.js', 'assets/js/examples.js', 'assets/js/prompt-ai.js', 'assets/js/app.js'];

async function main() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(join(dist, 'assets/js'), { recursive: true });
  await mkdir(join(dist, 'assets/css'), { recursive: true });

  // JS: transform per file (minify, tanpa sourcemap), lalu gabung.
  // transform (bukan bundle) menjaga semantik file non-modul yang
  // berkomunikasi lewat window.* dan urutan <script>.
  const parts = [];
  for (const f of JS_FILES) {
    const code = await readFile(join(root, f), 'utf8');
    const out = await esbuild.transform(code, {
      loader: 'js', minify: true, target: 'es2020', sourcemap: false,
    });
    if (out.warnings.length) console.warn('esbuild warnings', f, out.warnings);
    parts.push('/* ' + f + ' (minified) */\n' + out.code);
  }
  await writeFile(join(dist, 'assets/js/bundle.js'), parts.join('\n'), 'utf8');

  // CSS minify
  const css = await readFile(join(root, 'assets/css/style.css'), 'utf8');
  const cssOut = await esbuild.transform(css, {
    loader: 'css', minify: true, sourcemap: false,
  });
  await writeFile(join(dist, 'assets/css/style.css'), cssOut.code, 'utf8');

  // HTML: ganti 3 script lokal jadi 1 bundle
  let html = await readFile(join(root, 'index.html'), 'utf8');
  const tags = [
    '<script src="assets/js/config.js"></script>',
    '<script src="assets/js/examples.js"></script>',
    '<script src="assets/js/prompt-ai.js"></script>',
    '<script src="assets/js/app.js"></script>',
  ];
  for (const t of tags) {
    if (!html.includes(t)) throw new Error('tag script tidak ditemukan di index.html: ' + t);
  }
  html = html.replace(tags[0], '<script src="assets/js/bundle.js"></script>');
  html = html.replace(tags[1] + '\n', '').replace(tags[2] + '\n', '').replace(tags[3] + '\n', '');
  await writeFile(join(dist, 'index.html'), html, 'utf8');

  // Laporan + verifikasi isi dist
  async function sizes(dir, prefix = '') {
    const out = [];
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) out.push(...await sizes(p, prefix + e.name + '/'));
      else {
        const { size } = await stat(p);
        out.push(prefix + e.name + ' — ' + (size / 1024).toFixed(1) + ' KB');
      }
    }
    return out;
  }
  console.log('dist/ dibuat:');
  for (const line of await sizes(dist)) console.log('  ' + line);
  const bundle = await readFile(join(dist, 'assets/js/bundle.js'), 'utf8');
  if (/sourceMappingURL/.test(bundle)) throw new Error('bundle mengandung source map!');
  console.log('OK: tanpa source map. Deploy: serve/upload isi dist/ saja.');
}

main().catch((e) => { console.error('BUILD GAGAL:', e.message); process.exit(1); });
