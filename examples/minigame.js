// Mini-game platforms (WeChat / Douyin / Alipay…) have a canvas but no SVG support.
// Copy lib/svgcanvas.js into your project and draw SVG icons, characters or UI straight onto the game canvas.
import { drawSVG } from './svgcanvas.js';

const canvas = wx.createCanvas();               // tt.createCanvas() / my.createCanvas() on other platforms
const { pixelRatio: dpr, windowWidth: W, windowHeight: H } = wx.getWindowInfo();
canvas.width = W * dpr; canvas.height = H * dpr;
const ctx = canvas.getContext('2d');
ctx.scale(dpr, dpr);

const icon = '<svg viewBox="0 0 24 24"><path d="M12 2l3 7h7l-5.5 4.5 2 7.5L12 17l-6.5 4 2-7.5L2 9h7z" fill="#f59e0b"/></svg>';

// tip: draw once into an offscreen canvas and reuse it — cheap to blit every frame
const sprite = wx.createOffscreenCanvas({ type: '2d', width: 64 * dpr, height: 64 * dpr });
const sctx = sprite.getContext('2d'); sctx.scale(dpr, dpr);
drawSVG(sctx, icon, 0, 0, 64, 64);

function frame() { ctx.clearRect(0, 0, W, H); ctx.drawImage(sprite, W / 2 - 32, H / 2 - 32, 64, 64); requestAnimationFrame(frame); }
frame();
