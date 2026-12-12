// SVG2Canvas desktop / web app. Runs inside Electron (window.native is provided by preload.js) or any modern browser.
import { drawSVG, svgInfo } from '../lib/svgcanvas.js';
import { svgToCanvasCode } from '../lib/codegen.js';
import { SAMPLES } from './samples.js';

const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const native = window.native || null; // Electron bridge (open/save dialogs, write files)

// ---------------------------------------------------------------- i18n
const T = {
  en: {
    tagline: 'SVG → Canvas, pixel-faithful', open: 'Open SVG', paste: 'Paste code', dropHint: 'Drop .svg files anywhere\nor paste SVG markup (Ctrl/⌘ + V)',
    mCanvas: 'Canvas', mSvg: 'Browser SVG', mSplit: 'Side by side', mDiff: 'Difference', bgToggle: 'Background',
    emptyTitle: 'Render SVG without the DOM', emptyText: 'Open or drop SVG files to preview them drawn with plain Canvas 2D, export crisp PNG / JPG / WebP at any size, export animation frames, or generate dependency-free Canvas code.',
    sample: 'Try samples', cCanvas: 'Canvas 2D (svgcanvas.js)', cSvg: 'Browser SVG (reference)', cDiff: 'Pixel difference',
    export: 'Export', format: 'Format', size: 'Size', keepRatio: 'Keep aspect ratio', background: 'Background', transparent: 'Transparent',
    exportOne: 'Export image', exportAll: 'Export all files', animation: 'Animation', fps: 'Frames / s', exportFrames: 'Export frame sequence', exportSheet: 'Export sprite sheet',
    code: 'Canvas code', fnName: 'Function', genCode: 'Generate Canvas 2D code', codeNote: 'A standalone JS function that draws this SVG with plain Canvas 2D calls — for mini-games, game engines, workers and other places without SVG.',
    copy: 'Copy', saveJs: 'Save .js', close: 'Close', copied: 'Copied to clipboard', saved: 'Saved', match: 'match', animated: 'animated',
    pasteTitle: 'Paste SVG markup', add: 'Add', badSvg: 'That does not look like SVG markup', exporting: 'Exporting…', done: 'Done', files: 'files', frames: 'frames',
  },
  zh: {
    tagline: 'SVG → Canvas，像素级还原', open: '打开 SVG', paste: '粘贴代码', dropHint: '把 .svg 文件拖进来\n或者直接粘贴 SVG 代码（Ctrl/⌘ + V）',
    mCanvas: 'Canvas', mSvg: '浏览器 SVG', mSplit: '左右对比', mDiff: '差异', bgToggle: '背景',
    emptyTitle: '不用 DOM 也能画 SVG', emptyText: '打开或拖入 SVG 文件，用纯 Canvas 2D 画出来预览；任意尺寸导出清晰的 PNG / JPG / WebP，导出动画帧，或生成不依赖任何库的 Canvas 代码。',
    sample: '看看示例', cCanvas: 'Canvas 2D（svgcanvas.js）', cSvg: '浏览器 SVG（参照）', cDiff: '像素差异',
    export: '导出', format: '格式', size: '尺寸', keepRatio: '保持比例', background: '背景', transparent: '透明',
    exportOne: '导出图片', exportAll: '导出全部文件', animation: '动画', fps: '每秒帧数', exportFrames: '导出序列帧', exportSheet: '导出精灵图',
    code: 'Canvas 代码', fnName: '函数名', genCode: '生成 Canvas 2D 代码', codeNote: '生成一个独立的 JS 函数，用纯 Canvas 2D 调用画出这张 SVG——适合小游戏、游戏引擎、Worker 等不能用 SVG 的地方。',
    copy: '复制', saveJs: '保存 .js', close: '关闭', copied: '已复制', saved: '已保存', match: '一致', animated: '动画',
    pasteTitle: '粘贴 SVG 代码', add: '添加', badSvg: '这看起来不是 SVG 代码', exporting: '正在导出…', done: '完成', files: '个文件', frames: '帧',
  },
};
let lang = localStorage.getItem('s2c-lang') || (/^zh/i.test(navigator.language) ? 'zh' : 'en');
const t = (k) => T[lang][k] ?? T.en[k] ?? k;
function applyLang() {
  document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
  $$('[data-i]').forEach((e) => { e.textContent = t(e.dataset.i); });
  $('#dropHint').innerText = t('dropHint');
  $('#lang').textContent = lang === 'zh' ? 'English' : '中文';
  render();
}
$('#lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; localStorage.setItem('s2c-lang', lang); applyLang(); };
$('#theme').onclick = () => { document.documentElement.classList.toggle('dark'); localStorage.setItem('s2c-dark', document.documentElement.classList.contains('dark') ? '1' : ''); };
if (localStorage.getItem('s2c-dark') || (localStorage.getItem('s2c-dark') == null && matchMedia('(prefers-color-scheme: dark)').matches)) document.documentElement.classList.add('dark');

// ---------------------------------------------------------------- state
const files = []; // { name, src, info }
let cur = -1, mode = 'canvas', time = 0, playing = false, raf = 0;
const opt = { format: 'png', scale: 2, w: 0, h: 0, lock: true, transparent: true, bg: '#ffffff' };
const status = (s) => { $('#status').textContent = s || ''; };

function addFile(name, src) {
  if (!/<svg[\s>]/i.test(src)) { status(t('badSvg') + ' — ' + name); return false; }
  let info; try { info = svgInfo(src); } catch (e) { status(name + ': ' + e.message); return false; }
  files.push({ name: name.replace(/\.svg$/i, '') || 'image', src, info });
  return true;
}
function select(i) { cur = i; time = 0; playing = false; const f = files[i]; if (f) { opt.w = Math.round(f.info.width * opt.scale); opt.h = Math.round(f.info.height * opt.scale); } syncInputs(); renderList(); render(); }

// ---------------------------------------------------------------- file list
function renderList() {
  const box = $('#list'); box.innerHTML = '';
  files.forEach((f, i) => {
    const el = document.createElement('div'); el.className = 'item' + (i === cur ? ' on' : '');
    el.innerHTML = `<canvas width="80" height="80"></canvas><div class="t"><b></b><small></small></div><button class="x" title="Remove">✕</button>`;
    el.querySelector('b').textContent = f.name;
    el.querySelector('small').textContent = `${round(f.info.width)} × ${round(f.info.height)}${f.info.animated ? ' · ' + t('animated') : ''}`;
    try { drawSVG(el.querySelector('canvas').getContext('2d'), f.src, 4, 4, 72, 72, { t: f.info.animated ? 0.5 : null }); } catch { /* thumbnail failed */ }
    el.onclick = (e) => { if (e.target.closest('.x')) { files.splice(i, 1); select(Math.min(cur, files.length - 1)); return; } select(i); };
    box.appendChild(el);
  });
}
const round = (n) => Math.round(n * 100) / 100;

// ---------------------------------------------------------------- preview
let nativeURL = '';
function render() {
  const f = files[cur];
  $('#empty').hidden = !!f; $('#panes').hidden = !f; $('#timeline').hidden = !(f && f.info.animated); $('#animBox').hidden = !(f && f.info.animated);
  if (!f) { $('#match').textContent = ''; return; }
  $('#panes').dataset.m = mode;
  const dpr = window.devicePixelRatio || 1, W = f.info.width, H = f.info.height;
  const fit = Math.min(1, 620 / Math.max(W, H)) * (Math.max(W, H) < 200 ? 200 / Math.max(W, H) : 1);
  const cw = Math.max(1, Math.round(W * fit)), ch = Math.max(1, Math.round(H * fit));
  const cv = $('#cv'); cv.width = cw * dpr; cv.height = ch * dpr; cv.style.width = cw + 'px'; cv.style.height = ch + 'px';
  const ctx = cv.getContext('2d'); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, cw, ch);
  const t0 = performance.now();
  try { drawSVG(ctx, f.src, 0, 0, cw, ch, { t: f.info.animated ? time : null }); } catch (e) { status(e.message); }
  const ms = performance.now() - t0;
  const img = $('#native'); img.style.width = cw + 'px'; img.style.height = ch + 'px';
  if (img.dataset.src !== f.name + f.src.length) { if (nativeURL) URL.revokeObjectURL(nativeURL); nativeURL = URL.createObjectURL(new Blob([f.src], { type: 'image/svg+xml' })); img.src = nativeURL; img.dataset.src = f.name + f.src.length; img.onload = () => compare(cw, ch); }
  else if (mode === 'diff' || mode === 'split') compare(cw, ch);
  status(`${f.name}.svg — ${round(W)} × ${round(H)} — ${ms.toFixed(1)} ms`);
  $('#tlabel').textContent = time.toFixed(2) + 's';
}
function compare(cw, ch) { // pixel difference between our canvas and the browser's own SVG rendering
  const f = files[cur]; if (!f || f.info.animated) { $('#match').textContent = ''; return; }
  const dpr = window.devicePixelRatio || 1, w = cw * dpr, h = ch * dpr;
  const a = $('#cv').getContext('2d').getImageData(0, 0, w, h).data;
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const g = c2.getContext('2d', { willReadFrequently: true });
  try { g.drawImage($('#native'), 0, 0, w, h); } catch { return; }
  const b = g.getImageData(0, 0, w, h).data;
  const dv = $('#diff'); dv.width = w; dv.height = h; dv.style.width = cw + 'px'; dv.style.height = ch + 'px';
  const dg = dv.getContext('2d'), out = dg.createImageData(w, h); let bad = 0, seen = 0;
  for (let i = 0; i < a.length; i += 4) {
    const d = Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2]), Math.abs(a[i + 3] - b[i + 3]));
    if (a[i + 3] || b[i + 3]) seen++;
    if (d > 48) { bad++; out.data[i] = 255; out.data[i + 1] = 40; out.data[i + 2] = 80; out.data[i + 3] = 230; } else { out.data[i] = out.data[i + 1] = out.data[i + 2] = 128; out.data[i + 3] = Math.max(a[i + 3], b[i + 3]) * 0.25; }
  }
  dg.putImageData(out, 0, 0);
  const pct = seen ? 100 - (bad / seen) * 100 : 100, m = $('#match');
  m.textContent = `${pct.toFixed(1)}% ${t('match')}`; m.className = 'match ' + (pct > 98 ? 'good' : pct > 90 ? 'mid' : '');
}
$$('#modes [data-m]').forEach((b) => { b.onclick = () => { mode = b.dataset.m; $$('#modes [data-m]').forEach((x) => x.classList.toggle('on', x === b)); render(); }; });
$('#bgToggle').onclick = () => { $('#view').classList.toggle('checker'); $('#view').classList.toggle('plain'); };

