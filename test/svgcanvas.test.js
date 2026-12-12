import test from 'node:test';
import assert from 'node:assert/strict';
import { drawSVG, svgInfo, pathOps, parse } from '../lib/svgcanvas.js';
import { svgToCanvasCode } from '../lib/codegen.js';
import { SAMPLES } from '../app/samples.js';

test('parses size, viewBox and animation info', () => {
  assert.deepEqual(svgInfo('<svg width="40" height="20" viewBox="0 0 80 40"></svg>').viewBox, [0, 0, 80, 40]);
  assert.equal(svgInfo('<svg width="40" height="20" viewBox="0 0 80 40"></svg>').width, 40);
  const a = svgInfo(SAMPLES['loading-spinner']); assert.equal(a.animated, true); assert.ok(Math.abs(a.duration - 1.2) < 1e-9);
});

test('path parser: relative commands, arcs with glued flags, bounding box', () => {
  const p = pathOps('M10 10 h20 v20 h-20 z');
  assert.deepEqual(p.bb, { x: 10, y: 10, w: 20, h: 20 });
  const arc = pathOps('M0 0 a10 10 0 01 20 0');
  assert.ok(arc.ops.some((o) => o[0] === 'C'));
  const last = arc.ops[arc.ops.length - 1]; assert.ok(Math.abs(last[5] - 20) < 1e-6 && Math.abs(last[6]) < 1e-6);
});

test('stylesheet classes and inline styles are applied', () => {
  const d = parse('<svg><style>.a{fill:red}</style><rect class="a" style="stroke:blue" width="1" height="1"/></svg>');
  const r = d.svg.kids.find((k) => k.tag === 'rect');
  assert.equal(r.attrs.fill, 'red'); assert.equal(r.attrs.stroke, 'blue');
});

test('every sample renders and converts to Canvas code', () => {
  for (const [name, src] of Object.entries(SAMPLES)) {
    const code = svgToCanvasCode(src, { name: 'draw' });
    assert.match(code, /function draw\(ctx/, name);
    assert.ok(code.includes('ctx.fill(') || code.includes('ctx.stroke('), name);
    // the generated code is valid JavaScript that runs against a stub context
    const calls = []; const ctx = new Proxy({}, { get: (_, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 1 }) : (...a) => calls.push(k)), set: () => true });
    new Function('ctx', code + '\ndraw(ctx, 0, 0, 100, 100);')(ctx);
    assert.ok(calls.length > 5, name);
  }
});

test('animation time changes what is drawn', () => {
  const at = (t) => svgToCanvasCode(SAMPLES['loading-spinner'], { t });
  assert.notEqual(at(0), at(0.3));
});
