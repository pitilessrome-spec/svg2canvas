<p align="center">
  <img src="build/icon.png" width="112" alt="SVG2Canvas icon">
</p>

<h1 align="center">SVG2Canvas</h1>

<p align="center">
  <b>Draw SVG on any Canvas 2D context — no DOM, no browser, pixel-faithful.</b><br>
  A free desktop app for macOS · Windows · Linux, plus a zero-dependency JavaScript library.
</p>

<p align="center">
  <a href="https://github.com/pitilessrome-spec/svg2canvas/releases/latest"><img alt="Download" src="https://img.shields.io/github/v/release/pitilessrome-spec/svg2canvas?label=download&color=6366f1"></a>
  <img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-10b981">
  <img alt="Zero dependencies" src="https://img.shields.io/badge/dependencies-0-f59e0b">
  <img alt="Platforms" src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-64748b">
</p>

<p align="center">
  <b>English</b> · <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <img src="docs/screenshot-light.png" alt="SVG2Canvas — side-by-side comparison of Canvas rendering and the browser's SVG rendering" width="900">
</p>

---

## Why?

Many places that can draw on a `<canvas>` **cannot display SVG**:

- **Mini-game platforms** (WeChat, Douyin/TikTok, Alipay, QQ…) — there is a canvas but no SVG and no DOM.
- **Web Workers / `OffscreenCanvas`** — no `Image` decoding of SVG, no DOM parser.
- **Node.js** (`@napi-rs/canvas`, `node-canvas`) — server-side thumbnails, social cards, PDFs.
- **Game engines and canvas UIs** that want crisp vector icons at any size, without shipping a pile of PNGs.

SVG2Canvas parses the SVG itself and replays it as plain Canvas 2D calls. It is one small ES module with no dependencies, and a desktop app that lets you **see** whether the result matches the browser — pixel by pixel.

## Features

| | |
|---|---|
| 🎯 **Pixel-faithful preview** | Canvas result next to the browser's own SVG rendering, with a live **match %** and a **difference** view that highlights any pixel that differs. |
| 🖼 **Export images** | PNG, JPG or WebP at 1×–4× or any exact size, transparent or with a background color. Export one file or a whole batch at once. |
| 🎞 **Animations** | SMIL `<animate>`, `<animateTransform>`, `<set>` are supported. Scrub a timeline, export a **frame sequence** or a single **sprite sheet**. |
| 🧩 **SVG → Canvas code** | Generate a standalone JavaScript function `drawIcon(ctx, x, y, w, h)` made of plain Canvas calls — no library needed at runtime. |
| 📂 **Easy input** | Open files, drag & drop, paste SVG markup (Ctrl/⌘ + V), or double-click `.svg` files once installed. |
| 🌗 **Light & dark**, **English & 中文** | Switch any time from the toolbar. |
| 🔒 **Offline & private** | Everything runs on your computer. Nothing is uploaded. |

<p align="center">
  <img src="docs/screenshot-dark.png" alt="Difference view in dark mode" width="440">
  <img src="docs/screenshot-code.png" alt="Generated Canvas 2D code" width="440">
</p>

## Download

