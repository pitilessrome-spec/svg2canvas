// Render SVG inside a Web Worker with OffscreenCanvas (no DOM available here).
import { drawSVG } from '../lib/svgcanvas.js';

self.onmessage = async ({ data: { svg, width, height } }) => {
  const canvas = new OffscreenCanvas(width, height);
  drawSVG(canvas.getContext('2d'), svg, 0, 0, width, height);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  self.postMessage(blob);
};
