// Screenshot + cek modal PROMPT AI di MacBook — CDP (tanpa dependensi, Node 22+).
// Pakai:  node modal-shot.mjs [baseUrl] [outDir]
//   Menyalakan server root proyek + Chrome headless sendiri, lalu mematikannya.
//   Membuka modal PROMPT AI, memeriksa isi keempat tab (verbatim situs asli),
//   dan menyimpan screenshot tiap tab. Exit 0 bila semua cek lolos.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const BASE = process.argv[2] || 'http://localhost:8080';
const OUT = process.argv[3] || '/tmp/sf-promptai-modal';
const ROOT = '/Users/rickyjanuari/motion.by-rj.com';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
mkdirSync(OUT, { recursive: true });

const results = { ok: true, checks: [] };
function check(name, pass, data) {
  results.checks.push({ name, pass: !!pass, ...(data ? { data } : {}) });
  if (!pass) results.ok = false;
  console.log((pass ? 'PASS' : 'FAIL') + ' ' + name + (data ? ' ' + JSON.stringify(data) : ''));
}
async function getJson(url) { const r = await fetch(url); return r.json(); }

let server, chrome;
function killAll() {
  try { chrome && chrome.kill('SIGKILL'); } catch (e) {}
  try { server && server.kill('SIGKILL'); } catch (e) {}
  try { execSync('pkill -f "remote-debugging-port=9223"'); } catch (e) {}
}
process.on('exit', killAll);
process.on('SIGINT', () => { killAll(); process.exit(1); });

server = spawn('python3', ['-m', 'http.server', '8080', '--directory', ROOT], { stdio: 'ignore' });
await sleep(1500);
try {
  const r = await fetch(BASE + '/');
  check('http200-root', r.status === 200, { status: r.status });
} catch (e) { check('http200-root', false, { error: String(e) }); process.exit(1); }

chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9223', '--user-data-dir=/tmp/chrome-promptai-modal',
  '--no-first-run', '--disable-gpu', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
let targets = null;
for (let i = 0; i < 30; i++) {
  await sleep(1000);
  try { targets = await getJson('http://localhost:9223/json/list'); break; } catch (e) {}
}
if (!targets) { console.log('FAIL chrome-cdp tidak bisa dibuka'); process.exit(1); }
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let msgId = 0;
const pending = new Map();
const consoleErrors = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Runtime.exceptionThrown') consoleErrors.push('exception: ' + JSON.stringify(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text || '').slice(0, 300));
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') consoleErrors.push('console.error: ' + m.params.args.map((a) => a.value || a.description || '').join(' ').slice(0, 300));
};
function send(method, params) {
  return new Promise((resolve) => {
    const id = ++msgId;
    pending.set(id, resolve);
    ws.send(JSON.stringify({ id, method, params: params || {} }));
  });
}
async function evalJs(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.result?.exceptionDetails) return { __error: r.result.exceptionDetails.exception?.description || 'eval error' };
  return r.result?.result?.value;
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  if (r.result?.data) writeFileSync(join(OUT, name), Buffer.from(r.result.data, 'base64'));
  return !!r.result?.data;
}
async function click(sel) {
  return evalJs(`(function(){var el=document.querySelector(${JSON.stringify(sel)}); if(!el) return 'missing'; el.click(); return 'ok';})()`);
}
await send('Runtime.enable');
await send('Page.enable');

await send('Page.navigate', { url: BASE + '/' });
await sleep(4000);
check('modal-button-ada', await evalJs(`!!document.getElementById('btnPromptAI')`));
await click('#btnPromptAI');
await sleep(800);
const modalCls = await evalJs(`document.getElementById('modalPromptAI').className`);
check('modal-terbuka', /open|show|active/.test(modalCls || '') || await evalJs(`getComputedStyle(document.getElementById('modalPromptAI')).display !== 'none'`), { cls: modalCls });
check('modal-judul', await evalJs(`document.querySelector('#modalPromptAI h2').textContent`) === 'PROMPT PEMBUAT KODE CANVAS AI');
check('modal-subjudul', await evalJs(`document.querySelector('#modalPromptAI .sub').textContent`) === 'Pilih fitur prompt generator untuk ChatGPT / Claude / Gemini Anda.');

