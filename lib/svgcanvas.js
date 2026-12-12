/*!
 * svgcanvas.js — render SVG onto any Canvas 2D context, with no DOM.
 * https://github.com/pitilessrome-spec/svg2canvas · MIT License
 *
 * Works anywhere a CanvasRenderingContext2D-like object exists: browsers, Web Workers
 * (OffscreenCanvas), WeChat / Douyin / Alipay mini-games, Node (node-canvas / @napi-rs/canvas),
 * Electron, game engines that expose a 2D canvas.
 *
 * Supported: svg (nested), g, path (all commands incl. arcs), rect (rounded), circle, ellipse, line,
 * polyline, polygon, text / tspan, use / symbol, image (data: URLs via opts.images or a loader),
 * fill / stroke / opacity / fill-opacity / stroke-opacity / fill-rule / stroke-dasharray / linecap /
 * linejoin / miterlimit, transform (matrix, translate, scale, rotate, skewX, skewY),
 * linearGradient / radialGradient (objectBoundingBox + userSpaceOnUse, href inheritance, gradientTransform),
 * clipPath, <style> rules (.class, #id, tag selectors), style="" attributes, currentColor,
 * preserveAspectRatio, SMIL <animate> / <animateTransform> / <set> (draw any time t),
 * filters: feGaussianBlur (when ctx.filter exists); generator filters (noise) are skipped.
 */

