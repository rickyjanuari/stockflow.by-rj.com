// Verifikasi Stage-First di MacBook — CDP (tanpa dependensi, Node 22+).
// Pakai:  node cdp-verify.mjs [baseUrl] [outDir]
//   baseUrl default http://localhost:8080  (serve root ~/motion.by-rj.com)
//   Menyalakan server + Chrome headless sendiri, lalu mematikannya.
// Hasil: screenshots + ringkasan JSON di outDir; exit 0 bila semua cek lolos.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const BASE = process.argv[2] || 'http://localhost:8080';
const OUT = process.argv[3] || '/tmp/sf-stagefirst-verify';
const ROOT = '/Users/rickyjanuari/motion.by-rj.com';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DL = '/tmp/sf-dl';
mkdirSync(OUT, { recursive: true });
mkdirSync(DL, { recursive: true });

const results = { ok: true, checks: [], stage: {}, drawers: {}, flow: {}, autotest: null, consoleErrors: [] };
function check(name, pass, data) {
  results.checks.push({ name, pass: !!pass, ...(data ? { data } : {}) });
  if (!pass) results.ok = false;
  console.log((pass ? 'PASS' : 'FAIL') + ' ' + name + (data ? ' ' + JSON.stringify(data) : ''));
}
const sleepMs = (ms) => sleep(ms);
async function getJson(url) {
  const r = await fetch(url);
  return r.json();
}

let server, chrome;
function killAll() {
  try { chrome && chrome.kill('SIGKILL'); } catch (e) {}
  try { server && server.kill('SIGKILL'); } catch (e) {}
  try { execSync('pkill -f "remote-debugging-port=9222"'); } catch (e) {}
}
process.on('exit', killAll);
process.on('SIGINT', () => { killAll(); process.exit(1); });

// 1) Server lokal root proyek
server = spawn('python3', ['-m', 'http.server', '8080', '--directory', ROOT], { stdio: 'ignore' });
await sleepMs(1500);
try {
  const r = await fetch(BASE + '/');
  check('http200-root', r.status === 200, { status: r.status });
  const r2 = await fetch(BASE + '/assets/js/app.js');
  check('http200-appjs', r2.status === 200, { status: r2.status });
} catch (e) { check('http200-root', false, { error: String(e) }); }

// 2) Chrome headless + CDP
chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9222', '--user-data-dir=/tmp/chrome-stagefirst',
  '--no-first-run', '--disable-gpu', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
let targets = null;
for (let i = 0; i < 30; i++) {
  await sleepMs(1000);
  try { targets = await getJson('http://localhost:9222/json/list'); break; } catch (e) {}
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
  if (m.method === 'Network.loadingFailed' && m.params.errorText !== 'net::ERR_ABORTED') consoleErrors.push('netfail: ' + (m.params.errorText || ''));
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
async function key(keyName, code, modifiers) {
  await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: keyName, code, windowsVirtualKeyCode: keyName === 'Escape' ? 27 : 13, modifiers: modifiers || 0 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: keyName, code, windowsVirtualKeyCode: keyName === 'Escape' ? 27 : 13, modifiers: modifiers || 0 });
}
await send('Runtime.enable');
await send('Page.enable');
await send('Network.enable');
await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL, eventsEnabled: true });

// 3) Buka app 1440x900
await send('Page.navigate', { url: BASE + '/' });
await sleepMs(4000);
const metrics = await evalJs(`(function(){
  var st=document.getElementById('stage').getBoundingClientRect();
  var cv=document.getElementById('previewCanvas').getBoundingClientRect();
  return { innerW: window.innerWidth, innerH: window.innerHeight,
    scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
    stage: { w: Math.round(st.width), h: Math.round(st.height) },
    canvas: { w: Math.round(cv.width), h: Math.round(cv.height) },
    toolOpen: document.getElementById('toolcol').classList.contains('open'),
    inspOpen: document.getElementById('panelQA').classList.contains('open'),
    editorVisible: document.getElementById('editorStrip').getBoundingClientRect().height > 100,
    title: document.title };
})()`);
console.log('METRICS', JSON.stringify(metrics));
results.stage['1440x900'] = metrics.stage;
check('no-overflow-1440', metrics.scrollW <= metrics.innerW && metrics.scrollH <= metrics.innerH, { scrollW: metrics.scrollW, scrollH: metrics.scrollH });
check('stage-lebar-besar', metrics.stage.w >= 850, { stageW: metrics.stage.w });
check('stage-tinggi-ok', metrics.stage.h >= 380, { stageH: metrics.stage.h });
check('drawer-default-tertutup', metrics.toolOpen === false && metrics.inspOpen === false, metrics);
check('editor-terlihat', metrics.editorVisible === true, {});
await shot('stockflow-stagefirst-1440x900.png');

