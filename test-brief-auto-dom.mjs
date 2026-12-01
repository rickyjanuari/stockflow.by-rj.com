// Harness DOM (jsdom) untuk Brief Auto-Isi Stock Flow — uji wiring end-to-end
// tanpa browser sungguhan: niche/subjek/🎲 Acak mengisi mood, gerak, palet & loop.
// Pakai: node test-brief-auto-dom.mjs   (butuh /tmp/jsdom-test/node_modules/jsdom)
import { JSDOM } from '/tmp/jsdom-test/node_modules/jsdom/lib/api.js';
import { readFileSync } from 'node:fs';

const ROOT = '/home/hatch/workspace/stockflow-stagefirst/src/';
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS ' + name); }
  else { fail++; console.log('FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}

async function buildDom(savedBriefJson) {
  let html = readFileSync(ROOT + 'index.html', 'utf8');
  for (const f of ['assets/js/config.js', 'assets/js/examples.js', 'assets/js/prompt-ai.js', 'assets/js/app.js']) {
    const code = readFileSync(ROOT + f, 'utf8');
    html = html.replace('<script src="' + f + '"></script>', () => '<script>\n' + code + '\n</script>');
  }
  html = html.replace('<script src="https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js"></script>\n', '');
  html = html.replace('<script src="https://cdn.jsdelivr.net/npm/mp4-muxer@5.2.0/build/mp4-muxer.min.js"></script>\n', '');
  const pageErrors = [];
  const dom = new JSDOM(html, {
    url: 'http://localhost:8080/',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    beforeParse(window) {
      window.localStorage.setItem('rjmotion_license', JSON.stringify({ type: 'lifetime', code: 'RJ-LIFE-TEST' }));
      if (savedBriefJson) window.localStorage.setItem('rjmotion_brief_v2', savedBriefJson);
      const proxy = new Proxy(function () {}, {
        get(t, p) {
          if (p === 'data') return { length: 0 };
          if (p === Symbol.toPrimitive) return () => 0;
          return (...a) => proxy;
        },
        set() { return true; },
        apply() { return proxy; },
      });
      window.HTMLCanvasElement.prototype.getContext = () => proxy;
      window.document.execCommand = () => true;
      window.alert = () => {};
      window.addEventListener('error', (e) => { pageErrors.push(String(e.message)); });
    }
  });
  // Tunggu init aplikasi (DOMContentLoaded/load) sebelum mengecek DOM.
  await new Promise((r) => { dom.window.addEventListener('load', r, { once: true }); setTimeout(r, 800); });
  return { dom, pageErrors };
}
function setSel(doc, id, v) {
  const el = doc.getElementById(id);
  el.value = v;
  el.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
}
function setText(doc, id, v) {
  const el = doc.getElementById(id);
  el.value = v;
  el.dispatchEvent(new doc.defaultView.Event('change', { bubbles: true }));
}
function activePalette(doc) {
  const b = doc.querySelector('#paletteGrid .palette.active');
  return b ? b.getAttribute('data-palette') : null;
}
function activeLoop(doc) {
  const b = doc.querySelector('#loopSeg button.active');
  return b ? b.getAttribute('data-loop') : null;
}

// ---------- DOM 1: tanpa brief tersimpan ----------
const { dom, pageErrors } = await buildDom(null);
const doc = dom.window.document;

// 1) Auto-isi awal: default Emerald Aurora Flow + abstract -> dreamy, flowing waves, aurora
check('init-mood-dreamy', doc.getElementById('briefMood').value === 'dreamy');
check('init-motion-waves', doc.getElementById('briefMotion').value === 'flowing waves');
check('init-palette-aurora', activePalette(doc) === 'aurora');

// 2) Contoh user: Seasonal + Soft Pastel Waves -> calm, flowing waves, pastel kustom
setSel(doc, 'briefNiche', 'seasonal');
setText(doc, 'briefSubject', 'Soft Pastel Waves');
check('seasonal-mood-calm', doc.getElementById('briefMood').value === 'calm');
check('seasonal-motion-waves', doc.getElementById('briefMotion').value === 'flowing waves');
check('seasonal-pastel-c1', doc.getElementById('customColor1').value.toLowerCase() === '#fbcfe8');
check('seasonal-pastel-c2', doc.getElementById('customColor2').value.toLowerCase() === '#bfdbfe');
check('seasonal-pastel-c3', doc.getElementById('customColor3').value.toLowerCase() === '#fde68a');
check('seasonal-tanpa-preset-aktif', activePalette(doc) === null);
check('seasonal-loop-seamless', activeLoop(doc) === 'seamless');

// 3) AI/Tech + Neon Grid Pulse -> energetic, pulsing glow, aurora
setSel(doc, 'briefNiche', 'aitech');
setText(doc, 'briefSubject', 'Neon Grid Pulse');
check('aitech-mood-energetic', doc.getElementById('briefMood').value === 'energetic');
check('aitech-motion-pulse', doc.getElementById('briefMotion').value === 'pulsing glow');
check('aitech-palette-aurora', activePalette(doc) === 'aurora');

// 4) Countdown + New Year Countdown -> non-loop, festive, floating particles, gold
setSel(doc, 'briefNiche', 'countdown');
setText(doc, 'briefSubject', 'New Year Countdown');
check('countdown-loop-nonloop', activeLoop(doc) === 'non-loop');
check('countdown-mood-festive', doc.getElementById('briefMood').value === 'festive');
check('countdown-motion-particles', doc.getElementById('briefMotion').value === 'floating particles');
check('countdown-palette-gold', activePalette(doc) === 'gold');

// 5) 🎲 Acak: subjek berganti + auto-isi jalan
setText(doc, 'briefSubject', 'XXXZZZ');
const before = doc.getElementById('briefSubject').value;
doc.getElementById('btnRandomSubject').click();
const after = doc.getElementById('briefSubject').value;
check('acak-ganti-subjek', after !== before && after.length > 3, after);
check('acak-mood-terisi', ['calm', 'energetic', 'luxury', 'dreamy', 'minimal', 'festive'].includes(doc.getElementById('briefMood').value));
check('acak-motion-terisi', doc.getElementById('briefMotion').value.length > 0);

// 6) Ubah manual tetap dipakai buildBrief (tidak ditimpa sampai trigger berikut)
setSel(doc, 'briefNiche', 'seasonal');
setText(doc, 'briefSubject', 'Soft Pastel Waves');
doc.getElementById('briefMood').value = 'luxury'; // ubah manual, tanpa event
doc.getElementById('btnBuildBrief').click();
const prompt = doc.getElementById('briefPromptOut').value;
check('manual-mood-dipakai-prompt', prompt.includes('Mood: luxurious'), prompt.split('\n')[1]);
check('prompt-subjek', prompt.includes('Subject: Soft Pastel Waves'));
check('prompt-pastel-hex', prompt.includes('#FBCFE8, #BFDBFE, #FDE68A'));
check('prompt-motion', prompt.includes('Motion: flowing waves'));

// 7) Trigger berikut mengisi ulang: ganti subjek -> mood kembali ke turunan
setSel(doc, 'briefNiche', 'abstract');
setText(doc, 'briefSubject', 'Ocean Light Rays');
check('refill-motion-rising', doc.getElementById('briefMotion').value === 'rising light');
check('refill-mood-dreamy', doc.getElementById('briefMood').value === 'dreamy');

// 7b) Subjek New Year 2027 v2 (niche seasonal) -> turunan aturan baru
const V2_CASES = [
  ['Aurora Fireworks Over Frozen Lake', 'dreamy', 'slow drift', 'aurora', null],
  ['2027 Dissolves Into Fireworks', 'festive', 'floating particles', 'gold', null],
  ['Papercraft Winter Village', 'calm', 'slow drift', null, ['#f8f3e8', '#7a2323', '#2d5016']],
  ['Champagne Bubbles Macro', 'luxury', 'rising light', 'gold', null],
  ['Snowfall Through Pine Forest at Dawn', 'calm', 'slow drift', null, ['#e8b4b8', '#bfdbfe', '#f8f3e8']],
  ['Neon Countdown Tunnel', 'energetic', 'pulsing glow', 'aurora', null],
  ['Sky Lanterns Over Rice Terraces', 'festive', 'floating particles', 'gold', null],
  ['Clock Tower Under Giant Moon', 'dreamy', 'slow drift', 'mono', null],
  ['Gift Boxes Flat Lay', 'festive', 'slow drift', null, ['#0f1b2d', '#f8f3e8', '#ff7f6b']],
  ['Constellation World Map', 'dreamy', 'slow drift', 'aurora', null],
];
for (const [subj, mood, motion, pal, custom] of V2_CASES) {
  setSel(doc, 'briefNiche', 'seasonal');
  setText(doc, 'briefSubject', subj);
  const tag = 'v2-' + subj.split(' ')[0].toLowerCase();
  check(tag + '-mood-' + mood, doc.getElementById('briefMood').value === mood, doc.getElementById('briefMood').value);
  check(tag + '-motion', doc.getElementById('briefMotion').value === motion, doc.getElementById('briefMotion').value);
  if (custom) {
    check(tag + '-custom', doc.getElementById('customColor1').value.toLowerCase() === custom[0] && doc.getElementById('customColor2').value.toLowerCase() === custom[1] && doc.getElementById('customColor3').value.toLowerCase() === custom[2]);
    check(tag + '-tanpa-preset', activePalette(doc) === null);
  } else {
    check(tag + '-palette-' + pal, activePalette(doc) === pal, String(activePalette(doc)));
  }
}

// 7c) Regresi substring: "zen" di "Frozen", "soft" di "software" tidak boleh cocok
setSel(doc, 'briefNiche', 'seasonal');
setText(doc, 'briefSubject', 'Frozen Lake Lights');
check('regressi-frozen-bukan-calm', doc.getElementById('briefMood').value === 'festive', doc.getElementById('briefMood').value);
check('regressi-frozen-motion-rising', doc.getElementById('briefMotion').value === 'rising light', doc.getElementById('briefMotion').value);
setSel(doc, 'briefNiche', 'aitech');
setText(doc, 'briefSubject', 'Software Dashboard');
check('regressi-software-bukan-pastel', activePalette(doc) === 'aurora', String(activePalette(doc)));
check('regressi-software-mood-energetic', doc.getElementById('briefMood').value === 'energetic', doc.getElementById('briefMood').value);

// 8) Simpan + muat ulang: palet kustom pastel pulih, brief tersimpan menang atas auto-isi
setSel(doc, 'briefNiche', 'seasonal');
setText(doc, 'briefSubject', 'Soft Pastel Waves');
doc.getElementById('btnTopSaveBrief').click();
const savedJson = dom.window.localStorage.getItem('rjmotion_brief_v2');
check('simpan-ada-custompalette', savedJson && savedJson.includes('#FBCFE8'), savedJson ? savedJson.slice(0, 120) : 'null');
const { dom: dom2, pageErrors: err2 } = await buildDom(savedJson);
const doc2 = dom2.window.document;
check('muat-mood-calm', doc2.getElementById('briefMood').value === 'calm');
check('muat-motion-waves', doc2.getElementById('briefMotion').value === 'flowing waves');
check('muat-pastel-c1', doc2.getElementById('customColor1').value.toLowerCase() === '#fbcfe8');
check('muat-tanpa-preset-aktif', activePalette(doc2) === null);
check('muat-subjek', doc2.getElementById('briefSubject').value === 'Soft Pastel Waves');

check('page-error-0', pageErrors.length === 0, pageErrors.join(' | '));
check('page-error-0-dom2', err2.length === 0, err2.join(' | '));

console.log('\n' + pass + ' PASS, ' + fail + ' FAIL');
process.exit(fail ? 1 : 0);
