// SVG → PNG in Node.js (no browser). npm i @napi-rs/canvas
import fs from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';
import { drawSVG, svgInfo } from '../lib/svgcanvas.js';

const svg = fs.readFileSync(process.argv[2] || 'input.svg', 'utf8');
const scale = Number(process.argv[3] || 2);
const { width, height } = svgInfo(svg);
const canvas = createCanvas(Math.round(width * scale), Math.round(height * scale));
drawSVG(canvas.getContext('2d'), svg, 0, 0, canvas.width, canvas.height);
fs.writeFileSync('output.png', canvas.toBuffer('image/png'));
console.log(`output.png ${canvas.width}×${canvas.height}`);