// 4) Drawer kiri: buka via rail -> tutup X -> buka lagi -> Esc -> buka lagi -> backdrop
await evalJs(`document.querySelector('#rail .rail-btn[data-toolpanel="brief"]').click()`);
await sleepMs(500);
let d = await evalJs(`({open: document.getElementById('toolcol').classList.contains('open'), backdrop: document.getElementById('drawerBackdrop').classList.contains('open'), active: document.querySelector('#rail .rail-btn[data-toolpanel="brief"]').classList.contains('active')})`);
check('drawer-kiri-buka', d.open === true && d.backdrop === true && d.active === true, d);
await shot('stockflow-stagefirst-drawer-kiri.png');
await click('#btnCloseTool'); await sleepMs(400);
d = await evalJs(`({open: document.getElementById('toolcol').classList.contains('open'), backdrop: document.getElementById('drawerBackdrop').classList.contains('open')})`);
check('drawer-kiri-tutup-X', d.open === false && d.backdrop === false, d);
await evalJs(`document.querySelector('#rail .rail-btn[data-toolpanel="brief"]').click()`);
await sleepMs(400);
await key('Escape', 'Escape'); await sleepMs(400);
d = await evalJs(`({open: document.getElementById('toolcol').classList.contains('open')})`);
check('drawer-kiri-tutup-Esc', d.open === false, d);
await evalJs(`document.querySelector('#rail .rail-btn[data-toolpanel="bulk"]').click()`);
await sleepMs(400);
await click('#drawerBackdrop'); await sleepMs(400);
d = await evalJs(`({open: document.getElementById('toolcol').classList.contains('open')})`);
check('drawer-kiri-tutup-backdrop', d.open === false, d);

// 5) Drawer kanan: toggle topbar -> tutup Esc -> buka via lencana skor
await click('#btnToggleInspector'); await sleepMs(500);
d = await evalJs(`({open: document.getElementById('panelQA').classList.contains('open'), backdrop: document.getElementById('drawerBackdrop').classList.contains('open')})`);
check('drawer-kanan-buka', d.open === true && d.backdrop === true, d);
await shot('stockflow-stagefirst-drawer-kanan.png');
await key('Escape', 'Escape'); await sleepMs(400);
d = await evalJs(`({open: document.getElementById('panelQA').classList.contains('open')})`);
check('drawer-kanan-tutup-Esc', d.open === false, d);
await click('#topScoreChip'); await sleepMs(500);
d = await evalJs(`({open: document.getElementById('panelQA').classList.contains('open')})`);
check('drawer-kanan-buka-via-skor', d.open === true, d);
await click('#btnCloseInspector'); await sleepMs(400);
d = await evalJs(`({open: document.getElementById('panelQA').classList.contains('open')})`);
check('drawer-kanan-tutup-X', d.open === false, d);

// 6) Filmstrip: default terlipat (stage tinggi), tombol bisa buka/tutup
d = await evalJs(`({collapsed: document.querySelector('.stage-card').classList.contains('strip-collapsed'), visible: getComputedStyle(document.getElementById('filmstrip')).display})`);
check('filmstrip-default-lipat', d.collapsed === true && d.visible === 'none', d);
await click('#btnToggleStrip'); await sleepMs(300);
d = await evalJs(`({collapsed: document.querySelector('.stage-card').classList.contains('strip-collapsed'), visible: getComputedStyle(document.getElementById('filmstrip')).display})`);
check('filmstrip-buka', d.collapsed === false && d.visible === 'grid', d);
await click('#btnToggleStrip'); await sleepMs(300);
d = await evalJs(`({collapsed: document.querySelector('.stage-card').classList.contains('strip-collapsed'), visible: getComputedStyle(document.getElementById('filmstrip')).display})`);
check('filmstrip-lipat', d.collapsed === true && d.visible === 'none', d);