// timeline
$('#time').oninput = () => { const f = files[cur]; if (!f) return; time = ($('#time').value / 1000) * (f.info.duration || 1); playing = false; $('#play').textContent = '▶'; render(); };
$('#play').onclick = () => {
  playing = !playing; $('#play').textContent = playing ? '❚❚' : '▶';
  let last = performance.now();
  const tick = (now) => { if (!playing) return; const f = files[cur]; if (!f) return; time = (time + (now - last) / 1000) % (f.info.duration || 1); last = now; $('#time').value = (time / (f.info.duration || 1)) * 1000; render(); raf = requestAnimationFrame(tick); };
  cancelAnimationFrame(raf); if (playing) raf = requestAnimationFrame(tick);
};

// ---------------------------------------------------------------- export options
function syncInputs() { $('#w').value = opt.w || ''; $('#h').value = opt.h || ''; $$('#scale button').forEach((b) => b.classList.toggle('on', +b.dataset.v === opt.scale)); }
$$('#format button').forEach((b) => { b.onclick = () => { opt.format = b.dataset.v; $$('#format button').forEach((x) => x.classList.toggle('on', x === b)); if (opt.format === 'jpeg') { opt.transparent = false; $('#transparent').checked = false; } }; });
$$('#scale button').forEach((b) => { b.onclick = () => { opt.scale = +b.dataset.v; const f = files[cur]; if (f) { opt.w = Math.round(f.info.width * opt.scale); opt.h = Math.round(f.info.height * opt.scale); } syncInputs(); }; });
$('#w').oninput = () => { const f = files[cur]; opt.w = +$('#w').value; if (opt.lock && f) { opt.h = Math.round(opt.w * f.info.height / f.info.width); $('#h').value = opt.h; } opt.scale = 0; syncInputs(); };
$('#h').oninput = () => { const f = files[cur]; opt.h = +$('#h').value; if (opt.lock && f) { opt.w = Math.round(opt.h * f.info.width / f.info.height); $('#w').value = opt.w; } opt.scale = 0; syncInputs(); };
$('#lock').onchange = () => { opt.lock = $('#lock').checked; };
$('#transparent').onchange = () => { opt.transparent = $('#transparent').checked; };
$('#bg').oninput = () => { opt.bg = $('#bg').value; opt.transparent = false; $('#transparent').checked = false; };

