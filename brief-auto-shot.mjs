// Screenshot + cek Brief Auto-Isi di MacBook — CDP (tanpa dependensi, Node 22+).
// Pakai:  node brief-auto-shot.mjs [baseUrl] [outDir]
//   Menyalakan server root proyek + Chrome headless sendiri, lalu mematikannya.
//   Memeriksa: init auto-isi, Seasonal + Soft Pastel Waves, 🎲 Acak,
//   countdown -> non-loop, dan prompt hasil buildBrief. Exit 0 bila semua lolos.
import { spawn, execSync } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';

const BASE = process.argv[2] || 'http://localhost:8081';
const OUT = process.argv[3] || '/tmp/sf-briefauto';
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
  try { execSync('pkill -f "remote-debugging-port=9224"'); } catch (e) {}
}
process.on('exit', killAll);
process.on('SIGINT', () => { killAll(); process.exit(1); });

server = spawn('python3', ['-m', 'http.server', '8081', '--directory', ROOT], { stdio: 'ignore' });
await sleep(1500);
try {
  const r = await fetch(BASE + '/');
  check('http200-root', r.status === 200, { status: r.status });
} catch (e) { check('http200-root', false, { error: String(e) }); process.exit(1); }

chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=9224', '--user-data-dir=/tmp/chrome-briefauto',
  '--no-first-run', '--disable-gpu', '--window-size=1440,900', 'about:blank'], { stdio: 'ignore' });