// ---------------------------------------------------------------- parsing
const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<!DOCTYPE[^>]*>|<\/([a-zA-Z][\w:.-]*)\s*>|<([a-zA-Z][\w:.-]*)((?:\s+[\w:.-]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*)\s*(\/?)>|([^<]+)/g;
const ATTR = /([\w:.-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unent = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? m));

/** Parse SVG markup into a light tree: { svg, ids, css } */
export function parse(src) {
  const root = { tag: '#root', attrs: {}, kids: [] }, stack = [root], ids = {};
  let css = '';
  let m; TOKEN.lastIndex = 0;
  while ((m = TOKEN.exec(src))) {
    const top = stack[stack.length - 1];
    if (m[1] != null) { if (top.tag === 'style') css += m[1]; else if (top.tag === 'text' || top.tag === 'tspan') top.kids.push({ tag: '#text', text: m[1] }); continue; }
    if (m[2]) { for (let i = stack.length - 1; i > 0; i--) if (stack[i].tag === m[2]) { stack.length = i; break; } continue; }
    if (m[3]) {
      const attrs = {}; let a; ATTR.lastIndex = 0;
      while ((a = ATTR.exec(m[4] || ''))) attrs[a[1]] = unent(a[2] ?? a[3] ?? a[4] ?? '');
      const el = { tag: m[3].replace(/^svg:/, ''), attrs, kids: [] };
      top.kids.push(el);
      if (attrs.id) ids[attrs.id] = el;
      if (!m[5]) stack.push(el);
      continue;
    }
    if (m[6]) {
      if (top.tag === 'style') css += m[6];
      else if ((top.tag === 'text' || top.tag === 'tspan') && m[6].trim()) top.kids.push({ tag: '#text', text: unent(m[6]) });
    }
  }
  const svg = root.kids.find((k) => k.tag === 'svg') || { tag: 'svg', attrs: {}, kids: root.kids };
  const rules = parseCSS(css);
  // apply stylesheet rules, then inline style="" (inline wins)
  const walk = (el) => {
    if (!el.attrs) return;
    if (rules.length) for (const r of rules) if (matches(el, r.sel)) Object.assign(el.attrs, r.decl); // stylesheet beats presentation attributes, like browsers
    if (el.attrs.style) for (const kv of el.attrs.style.split(';')) { const i = kv.indexOf(':'); if (i > 0) el.attrs[kv.slice(0, i).trim()] = kv.slice(i + 1).trim().replace(/\s*!important$/, ''); }
    el.kids.forEach(walk);
  };
  walk(svg);
  return { svg, ids };
}
function parseCSS(css) {
  const out = [];
  css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/([^{}]+)\{([^}]*)\}/g, (_, sels, body) => {
    const decl = {};
    for (const kv of body.split(';')) { const i = kv.indexOf(':'); if (i > 0) decl[kv.slice(0, i).trim()] = kv.slice(i + 1).trim().replace(/\s*!important$/, ''); }
    for (const s of sels.split(',')) { const sel = s.trim(); if (sel && !/[\s>+~:\[]/.test(sel)) out.push({ sel, decl }); }
    return '';
  });
  return out;
}
function matches(el, sel) { // simple selectors only: tag, .a.b, #id, tag.cls
  const m = /^([a-zA-Z][\w-]*)?((?:[.#][\w-]+)*)$/.exec(sel); if (!m) return false;
  if (m[1] && m[1] !== el.tag) return false;
  const cls = (el.attrs.class || '').split(/\s+/);
  for (const p of m[2].match(/[.#][\w-]+/g) || []) { if (p[0] === '.' && !cls.includes(p.slice(1))) return false; if (p[0] === '#' && el.attrs.id !== p.slice(1)) return false; }
  return true;
}

// ---------------------------------------------------------------- numbers, colors, transforms
const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
const nums = (s) => (String(s || '').match(/-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || []).map(Number);
const len = (v, ref, d = 0) => { if (v == null || v === '') return d; const s = String(v); return s.endsWith('%') ? (parseFloat(s) / 100) * ref : num(s, d); };
function color(v, cur) {
  if (v == null || v === '') return undefined;
  v = String(v).trim();
  if (v === 'none') return null;
  if (v === 'currentColor' || v === 'currentcolor') return cur || '#000';
  if (v === 'transparent') return 'rgba(0,0,0,0)';
  return v;
}
function matrixOf(tf) {
  const out = []; const re = /(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g; let m;
  while ((m = re.exec(tf || ''))) {
    const n = nums(m[2]);
    if (m[1] === 'matrix') out.push(n.slice(0, 6));
    else if (m[1] === 'translate') out.push([1, 0, 0, 1, n[0] || 0, n[1] || 0]);
    else if (m[1] === 'scale') out.push([n[0] ?? 1, 0, 0, n[1] ?? n[0] ?? 1, 0, 0]);
    else if (m[1] === 'rotate') {
      const r = (n[0] || 0) * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
      if (n.length >= 3) out.push([1, 0, 0, 1, n[1], n[2]], [c, s, -s, c, 0, 0], [1, 0, 0, 1, -n[1], -n[2]]); else out.push([c, s, -s, c, 0, 0]);
    } else if (m[1] === 'skewX') out.push([1, 0, Math.tan(n[0] * Math.PI / 180), 1, 0, 0]);
    else if (m[1] === 'skewY') out.push([1, Math.tan(n[0] * Math.PI / 180), 0, 1, 0, 0]);
  }
  return out;
}
const applyTf = (ctx, tf) => { for (const m of matrixOf(tf)) ctx.transform(m[0], m[1], m[2], m[3], m[4], m[5]); };

// ---------------------------------------------------------------- paths
const PCACHE = new Map();
/** Path data → absolute ops [[op, ...args]] + bounding box (used for objectBoundingBox gradients) */
export function pathOps(d) {
  let hit = PCACHE.get(d); if (hit) return hit;
  const ops = []; let x = 0, y = 0, sx = 0, sy = 0, cx = 0, cy = 0, qx = 0, qy = 0, prev = '';
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const box = (px, py) => { if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py; };
  // arcs: flags can be written without separators ("a1 1 0 01 1 1"), so tokenize carefully
  const toks = []; const re = /[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g; let t, lastCmd = '';
  const src = String(d || '');
  while ((t = re.exec(src))) {
    if (/[a-zA-Z]/.test(t[0])) { lastCmd = t[0].toUpperCase(); toks.push(t[0]); continue; }
    toks.push(t[0]);
  }
  let i = 0, cmd = '';
  const n = () => +toks[i++];
  const flag = () => { // arc flags may be glued: "01" → 0 and 1
    const s = toks[i]; if (s && s.length > 1 && /^[01]/.test(s) && !s.includes('.')) { toks[i] = s.slice(1); return +s[0]; } i++; return +s;
  };
  const arc = (rx, ry, rot, large, sweep, ex, ey) => {
    if (!rx || !ry) { ops.push(['L', ex, ey]); box(ex, ey); return; }
    const phi = rot * Math.PI / 180, cp = Math.cos(phi), sp = Math.sin(phi);
    const dx = (x - ex) / 2, dy = (y - ey) / 2, x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
    rx = Math.abs(rx); ry = Math.abs(ry);
    const lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry); if (lam > 1) { rx *= Math.sqrt(lam); ry *= Math.sqrt(lam); }
    const sgn = large === sweep ? -1 : 1, num2 = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p, den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
    const co = sgn * Math.sqrt(Math.max(0, num2 / den)), cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
    const ccx = cp * cxp - sp * cyp + (x + ex) / 2, ccy = sp * cxp + cp * cyp + (y + ey) / 2;
    const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    const t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry); let dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
    if (!sweep && dt > 0) dt -= 2 * Math.PI; else if (sweep && dt < 0) dt += 2 * Math.PI;
    const segs = Math.max(1, Math.ceil(Math.abs(dt) / (Math.PI / 2))), step = dt / segs, k = 4 / 3 * Math.tan(step / 4);
    const pt = (a) => [ccx + rx * Math.cos(a) * cp - ry * Math.sin(a) * sp, ccy + rx * Math.cos(a) * sp + ry * Math.sin(a) * cp];
    const dpt = (a) => [-rx * Math.sin(a) * cp - ry * Math.cos(a) * sp, -rx * Math.sin(a) * sp + ry * Math.cos(a) * cp];
    for (let s = 0; s < segs; s++) {
      const a = t1 + s * step, b = a + step, p0 = pt(a), p3 = pt(b), d0 = dpt(a), d3 = dpt(b);
      const c1 = [p0[0] + k * d0[0], p0[1] + k * d0[1]], c2 = [p3[0] - k * d3[0], p3[1] - k * d3[1]];
      ops.push(['C', c1[0], c1[1], c2[0], c2[1], p3[0], p3[1]]); box(c1[0], c1[1]); box(c2[0], c2[1]); box(p3[0], p3[1]);
    }
  };
  while (i < toks.length) {
    if (/[a-zA-Z]/.test(toks[i])) cmd = toks[i++];
    else if (!cmd) { i++; continue; }
    const rel = cmd === cmd.toLowerCase() && cmd !== 'z', C = cmd.toUpperCase(), ox = rel ? x : 0, oy = rel ? y : 0;
    const before = i;
    if (C === 'M') { x = ox + n(); y = oy + n(); sx = x; sy = y; ops.push(['M', x, y]); box(x, y); cmd = rel ? 'l' : 'L'; }
    else if (C === 'L') { x = ox + n(); y = oy + n(); ops.push(['L', x, y]); box(x, y); }
    else if (C === 'H') { x = ox + n(); ops.push(['L', x, y]); box(x, y); }
    else if (C === 'V') { y = oy + n(); ops.push(['L', x, y]); box(x, y); }
    else if (C === 'C') { const a = ox + n(), b = oy + n(); cx = ox + n(); cy = oy + n(); x = ox + n(); y = oy + n(); ops.push(['C', a, b, cx, cy, x, y]); box(a, b); box(cx, cy); box(x, y); }
    else if (C === 'S') { const rcx = /[CS]/.test(prev) ? 2 * x - cx : x, rcy = /[CS]/.test(prev) ? 2 * y - cy : y; cx = ox + n(); cy = oy + n(); x = ox + n(); y = oy + n(); ops.push(['C', rcx, rcy, cx, cy, x, y]); box(rcx, rcy); box(cx, cy); box(x, y); }
    else if (C === 'Q') { qx = ox + n(); qy = oy + n(); x = ox + n(); y = oy + n(); ops.push(['Q', qx, qy, x, y]); box(qx, qy); box(x, y); }
    else if (C === 'T') { qx = /[QT]/.test(prev) ? 2 * x - qx : x; qy = /[QT]/.test(prev) ? 2 * y - qy : y; x = ox + n(); y = oy + n(); ops.push(['Q', qx, qy, x, y]); box(x, y); }
    else if (C === 'A') { const rx = n(), ry = n(), rot = n(), la = flag(), sw = flag(), ex = ox + n(), ey = oy + n(); arc(rx, ry, rot, la, sw, ex, ey); x = ex; y = ey; }
    else if (C === 'Z') { ops.push(['Z']); x = sx; y = sy; }
    else { i++; continue; }
    prev = C;
    if (i === before && C !== 'Z') i++; // malformed data: never loop forever
    if (Number.isNaN(x) || Number.isNaN(y)) break;
  }
  hit = { ops, bb: { x: x0 === Infinity ? 0 : x0, y: y0 === Infinity ? 0 : y0, w: Math.max(1e-6, x1 - x0) || 1e-6, h: Math.max(1e-6, y1 - y0) || 1e-6 } };
  if (PCACHE.size > 5000) PCACHE.clear();
  PCACHE.set(d, hit); return hit;
}
function tracePath(ctx, ops) {
  for (const o of ops) {
    if (o[0] === 'M') ctx.moveTo(o[1], o[2]);
    else if (o[0] === 'L') ctx.lineTo(o[1], o[2]);
    else if (o[0] === 'C') ctx.bezierCurveTo(o[1], o[2], o[3], o[4], o[5], o[6]);
    else if (o[0] === 'Q') ctx.quadraticCurveTo(o[1], o[2], o[3], o[4]);
    else ctx.closePath();
  }
}
const K = 0.5522847498;
function ellipsePath(ctx, cx, cy, rx, ry) {
  ctx.moveTo(cx + rx, cy);
  ctx.bezierCurveTo(cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry);
  ctx.bezierCurveTo(cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy);
  ctx.bezierCurveTo(cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy);
  ctx.closePath();
}
function rectPath(ctx, x, y, w, h, rx, ry) {
  if (!rx && !ry) { ctx.moveTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x, y + h); ctx.closePath(); return; }
  rx = Math.min(rx || ry, w / 2); ry = Math.min(ry || rx, h / 2);
  ctx.moveTo(x + rx, y); ctx.lineTo(x + w - rx, y);
  ctx.bezierCurveTo(x + w - rx + rx * K, y, x + w, y + ry - ry * K, x + w, y + ry); ctx.lineTo(x + w, y + h - ry);
  ctx.bezierCurveTo(x + w, y + h - ry + ry * K, x + w - rx + rx * K, y + h, x + w - rx, y + h); ctx.lineTo(x + rx, y + h);
  ctx.bezierCurveTo(x + rx - rx * K, y + h, x, y + h - ry + ry * K, x, y + h - ry); ctx.lineTo(x, y + ry);
  ctx.bezierCurveTo(x, y + ry - ry * K, x + rx - rx * K, y, x + rx, y); ctx.closePath();
}

// ---------------------------------------------------------------- SMIL animation
function clockSec(s) { s = String(s || '0').trim(); if (/^\d+:\d/.test(s)) { const p = s.split(':').map(Number); return p.reduce((a, b) => a * 60 + b, 0); } const v = parseFloat(s); return /ms$/.test(s) ? v / 1000 : /min$/.test(s) ? v * 60 : /h$/.test(s) ? v * 3600 : v || 0; }
function animAt(a, t) {
  const dur = clockSec(a.attrs.dur) || 1, begin = clockSec(String(a.attrs.begin || '0').split(';')[0]), rep = a.attrs.repeatCount, repDur = a.attrs.repeatDur;
  let lt = t - begin; if (lt < 0) return null;
  const total = rep === 'indefinite' || repDur === 'indefinite' ? Infinity : rep ? num(rep, 1) * dur : repDur ? clockSec(repDur) : dur;
  if (lt >= total) { if (a.attrs.fill !== 'freeze') return null; lt = total === Infinity ? lt : total; }
  const frac = lt >= total ? 1 : (lt % dur) / dur;
  if (a.tag === 'set') return a.attrs.to;
  const vals = (a.attrs.values || [a.attrs.from, a.attrs.to].filter((v) => v != null).join(';')).split(';').map((s) => s.trim()).filter(Boolean);
  if (!vals.length) return null;
  if (vals.length === 1) return vals[0];
  const kt = a.attrs.keyTimes ? a.attrs.keyTimes.split(';').map(Number) : vals.map((_, i) => i / (vals.length - 1));
  let i = 0; while (i < kt.length - 2 && frac > kt[i + 1]) i++;
  const f = Math.min(1, Math.max(0, (frac - kt[i]) / ((kt[i + 1] - kt[i]) || 1)));
  if (a.attrs.calcMode === 'discrete') return vals[f < 1 ? i : i + 1];
  const A = nums(vals[i]), B = nums(vals[i + 1]);
  if (!A.length || A.length !== B.length) return f < 0.5 ? vals[i] : vals[i + 1];
  return A.map((v, j) => v + (B[j] - v) * f);
}

// ---------------------------------------------------------------- painting
const INHERIT = ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-miterlimit', 'fill-rule', 'font-size', 'font-weight', 'font-family', 'font-style', 'text-anchor', 'dominant-baseline', 'color', 'visibility', 'letter-spacing'];
const DEF_STYLE = { fill: '#000', stroke: null, 'stroke-width': 1, 'fill-opacity': 1, 'stroke-opacity': 1, 'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-miterlimit': 4, 'fill-rule': 'nonzero', 'font-size': 16, 'font-weight': 'normal', 'font-family': 'sans-serif', 'text-anchor': 'start', color: '#000' };
const SKIP = new Set(['defs', 'linearGradient', 'radialGradient', 'clipPath', 'mask', 'filter', 'title', 'desc', 'style', 'metadata', 'symbol', 'pattern', 'marker', 'animate', 'animateTransform', 'animateMotion', 'animateColor', 'set', 'stop', '#text', 'script', 'foreignObject']);

function gradAttrs(doc, g, seen = 0) {
  const ref = g.attrs.href || g.attrs['xlink:href'], base = ref && seen < 8 && doc.ids[ref.slice(1)];
  return base ? { ...gradAttrs(doc, base, seen + 1), ...g.attrs } : g.attrs;
}
function gradStops(doc, g, cur, seen = 0) {
  let kids = g.kids.filter((k) => k.tag === 'stop');
  if (!kids.length && seen < 8) { const ref = g.attrs.href || g.attrs['xlink:href']; const b = ref && doc.ids[ref.slice(1)]; if (b) return gradStops(doc, b, cur, seen + 1); }
  return kids.map((s) => {
    const o = String(s.attrs.offset ?? 0), off = o.endsWith('%') ? parseFloat(o) / 100 : parseFloat(o) || 0;
    const c = color(s.attrs['stop-color'] || '#000', cur) || 'rgba(0,0,0,0)', op = num(s.attrs['stop-opacity'], 1);
    return [off, op < 1 ? withAlpha(c, op) : c];
  });
}
export function withAlpha(c, a) {
  if (!c) return c;
  let m = /^#([0-9a-f]{3,8})$/i.exec(c);
  if (m) {
    let h = m[1]; if (h.length <= 4) h = h.split('').map((x) => x + x).join('');
    const r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16), a0 = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return `rgba(${r},${g},${b},${+(a * a0).toFixed(4)})`;
  }
  m = /^rgba?\(([^)]*)\)$/i.exec(c);
  if (m) { const p = m[1].split(/[\s,/]+/).filter(Boolean); return `rgba(${p[0]},${p[1]},${p[2]},${+(a * (p[3] != null ? (p[3].endsWith('%') ? parseFloat(p[3]) / 100 : parseFloat(p[3])) : 1)).toFixed(4)})`; }
  return c; // named colors etc.: alpha is applied through globalAlpha by the caller anyway
}
function paint(ctx, doc, v, bb, forStroke, cur) {
  const m = /^url\(\s*["']?#([^)"'\s]+)["']?\s*\)\s*(.*)$/.exec(v);
  if (!m) return { style: v };
  const g = doc.ids[m[1]];
  if (!g || (g.tag !== 'linearGradient' && g.tag !== 'radialGradient')) return { style: m[2] ? color(m[2], cur) : null };
  const stops = gradStops(doc, g, cur); if (!stops.length) return { style: null };
  if (stops.length === 1) return { style: stops[0][1] };
  const a = gradAttrs(doc, g), user = a.gradientUnits === 'userSpaceOnUse';
  const pct = (s, d) => { if (s == null) return d; s = String(s); return s.endsWith('%') ? parseFloat(s) / 100 : parseFloat(s); };
  const W = doc.vb ? doc.vb[2] : 100, H = doc.vb ? doc.vb[3] : 100;
  const U = (s, d, ref) => (user && s != null && String(s).endsWith('%') ? parseFloat(s) / 100 * ref : pct(s, d));
  let grad, unit = false;
  if (g.tag === 'linearGradient') {
    let x1 = U(a.x1, 0, W), y1 = U(a.y1, 0, H), x2 = U(a.x2, 1, W), y2 = U(a.y2, 0, H);
    if (user && a.x2 == null) x2 = W;
    if (!user && forStroke) { x1 = bb.x + x1 * bb.w; x2 = bb.x + x2 * bb.w; y1 = bb.y + y1 * bb.h; y2 = bb.y + y2 * bb.h; }
    else if (!user) unit = true;
    grad = ctx.createLinearGradient(x1, y1, x2, y2);
  } else {
    let cx = U(a.cx, 0.5, W), cy = U(a.cy, 0.5, H), r = U(a.r, 0.5, Math.hypot(W, H) / Math.SQRT2), fx = a.fx != null ? U(a.fx, cx, W) : cx, fy = a.fy != null ? U(a.fy, cy, H) : cy;
    if (user && a.cx == null) cx = W / 2; if (user && a.cy == null) cy = H / 2; if (user && a.fx == null) fx = cx; if (user && a.fy == null) fy = cy;
    if (!user && forStroke) { const s = Math.max(bb.w, bb.h); cx = bb.x + cx * bb.w; cy = bb.y + cy * bb.h; fx = bb.x + fx * bb.w; fy = bb.y + fy * bb.h; r *= s; }
    else if (!user) unit = true;
    grad = ctx.createRadialGradient(fx, fy, 0, cx, cy, r);
  }
  for (const [o, c] of stops) { try { grad.addColorStop(Math.min(1, Math.max(0, o)), c); } catch { /* unknown color syntax */ } }
  return { style: grad, unit, tf: a.gradientTransform };
}

function shapeBB(el, a) {
  const t = el.tag;
  if (t === 'path') return pathOps(a.d || '').bb;
  if (t === 'circle') { const r = num(a.r); return { x: num(a.cx) - r, y: num(a.cy) - r, w: 2 * r || 1e-6, h: 2 * r || 1e-6 }; }
  if (t === 'ellipse') { const rx = num(a.rx), ry = num(a.ry); return { x: num(a.cx) - rx, y: num(a.cy) - ry, w: 2 * rx || 1e-6, h: 2 * ry || 1e-6 }; }
  if (t === 'rect' || t === 'image') return { x: num(a.x), y: num(a.y), w: num(a.width) || 1e-6, h: num(a.height) || 1e-6 };
  const p = t === 'line' ? [num(a.x1), num(a.y1), num(a.x2), num(a.y2)] : nums(a.points);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
  return x0 === Infinity ? { x: 0, y: 0, w: 1, h: 1 } : { x: x0, y: y0, w: Math.max(1e-6, x1 - x0), h: Math.max(1e-6, y1 - y0) };
}
function buildShape(ctx, el, a, doc) {
  const t = el.tag, W = doc.vb[2], H = doc.vb[3];
  if (t === 'path') tracePath(ctx, pathOps(a.d || '').ops);
  else if (t === 'circle') { const r = len(a.r, Math.hypot(W, H) / Math.SQRT2); if (r > 0) ellipsePath(ctx, len(a.cx, W), len(a.cy, H), r, r); }
  else if (t === 'ellipse') { const rx = len(a.rx, W), ry = len(a.ry, H); if (rx > 0 && ry > 0) ellipsePath(ctx, len(a.cx, W), len(a.cy, H), rx, ry); }
  else if (t === 'rect') {
    const w = len(a.width, W), h = len(a.height, H);
    if (w > 0 && h > 0) { const rx = a.rx != null ? len(a.rx, W) : a.ry != null ? len(a.ry, H) : 0, ry = a.ry != null ? len(a.ry, H) : rx; rectPath(ctx, len(a.x, W), len(a.y, H), w, h, rx, ry); }
  } else if (t === 'polygon' || t === 'polyline') { const p = nums(a.points); for (let i = 0; i + 1 < p.length; i += 2) i ? ctx.lineTo(p[i], p[i + 1]) : ctx.moveTo(p[i], p[i + 1]); if (t === 'polygon') ctx.closePath(); }
  else if (t === 'line') { ctx.moveTo(len(a.x1, W), len(a.y1, H)); ctx.lineTo(len(a.x2, W), len(a.y2, H)); }
}

/** attributes of an element at time t (SMIL animations applied) */
function liveAttrs(el, t) {
  if (t == null || !el.kids.length) return el.attrs;
  let a = el.attrs, extraTf = '';
  for (const k of el.kids) {
    if (k.tag === 'animate' || k.tag === 'set' || k.tag === 'animateColor') {
      const v = animAt(k, t); if (v == null) continue;
      if (a === el.attrs) a = { ...a };
      a[k.attrs.attributeName] = Array.isArray(v) ? (v.length === 1 ? v[0] : v.join(' ')) : v;
    } else if (k.tag === 'animateTransform') {
      const v = animAt(k, t); if (v == null) continue;
      const arr = Array.isArray(v) ? v : nums(v);
      if (k.attrs.additive !== 'sum') { if (a === el.attrs) a = { ...a }; a.transform = ''; extraTf = ''; }
      extraTf += ` ${k.attrs.type || 'translate'}(${arr.join(' ')})`;
    }
  }
  if (extraTf) { if (a === el.attrs) a = { ...a }; a.transform = (a.transform || '') + extraTf; }
  return a;
}

function drawEl(ctx, doc, el, st, alpha, t, opts) {
  if (SKIP.has(el.tag)) return;
  const a = liveAttrs(el, t);
  if (a.display === 'none') return;
  const s = { ...st }; for (const k of INHERIT) if (a[k] != null && a[k] !== 'inherit') s[k] = a[k];
  if (s.visibility === 'hidden' || s.visibility === 'collapse') { if (el.tag !== 'g' && el.tag !== 'svg') return; }
  const op = num(a.opacity, 1) * alpha; if (op <= 0.001) return;
  let blur = 0;
  if (a.filter && a.filter !== 'none') {
    const fm = /url\(\s*["']?#([^)"'\s]+)["']?\s*\)/.exec(a.filter), f = fm && doc.ids[fm[1]];
    if (f) {
      const kinds = f.kids.map((k) => k.tag);
      const usesSrc = f.kids.some((k) => /SourceGraphic|SourceAlpha/.test((k.attrs.in || '') + (k.attrs.in2 || ''))) || (kinds[0] && !/^fe(Turbulence|Flood|Image)$/.test(kinds[0]));
      if (!usesSrc) return; // pure generator filter (noise, flood): output does not depend on the element — skip it
      const gb = f.kids.find((k) => k.tag === 'feGaussianBlur'); if (gb && kinds.length <= 2) blur = num(gb.attrs.stdDeviation, 0);
    } else { const bm = /blur\(\s*([\d.]+)px\s*\)/.exec(a.filter); if (bm) blur = +bm[1]; }
  }
  const tf = a.transform, clip = a['clip-path'];
  const nested = el.tag === 'svg' && el !== doc.svg;
  const need = tf || clip || blur || nested;
  if (need) ctx.save();
  if (blur && 'filter' in ctx) { const m = ctx.getTransform ? ctx.getTransform() : null; ctx.filter = `blur(${(blur * (m ? Math.hypot(m.a, m.b) : 1)).toFixed(2)}px)`; }
  if (tf) applyTf(ctx, tf);
  if (clip && clip !== 'none') { const m = /url\(\s*["']?#([^)"'\s]+)["']?\s*\)/.exec(clip), cp = m && doc.ids[m[1]]; if (cp) clipWith(ctx, doc, cp, el, a); }
  if (nested) { // nested <svg x y width height viewBox>
    const W = doc.vb[2], H = doc.vb[3], x = len(a.x, W), y = len(a.y, H), w = len(a.width, W, W), h = len(a.height, H, H), vb = nums(a.viewBox);
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (vb.length === 4) fitBox(ctx, vb, x, y, w, h, a.preserveAspectRatio, 'meet'); else ctx.translate(x, y);
  }
  if (el.tag === 'g' || el.tag === 'svg' || el.tag === 'a' || el.tag === 'switch' || el.tag === '#root') { for (const k of el.kids) drawEl(ctx, doc, k, s, op, t, opts); }
  else if (el.tag === 'text') drawText(ctx, doc, el, a, s, op, opts);
  else if (el.tag === 'use') {
    const ref = a.href || a['xlink:href'], u = ref && doc.ids[ref.slice(1)];
    if (u) {
      ctx.save(); ctx.translate(num(a.x), num(a.y));
      if (u.tag === 'symbol') { const vb = nums(u.attrs.viewBox); if (vb.length === 4 && a.width && a.height) fitBox(ctx, vb, 0, 0, num(a.width), num(a.height), u.attrs.preserveAspectRatio, 'meet'); drawEl(ctx, doc, { ...u, tag: 'g', attrs: { ...u.attrs, transform: '' } }, s, op, t, opts); }
      else drawEl(ctx, doc, u, s, op, t, opts);
      ctx.restore();
    }
  } else if (el.tag === 'image') drawImageEl(ctx, a, op, opts);
  else drawShape(ctx, doc, el, a, s, op);
  if (need) ctx.restore();
}
function fitBox(ctx, vb, x, y, w, h, par, def) {
  const [vx, vy, vw, vh] = vb, A = par || 'xMidYMid ' + def;
  if (/^none/.test(A)) { ctx.translate(x, y); ctx.scale(w / vw, h / vh); ctx.translate(-vx, -vy); return; }
  const slice = /slice/.test(A), sc = slice ? Math.max(w / vw, h / vh) : Math.min(w / vw, h / vh);
  const fx = /xMin/.test(A) ? 0 : /xMax/.test(A) ? 1 : 0.5, fy = /YMin/.test(A) ? 0 : /YMax/.test(A) ? 1 : 0.5;
  ctx.translate(x + (w - vw * sc) * fx, y + (h - vh * sc) * fy); ctx.scale(sc, sc); ctx.translate(-vx, -vy);
}
function clipWith(ctx, doc, cp, el, ea) {
  ctx.beginPath();
  const obb = cp.attrs.clipPathUnits === 'objectBoundingBox';
  if (obb) { const bb = shapeBB(el, ea); ctx.save(); ctx.transform(bb.w, 0, 0, bb.h, bb.x, bb.y); }
  if (cp.attrs.transform) { ctx.save(); applyTf(ctx, cp.attrs.transform); }
  const add = (k) => {
    if (k.tag === 'g') { ctx.save(); if (k.attrs.transform) applyTf(ctx, k.attrs.transform); k.kids.forEach(add); ctx.restore(); return; }
    if (k.tag === 'use') { const ref = k.attrs.href || k.attrs['xlink:href'], u = ref && doc.ids[ref.slice(1)]; if (u) { ctx.save(); ctx.translate(num(k.attrs.x), num(k.attrs.y)); add(u); ctx.restore(); } return; }
    if (SKIP.has(k.tag)) return;
    if (k.attrs.transform) { ctx.save(); applyTf(ctx, k.attrs.transform); buildShape(ctx, k, k.attrs, doc); ctx.restore(); } else buildShape(ctx, k, k.attrs, doc);
  };
  cp.kids.forEach(add);
  if (cp.attrs.transform) ctx.restore();
  if (obb) ctx.restore();
  const rule = cp.attrs['clip-rule'] || cp.kids.find((k) => k.attrs?.['clip-rule'])?.attrs['clip-rule'];
  ctx.clip(rule === 'evenodd' ? 'evenodd' : 'nonzero');
}
function drawShape(ctx, doc, el, a, s, op) {
  const cur = s.color, fill = color(s.fill, cur), stroke = color(s.stroke, cur), sw = len(s['stroke-width'], Math.hypot(doc.vb[2], doc.vb[3]) / Math.SQRT2, 1);
  const hasFill = fill != null && el.tag !== 'line';
  const hasStroke = stroke != null && sw > 0;
  if (!hasFill && !hasStroke) return;
  const bb = shapeBB(el, a);
  ctx.beginPath(); buildShape(ctx, el, a, doc);
  const rule = s['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero';
  if (hasFill) {
    const p = paint(ctx, doc, fill, bb, false, cur);
    if (p.style) {
      ctx.globalAlpha = op * num(s['fill-opacity'], 1);
      if (p.unit || p.tf) { ctx.save(); if (p.unit) ctx.transform(bb.w, 0, 0, bb.h, bb.x, bb.y); if (p.tf) applyTf(ctx, p.tf); ctx.fillStyle = p.style; ctx.fill(rule); ctx.restore(); }
      else { ctx.fillStyle = p.style; ctx.fill(rule); }
    }
  }
  if (hasStroke) {
    const p = paint(ctx, doc, stroke, bb, true, cur);
    if (p.style) {
      ctx.globalAlpha = op * num(s['stroke-opacity'], 1);
      ctx.strokeStyle = p.style; ctx.lineWidth = sw;
      ctx.lineCap = s['stroke-linecap'] || 'butt'; ctx.lineJoin = s['stroke-linejoin'] || 'miter'; ctx.miterLimit = num(s['stroke-miterlimit'], 4);
      const dash = s['stroke-dasharray'] && s['stroke-dasharray'] !== 'none' ? nums(s['stroke-dasharray']) : null;
      if (ctx.setLineDash) { ctx.setLineDash(dash && dash.length ? (dash.length % 2 ? dash.concat(dash) : dash) : []); if (dash) ctx.lineDashOffset = num(s['stroke-dashoffset'], 0); }
      ctx.stroke();
      if (dash && ctx.setLineDash) ctx.setLineDash([]);
    }
  }
  ctx.globalAlpha = 1;
}
function drawText(ctx, doc, el, a, s, op, opts) {
  const cur = s.color;
  let x = num(a.x), y = num(a.y);
  const runs = [];
  const collect = (node, st, ax, ay) => {
    for (const k of node.kids) {
      if (k.tag === '#text') runs.push({ text: k.text.replace(/\s+/g, ' '), st, x: ax, y: ay });
      else if (k.tag === 'tspan') {
        const s2 = { ...st }; for (const p of INHERIT) if (k.attrs[p] != null) s2[p] = k.attrs[p];
        const nx = k.attrs.x != null ? num(k.attrs.x) : null, ny = k.attrs.y != null ? num(k.attrs.y) : null;
        const dy = num(k.attrs.dy), dx = num(k.attrs.dx);
        collect(k, s2, nx != null ? nx + dx : (dx ? { dx } : null), ny != null ? ny + dy : (dy ? { dy } : null));
      }
    }
  };
  collect(el, s, null, null);
  if (!runs.length) return;
  if (runs[0].text) runs[0].text = runs[0].text.replace(/^\s+/, '');
  let px = x, py = y;
  // anchor the whole line (approximation: measure all runs together)
  ctx.save();
  const fontOf = (st) => `${st['font-style'] && st['font-style'] !== 'normal' ? st['font-style'] + ' ' : ''}${st['font-weight'] || 'normal'} ${num(st['font-size'], 16)}px ${opts.fontFamily || st['font-family'] || 'sans-serif'}`;
  let total = 0; for (const r of runs) { ctx.font = fontOf(r.st); total += ctx.measureText(r.text).width; }
  const anchor = s['text-anchor'];
  if (anchor === 'middle') px -= total / 2; else if (anchor === 'end') px -= total;
  ctx.textAlign = 'left';
  ctx.textBaseline = s['dominant-baseline'] === 'middle' || s['dominant-baseline'] === 'central' ? 'middle' : s['dominant-baseline'] === 'hanging' ? 'hanging' : 'alphabetic';
  for (const r of runs) {
    if (typeof r.x === 'number') px = r.x; else if (r.x && r.x.dx) px += r.x.dx;
    if (typeof r.y === 'number') py = r.y; else if (r.y && r.y.dy) py += r.y.dy;
    ctx.font = fontOf(r.st);
    const fill = color(r.st.fill, cur), stroke = color(r.st.stroke, cur);
    if (stroke) { const p = paint(ctx, doc, stroke, { x: px, y: py - 10, w: 10, h: 10 }, true, cur); if (p.style) { ctx.globalAlpha = op * num(r.st['stroke-opacity'], 1); ctx.strokeStyle = p.style; ctx.lineWidth = num(r.st['stroke-width'], 1); ctx.lineJoin = 'round'; ctx.strokeText(r.text, px, py); } }
    if (fill) { const p = paint(ctx, doc, fill, { x: px, y: py - 10, w: 10, h: 10 }, true, cur); if (p.style) { ctx.globalAlpha = op * num(r.st['fill-opacity'], 1); ctx.fillStyle = p.style; ctx.fillText(r.text, px, py); } }
    px += ctx.measureText(r.text).width;
  }
  ctx.restore();
}
function drawImageEl(ctx, a, op, opts) {
  const href = a.href || a['xlink:href']; if (!href) return;
  const img = opts.images?.[href] || (opts.loadImage ? opts.loadImage(href) : null); if (!img) return;
  const w = num(a.width, img.width), h = num(a.height, img.height), x = num(a.x), y = num(a.y);
  ctx.save(); ctx.globalAlpha = op;
  const par = a.preserveAspectRatio || 'xMidYMid meet';
  if (/^none/.test(par)) ctx.drawImage(img, x, y, w, h);
  else { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); const sc = /slice/.test(par) ? Math.max(w / img.width, h / img.height) : Math.min(w / img.width, h / img.height); const fx = /xMin/.test(par) ? 0 : /xMax/.test(par) ? 1 : 0.5, fy = /YMin/.test(par) ? 0 : /YMax/.test(par) ? 1 : 0.5; ctx.drawImage(img, x + (w - img.width * sc) * fx, y + (h - img.height * sc) * fy, img.width * sc, img.height * sc); }
  ctx.restore();
}

// ---------------------------------------------------------------- public API
const DOCS = new Map();
/** Parsed, cached SVG document. Accepts markup; the same string is parsed only once. */
export function svgDoc(src) {
  let d = DOCS.get(src); if (d) return d;
  d = parse(src);
  const vb = nums(d.svg.attrs.viewBox);
  const w0 = num(d.svg.attrs.width, 0), h0 = num(d.svg.attrs.height, 0);
  d.vb = vb.length === 4 ? vb : [0, 0, w0 || 300, h0 || 150];
  d.width = w0 && !String(d.svg.attrs.width).endsWith('%') ? w0 : d.vb[2];
  d.height = h0 && !String(d.svg.attrs.height).endsWith('%') ? h0 : d.vb[3];
  d.animated = /<(animate|animateTransform|set|animateColor)\b/.test(src);
  d.duration = d.animated ? animDuration(d.svg) : 0;
  if (DOCS.size > 300) DOCS.delete(DOCS.keys().next().value);
  DOCS.set(src, d); return d;
}
function animDuration(el) { // longest finite cycle among animations (for timelines / frame export)
  let m = 0; const walk = (e) => { if (/^(animate|animateTransform|set|animateColor)$/.test(e.tag)) m = Math.max(m, clockSec(String(e.attrs.begin || '0').split(';')[0]) + (clockSec(e.attrs.dur) || 0)); (e.kids || []).forEach(walk); }; walk(el); return m;
}

/**
 * Draw an SVG into the box (x, y, w, h) of a canvas context — like an <img> with object-fit.
 * @param ctx   any CanvasRenderingContext2D-compatible object
 * @param src   SVG markup string (or a document from svgDoc)
 * @param opts  { t: seconds for SMIL animations, fit: 'meet' | 'slice' | 'fill', align: 'xMidYMid' etc.,
 *               color: value of currentColor, fontFamily, images: { href: image }, loadImage(href) }
 */
export function drawSVG(ctx, src, x = 0, y = 0, w, h, opts = {}) {
  const d = typeof src === 'string' ? svgDoc(src) : src;
  if (w == null) w = d.width; if (h == null) h = d.height;
  const fit = opts.fit || (/slice/.test(d.svg.attrs.preserveAspectRatio || '') ? 'slice' : /^none/.test(d.svg.attrs.preserveAspectRatio || '') ? 'fill' : 'meet');
  ctx.save();
  if (fit === 'slice') { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); }
  const align = opts.align || d.svg.attrs.preserveAspectRatio || 'xMidYMid';
  fitBox(ctx, d.vb, x, y, w, h, fit === 'fill' ? 'none' : `${align.split(' ')[0]} ${fit}`, fit);
  drawEl(ctx, d, d.svg, { ...DEF_STYLE, color: opts.color || '#000' }, opts.alpha ?? 1, opts.t ?? null, opts);
  ctx.restore();
}
/** Intrinsic size of an SVG: { width, height, viewBox, animated, duration } */
export function svgInfo(src) { const d = svgDoc(src); return { width: d.width, height: d.height, viewBox: d.vb.slice(), animated: d.animated, duration: d.duration }; }
export const isAnimated = (src) => svgDoc(src).animated;
export default drawSVG;