function sizeFor(f) { if (opt.scale) return [Math.round(f.info.width * opt.scale), Math.round(f.info.height * opt.scale)]; return [opt.w || Math.round(f.info.width), opt.h || Math.round(f.info.height)]; }
function rasterize(f, w, h, tm = null) {
  const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); const g = c.getContext('2d');
  if (!opt.transparent || opt.format === 'jpeg') { g.fillStyle = opt.transparent ? '#ffffff' : opt.bg; g.fillRect(0, 0, w, h); }
  drawSVG(g, f.src, 0, 0, w, h, { t: tm ?? (f.info.animated ? time : null) });
  return c;
}
const ext = () => (opt.format === 'jpeg' ? 'jpg' : opt.format);
const mime = () => 'image/' + opt.format;
const toBlob = (c) => new Promise((res) => c.toBlob(res, mime(), 0.92));

// save helpers: Electron → native dialogs; browser → downloads
async function saveOne(blob, name) {
  if (native) { const r = await native.saveFile(name, new Uint8Array(await blob.arrayBuffer())); if (r) status(t('saved') + ': ' + r); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
async function saveMany(list) { // [{ name, blob }]
  if (native) { const dir = await native.pickFolder(); if (!dir) return; for (const it of list) await native.writeFile(dir, it.name, new Uint8Array(await it.blob.arrayBuffer())); status(`${t('done')} — ${list.length} ${t('files')} → ${dir}`); return; }
  for (const it of list) { await saveOne(it.blob, it.name); await new Promise((r) => setTimeout(r, 150)); }
  status(`${t('done')} — ${list.length} ${t('files')}`);
}

$('#export').onclick = async () => { const f = files[cur]; if (!f) return; const [w, h] = sizeFor(f); await saveOne(await toBlob(rasterize(f, w, h)), `${f.name}${opt.scale > 1 ? '@' + opt.scale + 'x' : ''}.${ext()}`); };
$('#exportAll').onclick = async () => {
  if (!files.length) return; status(t('exporting'));
  const list = []; for (const f of files) { const [w, h] = sizeFor(f); list.push({ name: `${f.name}${opt.scale > 1 ? '@' + opt.scale + 'x' : ''}.${ext()}`, blob: await toBlob(rasterize(f, w, h)) }); }
  await saveMany(list);
};
function frameTimes(f) { const fps = Math.max(1, Math.min(60, +$('#fps').value || 12)), dur = f.info.duration || 1, n = Math.max(1, Math.round(dur * fps)); return Array.from({ length: n }, (_, i) => i / fps); }
$('#frames').onclick = async () => {
  const f = files[cur]; if (!f) return; status(t('exporting'));
  const [w, h] = sizeFor(f), times = frameTimes(f), list = [];
  for (let i = 0; i < times.length; i++) list.push({ name: `${f.name}_${String(i).padStart(4, '0')}.${ext()}`, blob: await toBlob(rasterize(f, w, h, times[i])) });
  await saveMany(list);
};
$('#sheet').onclick = async () => {
  const f = files[cur]; if (!f) return;
  const [w, h] = sizeFor(f), times = frameTimes(f), cols = Math.ceil(Math.sqrt(times.length)), rows = Math.ceil(times.length / cols);
  const c = document.createElement('canvas'); c.width = w * cols; c.height = h * rows; const g = c.getContext('2d');
  times.forEach((tm, i) => g.drawImage(rasterize(f, w, h, tm), (i % cols) * w, Math.floor(i / cols) * h));
  await saveOne(await toBlob(c), `${f.name}_sheet_${cols}x${rows}_${times.length}${t('frames') === 'frames' ? 'f' : 'f'}.${ext()}`);
  status(`${times.length} ${t('frames')} · ${cols} × ${rows} · ${w} × ${h}`);
};

// ---------------------------------------------------------------- code generator + modal
function modal(title, text, buttons) {
  $('#mtitle').textContent = title; $('#mtext').value = text; $('#mtext').readOnly = !buttons.some((b) => b.edit);
  const foot = $('#mfoot'); foot.innerHTML = '';
  for (const b of buttons) { const el = document.createElement('button'); el.textContent = b.label; if (b.primary) el.className = 'primary'; el.onclick = () => b.run($('#mtext').value); foot.appendChild(el); }
  $('#modal').hidden = false; setTimeout(() => $('#mtext').focus(), 30);
}
const closeModal = () => { $('#modal').hidden = true; };
$('#mclose').onclick = closeModal; $('#modal').onclick = (e) => { if (e.target.id === 'modal') closeModal(); };
$('#code').onclick = () => {
  const f = files[cur]; if (!f) return;
  const name = ($('#fn').value || 'drawIcon').replace(/[^\w$]/g, '_').replace(/^(\d)/, '_$1');
  const code = svgToCanvasCode(f.src, { name, t: f.info.animated ? time : null, es: true });
  modal(`${name}() — ${(code.length / 1024).toFixed(1)} KB`, code, [
    { label: t('copy'), run: async (v) => { await navigator.clipboard.writeText(v); status(t('copied')); } },
    { label: t('saveJs'), primary: true, run: (v) => saveOne(new Blob([v], { type: 'text/javascript' }), name + '.js') },
  ]);
};
$('#paste').onclick = () => modal(t('pasteTitle'), '', [{ label: t('add'), primary: true, edit: true, run: (v) => { if (addFile('pasted-' + (files.length + 1), v)) { closeModal(); select(files.length - 1); } else status(t('badSvg')); } }]);

// ---------------------------------------------------------------- open / drop / paste
async function readFiles(list) {
  let first = -1;
  for (const fl of list) { if (!/\.svg$/i.test(fl.name) && fl.type !== 'image/svg+xml') continue; if (addFile(fl.name, await fl.text()) && first < 0) first = files.length - 1; }
  if (first >= 0) select(first); else renderList();
}
const openDialog = async () => {
  if (native) { const got = await native.openFiles(); let first = -1; for (const g of got || []) if (addFile(g.name, g.text) && first < 0) first = files.length - 1; if (first >= 0) select(first); return; }
  $('#pick').click();
};
$('#open').onclick = openDialog; $('#open2').onclick = openDialog;
$('#pick').onchange = () => { readFiles([...$('#pick').files]); $('#pick').value = ''; };
$('#sample').onclick = () => { const n = files.length; for (const [k, v] of Object.entries(SAMPLES)) addFile(k, v); select(n); };
window.addEventListener('dragover', (e) => { e.preventDefault(); document.body.classList.add('dragging'); });
window.addEventListener('dragleave', (e) => { if (!e.relatedTarget) document.body.classList.remove('dragging'); });
window.addEventListener('drop', (e) => { e.preventDefault(); document.body.classList.remove('dragging'); readFiles([...e.dataTransfer.files]); });
window.addEventListener('paste', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return;
  const txt = e.clipboardData.getData('text'); if (txt && /<svg[\s>]/i.test(txt)) { addFile('pasted-' + (files.length + 1), txt); select(files.length - 1); return; }
  const fl = [...e.clipboardData.files]; if (fl.length) readFiles(fl);
});
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeModal(); if ((e.metaKey || e.ctrlKey) && e.key === 'o') { e.preventDefault(); openDialog(); } });
if (native?.onOpenFiles) native.onOpenFiles((got) => { let first = -1; for (const g of got) if (addFile(g.name, g.text) && first < 0) first = files.length - 1; if (first >= 0) select(first); });

applyLang();