let targets = null;
for (let i = 0; i < 30; i++) {
  await sleep(1000);
  try { targets = await getJson('http://localhost:9224/json/list'); break; } catch (e) {}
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

await send('Page.enable');
await send('Runtime.enable');
await send('Page.navigate', { url: BASE + '/' });
await sleep(3500);

// Buka drawer Brief (rail kiri).
check('buka-drawer-brief', (await click('[data-toolpanel="brief"]')) === 'ok');
await sleep(800);

const readBrief = `JSON.stringify({niche: document.getElementById('briefNiche').value, subject: document.getElementById('briefSubject').value, mood: document.getElementById('briefMood').value, motion: document.getElementById('briefMotion').value, palette: (document.querySelector('#paletteGrid .palette.active')||{}).getAttribute ? document.querySelector('#paletteGrid .palette.active').getAttribute('data-palette') : null, c1: document.getElementById('customColor1').value, c2: document.getElementById('customColor2').value, c3: document.getElementById('customColor3').value, loop: (document.querySelector('#loopSeg button.active')||{}).getAttribute ? document.querySelector('#loopSeg button.active').getAttribute('data-loop') : null})`;
const setField = (id, v) => `document.getElementById(${JSON.stringify(id)}).value=${JSON.stringify(v)}; document.getElementById(${JSON.stringify(id)}).dispatchEvent(new Event('change',{bubbles:true})); 'ok'`;

// 1) Auto-isi awal: Emerald Aurora Flow + abstract -> dreamy / flowing waves / aurora
let s = JSON.parse(await evalJs(readBrief));
check('init-mood-dreamy', s.mood === 'dreamy', s);
check('init-motion-waves', s.motion === 'flowing waves', s);
check('init-palette-aurora', s.palette === 'aurora', s);

// 2) Contoh user: Seasonal + Soft Pastel Waves
await evalJs(setField('briefNiche', 'seasonal'));
await evalJs(setField('briefSubject', 'Soft Pastel Waves'));
await sleep(300);
s = JSON.parse(await evalJs(readBrief));
check('seasonal-mood-calm', s.mood === 'calm', s);
check('seasonal-motion-waves', s.motion === 'flowing waves', s);
check('seasonal-pastel', s.c1.toLowerCase() === '#fbcfe8' && s.c2.toLowerCase() === '#bfdbfe' && s.c3.toLowerCase() === '#fde68a', s);
check('seasonal-tanpa-preset', s.palette === null, s);
check('seasonal-loop-seamless', s.loop === 'seamless', s);
await shot('brief-auto-seasonal.png');

// 3) 🎲 Acak: subjek berganti + auto-isi jalan
const before = s.subject;
await click('#btnRandomSubject');
await sleep(300);
s = JSON.parse(await evalJs(readBrief));
check('acak-ganti-subjek', s.subject !== before && s.subject.length > 3, { before, after: s.subject });
check('acak-mood-terisi', ['calm', 'energetic', 'luxury', 'dreamy', 'minimal', 'festive'].includes(s.mood), s);

// 4) Build prompt dari Soft Pastel Waves -> hex pastel masuk prompt
await evalJs(setField('briefSubject', 'Soft Pastel Waves'));
await sleep(200);
check('build-brief', (await click('#btnBuildBrief')) === 'ok');
await sleep(500);
const prompt = await evalJs(`document.getElementById('briefPromptOut').value`);
check('prompt-mood-calm', typeof prompt === 'string' && prompt.includes('Mood: calm'));
check('prompt-motion-waves', typeof prompt === 'string' && prompt.includes('Motion: flowing waves'));
check('prompt-pastel-hex', typeof prompt === 'string' && prompt.includes('#FBCFE8, #BFDBFE, #FDE68A'));

// 5) Countdown -> loop non-loop + festive
await evalJs(setField('briefNiche', 'countdown'));
await evalJs(setField('briefSubject', 'New Year Countdown'));
await sleep(300);
s = JSON.parse(await evalJs(readBrief));
check('countdown-loop-nonloop', s.loop === 'non-loop', s);
check('countdown-mood-festive', s.mood === 'festive', s);
check('countdown-palette-gold', s.palette === 'gold', s);

// 6) PROMPT AI Template: preset New Year 2027 buatan Stock Flow
check('buka-modal-promptai', (await click('#btnPromptAI')) === 'ok');
await sleep(600);
await evalJs(setField('paThemeCat', 'Holidays & Celebrations'));
await sleep(300);
const holidayOpts = await evalJs(`Array.from(document.getElementById('paThemePick').options).map(o=>o.value).filter(Boolean)`);
check('preset-holidays-10', Array.isArray(holidayOpts) && holidayOpts.length === 10, { n: Array.isArray(holidayOpts) ? holidayOpts.length : holidayOpts });
check('preset-holidays-isi-v2', Array.isArray(holidayOpts) && holidayOpts.includes('Papercraft Winter Village') && holidayOpts.includes('Constellation World Map'));
check('preset-holidays-note-sf', (await evalJs(`document.getElementById('paThemeNote').textContent`)).includes('buatan Stock Flow'));
await evalJs(setField('paThemePick', 'Papercraft Winter Village'));
await sleep(300);
check('preset-tema-terisi', (await evalJs(`document.getElementById('paTheme').value`)) === 'Papercraft Winter Village');
check('preset-prompt-isi-tema', (await evalJs(`document.getElementById('paOutTemplate').value`)).includes('Papercraft Winter Village'));
// Business & Finance tetap 19 preset terverifikasi, tanpa preset SF
await evalJs(setField('paThemeCat', 'Business & Finance'));
await sleep(300);
const bizOpts = await evalJs(`Array.from(document.getElementById('paThemePick').options).map(o=>o.value).filter(Boolean)`);
check('preset-business-19', Array.isArray(bizOpts) && bizOpts.length === 19, { n: Array.isArray(bizOpts) ? bizOpts.length : bizOpts });
check('preset-business-tanpa-sf', Array.isArray(bizOpts) && !bizOpts.includes('Papercraft Winter Village'));

check('console-error-0', consoleErrors.length === 0, { errors: consoleErrors.slice(0, 3) });

const passed = results.checks.filter((c) => c.pass).length;
console.log('\n' + passed + '/' + results.checks.length + ' PASS' + (results.ok ? '' : ' — ADA FAIL'));
process.exit(results.ok ? 0 : 1);