// 7) Alur klik utama: Brief -> Render & Periksa -> Skor -> Ekspor CSV
await evalJs(`document.querySelector('#rail .rail-btn[data-toolpanel="brief"]').click()`);
await sleepMs(400);
await evalJs(`(function(){
  document.getElementById('briefNiche').value='abstract';
  document.getElementById('briefSubject').value='Emerald Aurora Flow';
  document.getElementById('briefMood').value='calm';
  document.getElementById('briefMotion').value='flowing waves';
  document.getElementById('briefPlatform').value='adobe';
})()`);
await click('#btnBuildBrief'); await sleepMs(1200);
let meta = await evalJs(`({title: document.getElementById('metaTitle').value, kw: document.getElementById('metaKeywords').value.split(',').filter(Boolean).length, file: document.getElementById('metaFilename').value})`);
check('brief-metadata', meta.title.length > 0 && meta.kw >= 20, meta);
results.flow.brief = meta;
await key('Escape', 'Escape'); await sleepMs(400);
d = await evalJs(`({open: document.getElementById('toolcol').classList.contains('open')})`);
check('brief-drawer-tutup-Esc', d.open === false, d);
// Render & Periksa via Ctrl+Enter (render 15 dtk 1080p draw-v3 — berat, tunggu sampai 240 dtk)
const t0 = Date.now();
await key('Enter', 'Enter', 2);
let chip = 'Skor —';
for (let i = 0; i < 48; i++) {
  await sleepMs(5000);
  chip = await evalJs(`document.getElementById('topScoreChip').textContent`);
  if (chip && chip !== 'Skor —' && chip.indexOf('…') === -1) break;
}
const wallSec = +((Date.now() - t0) / 1000).toFixed(1);
check('render-periksa-skor', chip && chip !== 'Skor —', { chip, wallSec });
results.flow.scoreChip = chip; results.flow.renderWallSec = wallSec;
await click('#topScoreChip'); await sleepMs(500);
d = await evalJs(`({inspOpen: document.getElementById('panelQA').classList.contains('open'), verdict: document.getElementById('scoreVerdict').textContent, num: document.getElementById('scoreNum').textContent})`);
check('skor-di-drawer-QA', d.inspOpen === true && d.num !== '—', d);
results.flow.qa = d;
await click('#btnGoExport'); await sleepMs(800);
d = await evalJs(`({modal: document.getElementById('modalExport').classList.contains('open'), valid: document.getElementById('exportValid').textContent})`);
check('modal-ekspor', d.modal === true, d);
await click('#btnDlMetaShutter'); await sleepMs(3000);
const dlFiles = readdirSync(DL).filter((f) => f.endsWith('.csv'));
check('csv-shutterstock-terunduh', dlFiles.length > 0, { files: dlFiles });
results.flow.csv = dlFiles;
await evalJs(`document.querySelector('[data-close="modalExport"]').click()`);

// 8) Resolusi 1920x1080
await send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
await sleepMs(1500);
const m2 = await evalJs(`(function(){
  var st=document.getElementById('stage').getBoundingClientRect();
  return { innerW: window.innerWidth, innerH: window.innerHeight,
    scrollW: document.documentElement.scrollWidth, scrollH: document.documentElement.scrollHeight,
    stage: { w: Math.round(st.width), h: Math.round(st.height) } };
})()`);
results.stage['1920x1080'] = m2.stage;
check('no-overflow-1920', m2.scrollW <= m2.innerW && m2.scrollH <= m2.innerH, { scrollW: m2.scrollW, scrollH: m2.scrollH });
check('stage-1920-lebar', m2.stage.w >= 1100, { stageW: m2.stage.w });
await shot('stockflow-stagefirst-1920x1080.png');
await send('Emulation.clearDeviceMetricsOverride');

// 9) Autotest (?autotest=1) di tab yang sama
await send('Page.navigate', { url: BASE + '/?autotest=1' });
let done = false;
for (let i = 0; i < 60; i++) {
  await sleepMs(5000);
  const t = await evalJs(`document.title`);
  if (t === 'AUTOTEST-DONE') { done = true; break; }
}
check('autotest-selesai', done === true, {});
if (done) {
  const raw = await evalJs(`document.getElementById('autotestOut').textContent`);
  try {
    const at = JSON.parse(raw);
    results.autotest = { ok: at.ok, steps: at.steps.map((s) => ({ name: s.name, data: s.name === 'render' || s.name === 'realtime' || s.name === 'turbo_light' ? { bytes: s.data?.bytes, wallSec: s.data?.wallSec, targetSec: s.data?.targetSec } : s.name === 'bulk' ? { count: s.data?.count, okCount: s.data?.okCount } : s.name === 'qa_maxweight' ? s.data : s.name === 'qa_example' ? { score: s.data?.score, verdict: s.data?.verdict, flickerStatus: s.data?.flickerStatus } : s.name === 'qa_blank' ? { score: s.data?.score, verdict: s.data?.verdict } : s.name === 'pngseq' ? { files: s.data?.files, pngSignature: s.data?.pngSignature } : s.data })) };
    writeFileSync(join(OUT, 'autotest-result.json'), raw);
    const tl = at.steps.find((s) => s.name === 'turbo_light');
    if (tl && tl.data?.base64) {
      writeFileSync('/tmp/turbo3.mp4', Buffer.from(tl.data.base64.split(',')[1], 'base64'));
      check('autotest-turbo_light', tl.data.wallSec < 3, { wallSec: tl.data.wallSec });
    }
    const qw = at.steps.find((s) => s.name === 'qa_maxweight');
    check('autotest-qa-maxweight-100', qw?.data?.maxWeight === 100, { maxWeight: qw?.data?.maxWeight });
    check('autotest-ok', at.ok === true, {});
  } catch (e) { check('autotest-parse', false, { error: String(e) }); }
}

// 10) Console errors
results.consoleErrors = consoleErrors;
check('console-error-0', consoleErrors.length === 0, { errors: consoleErrors.slice(0, 5) });

writeFileSync(join(OUT, 'summary.json'), JSON.stringify(results, null, 2));
console.log('RINGKASAN:', JSON.stringify(results, null, 2));
killAll();
process.exit(results.ok ? 0 : 1);