Get the latest installer from **[Releases](https://github.com/pitilessrome-spec/svg2canvas/releases/latest)**:

| System | File |
|---|---|
| macOS (Apple Silicon + Intel) | `SVG2Canvas-x.y.z-mac-universal.dmg` |
| Windows 10/11 (installer) | `SVG2Canvas-Setup-x.y.z-x64.exe` (`-arm64` for ARM PCs) |
| Windows (no install) | `SVG2Canvas-Portable-x.y.z.exe` |
| Linux | `SVG2Canvas-x.y.z-linux-x86_64.AppImage` |

> **First launch on macOS:** the app is open-source and not notarized by Apple. If macOS says it "cannot be opened", **right-click the app → Open → Open** once. If it says the app "is damaged", run `xattr -cr /Applications/SVG2Canvas.app` in Terminal.
>
> **First launch on Windows:** if SmartScreen appears, click **More info → Run anyway**.

## Use the library

The renderer is a single file: [`lib/svgcanvas.js`](lib/svgcanvas.js). Copy it into your project, or import it from a CDN:

```js
import { drawSVG, svgInfo } from 'https://cdn.jsdelivr.net/gh/pitilessrome-spec/svg2canvas@v1.0.0/lib/svgcanvas.js';

const svg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#6366f1"/></svg>';
const ctx = canvas.getContext('2d');

drawSVG(ctx, svg, 0, 0, 128, 128);            // draw into the box x, y, width, height
drawSVG(ctx, svg, 0, 0, 128, 128, { t: 0.5 }); // animated SVG at 0.5 s
```

### API

#### `drawSVG(ctx, svg, x = 0, y = 0, width?, height?, options?)`

Draws `svg` (a markup string, or a document from `svgDoc`) into the box like an `<img>` with `object-fit`. Width and height default to the SVG's own size.

| Option | Meaning |
|---|---|
| `t` | Time in seconds for SMIL animations. Omit for the static picture. |
| `fit` | `'meet'` (default, contain), `'slice'` (cover, clipped to the box) or `'fill'` (stretch). |
| `align` | `preserveAspectRatio` alignment, e.g. `'xMinYMid'`. |
| `color` | Value used for `currentColor`. |
| `alpha` | Overall opacity, 0–1. |
| `fontFamily` | Fallback font for `<text>`. |
| `images` | `{ href: imageObject }` — ready images for `<image>` elements. |
| `loadImage(href)` | Called for `<image>` hrefs not in `images`; return a drawable image (or `null` to skip). |

#### `svgInfo(svg)` → `{ width, height, viewBox, animated, duration }`

#### `svgDoc(svg)` → parsed document

Parse once, draw many times — use this for anything you draw every frame.

#### `svgToCanvasCode(svg, { name, precision, t, es })` — from `lib/codegen.js`

Returns the source of a standalone function `name(ctx, x, y, w, h)` that draws the SVG with plain Canvas 2D calls.

### Examples

- [`examples/browser.html`](examples/browser.html) — draw onto a page canvas (retina-sharp).
- [`examples/worker.js`](examples/worker.js) — render inside a Web Worker with `OffscreenCanvas`.
- [`examples/node-render.mjs`](examples/node-render.mjs) — SVG → PNG in Node.js.
- [`examples/minigame.js`](examples/minigame.js) — draw SVG in a mini-game, cached in an offscreen canvas.

### Performance tip

Parsing and path math happen in JavaScript. For things you draw every frame, **draw the SVG once into an offscreen canvas and blit that** with `drawImage` — it is as cheap as drawing a PNG, and you can re-render at any size whenever the scale changes.

## What is supported

- **Elements:** `svg` (nested), `g`, `path` (all commands including arcs), `rect` (rounded), `circle`, `ellipse`, `line`, `polyline`, `polygon`, `text` / `tspan`, `use` / `symbol`, `image`, `defs`, `clipPath`
- **Paint:** fill, stroke, opacity, fill-/stroke-opacity, fill-rule, dash arrays and offsets, line caps, joins, miter limit, `currentColor`
- **Gradients:** linear and radial, `objectBoundingBox` and `userSpaceOnUse`, `gradientTransform`, `href` inheritance
- **Transforms:** matrix, translate, scale, rotate, skewX, skewY
- **Styles:** `style=""` attributes and `<style>` rules with `.class`, `#id` and tag selectors
- **Layout:** `viewBox`, `preserveAspectRatio` (meet / slice / none + alignment)
- **Animation:** SMIL `animate`, `animateTransform`, `set` (values, keyTimes, from/to, discrete mode, repeat, freeze)
- **Filters:** `feGaussianBlur` (where `ctx.filter` exists); noise/generator filters are skipped

Not supported (yet): masks, patterns, markers, `textPath`, CSS animations, complex CSS selectors. Open an issue with a sample SVG if you need one of these.

## Build from source

```bash
git clone https://github.com/pitilessrome-spec/svg2canvas.git
cd svg2canvas
npm install
npm start            # run the desktop app
npm test             # run the tests
npm run dist:mac     # or dist:win / dist:linux — installers go to release/
```

The app also runs in any modern browser without Electron: serve the folder (e.g. `npx serve .`) and open `/app/index.html`.

Pushing a tag like `v1.2.0` builds installers for all three systems on GitHub Actions and attaches them to a release.

## Contributing

Bug reports with a small SVG that renders differently are the most helpful thing you can send — the **Difference** view makes it easy to see what is wrong. Pull requests are welcome.

## License

[MIT](LICENSE) © 2026 Qomo Games. Free for personal and commercial use.

If this tool saves you time, a ⭐ on GitHub helps other people find it.