// Label + opsi hasil check HTML asli
check('label-tema-nomor', await evalJs(`document.querySelector('#ptab-template .field label').textContent`) === '1. Isi Tema Video');
check('placeholder-tema', await evalJs(`document.getElementById('paTheme').placeholder`) === 'Masukkan tema video atau pilih di bawah...');
check('placeholder-cari-tema', await evalJs(`document.getElementById('paThemeSearch').placeholder`) === '🔍 Cari dari 150+ preset tema premium...');
check('kategori-koma-lifestyle', await evalJs(`Array.from(document.getElementById('paThemeCat').options).map(o=>o.value).includes('Lifestyle, Fitness & Sports')`));
check('kategori-koma-nature', await evalJs(`Array.from(document.getElementById('paThemeCat').options).map(o=>o.value).includes('Nature, Travel & Services')`));
check('kategori-koma-cyber', await evalJs(`Array.from(document.getElementById('paStyleCat').options).map(o=>o.value).includes('Cyber, Tech & AI HUD')`));
check('resolusi-label-asli', await evalJs(`document.getElementById('paRes').options[0].textContent`) === '1080p - Full HD (Standard Microstock Recommended)');

// Tab 1 — Template
check('template-role', await evalJs(`document.getElementById('paOutTemplate').value.includes('Kamu adalah Motion Graphics Designer profesional dan JavaScript Canvas API Developer untuk video microstock premium.')`));
check('template-resolusi', await evalJs(`document.getElementById('paOutTemplate').value.includes('RESOLUSI: 1080p Full HD')`));
check('template-pro', await evalJs(`document.getElementById('paOutTemplate').value.includes('ATURAN KUALITAS PRO (tambahan Stock Flow):')`));
check('template-btn-salinan', await evalJs(`document.getElementById('paCopyTemplate').textContent.includes('Salin Template Prompt AI')`));
await shot('promptai-tab-template.png');

// Tab 2 — Single
await click('#promptAiTabs button[data-ptab="single"]');
await sleep(400);
check('single-header', await evalJs(`document.getElementById('psOut').value.includes('Buat kode JavaScript Canvas lengkap untuk Motion Studio berdasarkan pengaturan berikut:')`));
check('single-scene1', await evalJs(`document.getElementById('psOut').value.includes('Jika jumlah scene hanya 1, jangan memaksa pergantian scene. Buat satu visual utama yang tetap hidup sepanjang durasi.')`));
await shot('promptai-tab-single.png');

// Tab 3 — Icon
await click('#promptAiTabs button[data-ptab="icon"]');
await sleep(400);
check('icon-header', await evalJs(`document.getElementById('piOut').value.includes('Buatkan saya 1 variasi kode JavaScript Canvas untuk animasi icon.')`));
check('icon-config', await evalJs(`document.getElementById('piOut').value.includes('ICON_COUNT=1') && document.getElementById('piOut').value.includes('FORMAT=TRANSPARENT_MOV')`));
await shot('promptai-tab-icon.png');

// Tab 4 — Footage
await click('#promptAiTabs button[data-ptab="footage"]');
await sleep(400);
check('footage-header', await evalJs(`document.getElementById('pfOut').value.includes('Buatkan saya kode JavaScript Canvas untuk footage video loop.')`));
check('footage-aurora', await evalJs(`document.getElementById('pfOut').value.includes('Background harus berupa langit malam gelap pekat (#0a0d14) dengan aurora hijau emerald dan bintang kecil.')`));
check('footage-config', await evalJs(`document.getElementById('pfOut').value.includes('FORMAT=MP4')`));
await shot('promptai-tab-footage.png');

// Tutup modal (Esc)
await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
await sleep(400);
check('modal-tutup-esc', await evalJs(`getComputedStyle(document.getElementById('modalPromptAI')).display === 'none' || !/open/.test(document.getElementById('modalPromptAI').className)`));
check('console-error-0', consoleErrors.length === 0, { errors: consoleErrors });

writeFileSync(join(OUT, 'summary.json'), JSON.stringify(results, null, 2));
console.log('\n' + (results.ok ? 'ALL PASS' : 'ADA FAIL') + ' — ' + results.checks.filter((c) => c.pass).length + '/' + results.checks.length);
process.exit(results.ok ? 0 : 1);
