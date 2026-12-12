<p align="center">
  <img src="build/icon.png" width="112" alt="SVG2Canvas 图标">
</p>

<h1 align="center">SVG2Canvas</h1>

<p align="center">
  <b>把 SVG 画到任何 Canvas 2D 上 —— 不需要 DOM，不需要浏览器，像素级还原。</b><br>
  免费桌面工具（macOS · Windows · Linux）+ 零依赖 JavaScript 库。
</p>

<p align="center">
  <a href="https://github.com/pitilessrome-spec/svg2canvas/releases/latest"><img alt="下载" src="https://img.shields.io/github/v/release/pitilessrome-spec/svg2canvas?label=%E4%B8%8B%E8%BD%BD&color=6366f1"></a>
  <img alt="MIT 协议" src="https://img.shields.io/badge/license-MIT-10b981">
  <img alt="零依赖" src="https://img.shields.io/badge/dependencies-0-f59e0b">
  <img alt="平台" src="https://img.shields.io/badge/platforms-macOS%20%7C%20Windows%20%7C%20Linux-64748b">
</p>

<p align="center">
  <a href="README.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <img src="docs/screenshot-light.png" alt="SVG2Canvas —— Canvas 渲染和浏览器 SVG 渲染左右对比" width="900">
</p>

---

## 这是干什么用的？

很多地方能用 `<canvas>` 画图，却**显示不了 SVG**：

- **小游戏平台**（微信、抖音、支付宝、QQ 等）—— 有 canvas，但没有 SVG，也没有 DOM。
- **Web Worker / `OffscreenCanvas`** —— 不能用 `Image` 解码 SVG，也没有 DOM 解析器。
- **Node.js**（`@napi-rs/canvas`、`node-canvas`）—— 在服务器上生成缩略图、分享卡片、PDF。
- **游戏引擎、Canvas 界面** —— 想要任意尺寸都清晰的矢量图标，不想打包一大堆 PNG。

SVG2Canvas 自己解析 SVG，再用普通的 Canvas 2D 指令画出来。它是一个很小的、没有任何依赖的 ES 模块；同时配一个桌面工具，让你**亲眼看到**画出来的结果和浏览器是不是一模一样 —— 逐像素对比。

## 功能

| | |
|---|---|
| 🎯 **像素级预览** | Canvas 画的结果和浏览器自己渲染的 SVG 放在一起对比，实时显示**一致度 %**，还有**差异视图**把不一样的像素标出来。 |
| 🖼 **导出图片** | PNG、JPG、WebP，1×–4× 或任意精确尺寸，透明背景或指定背景色。可以单张导出，也可以一次批量导出全部。 |
| 🎞 **动画** | 支持 SMIL `<animate>`、`<animateTransform>`、`<set>`。拖动时间轴预览，导出**序列帧**或一张**精灵图（sprite sheet）**。 |
| 🧩 **SVG 转 Canvas 代码** | 生成一个独立的 JS 函数 `drawIcon(ctx, x, y, w, h)`，全是普通 Canvas 调用 —— 运行时不需要任何库。 |
| 📂 **打开方便** | 打开文件、拖进窗口、直接粘贴 SVG 代码（Ctrl/⌘ + V），安装后还能双击 `.svg` 文件打开。 |
| 🌗 **浅色 / 深色**，**中文 / English** | 工具栏随时切换。 |
| 🔒 **离线、隐私** | 全部在你自己电脑上运行，不上传任何东西。 |

<p align="center">
  <img src="docs/screenshot-dark.png" alt="深色模式下的差异视图" width="440">
  <img src="docs/screenshot-code.png" alt="生成的 Canvas 2D 代码" width="440">
</p>

## 下载

到 **[Releases](https://github.com/pitilessrome-spec/svg2canvas/releases/latest)** 下载最新安装包：

| 系统 | 文件 |
|---|---|
| macOS（M 系列芯片 + Intel 通用） | `SVG2Canvas-x.y.z-mac-universal.dmg` |
| Windows 10/11（安装版） | `SVG2Canvas-Setup-x.y.z-x64.exe`（ARM 电脑用 `-arm64`） |
| Windows（免安装绿色版） | `SVG2Canvas-Portable-x.y.z.exe` |
| Linux | `SVG2Canvas-x.y.z-linux-x86_64.AppImage` |

> **macOS 第一次打开：** 这是开源软件，没有经过苹果公证。如果提示"无法打开"，请**右键点应用 → 打开 → 打开**，只需要一次。如果提示"已损坏"，在终端运行 `xattr -cr /Applications/SVG2Canvas.app`。
>
> **Windows 第一次打开：** 如果出现 SmartScreen 提示，点**更多信息 → 仍要运行**。

## 当作代码库使用

渲染器只有一个文件：[`lib/svgcanvas.js`](lib/svgcanvas.js)。直接复制到你的项目里，或者从 CDN 引入：

```js
import { drawSVG, svgInfo } from 'https://cdn.jsdelivr.net/gh/pitilessrome-spec/svg2canvas@v1.0.0/lib/svgcanvas.js';

const svg = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#6366f1"/></svg>';
const ctx = canvas.getContext('2d');

drawSVG(ctx, svg, 0, 0, 128, 128);            // 画到 x, y, 宽, 高 这个框里
drawSVG(ctx, svg, 0, 0, 128, 128, { t: 0.5 }); // 动画 SVG 第 0.5 秒的画面
```

### API

#### `drawSVG(ctx, svg, x = 0, y = 0, width?, height?, options?)`

把 `svg`（SVG 代码字符串，或者 `svgDoc` 解析好的文档）画到指定框里，效果像 `<img>` 加 `object-fit`。宽高不填就用 SVG 自己的尺寸。

| 选项 | 说明 |
|---|---|
| `t` | SMIL 动画的时间（秒）。不填就是静态画面。 |
| `fit` | `'meet'`（默认，完整显示）、`'slice'`（铺满并裁切）、`'fill'`（拉伸）。 |
| `align` | `preserveAspectRatio` 对齐方式，例如 `'xMinYMid'`。 |
| `color` | `currentColor` 用的颜色。 |
| `alpha` | 整体透明度，0–1。 |
| `fontFamily` | `<text>` 的备用字体。 |
| `images` | `{ href: 图片对象 }` —— 给 `<image>` 元素用的已加载图片。 |
| `loadImage(href)` | `images` 里没有的 `<image>` 会调用它；返回可绘制的图片（返回 `null` 就跳过）。 |

#### `svgInfo(svg)` → `{ width, height, viewBox, animated, duration }`

#### `svgDoc(svg)` → 解析后的文档

解析一次、反复绘制 —— 每帧都要画的东西请用它。

#### `svgToCanvasCode(svg, { name, precision, t, es })` —— 在 `lib/codegen.js` 里

返回一个独立函数 `name(ctx, x, y, w, h)` 的源代码，用纯 Canvas 2D 调用画出这张 SVG。

### 示例

- [`examples/browser.html`](examples/browser.html) —— 画到网页 canvas 上（高清屏也清晰）。
- [`examples/worker.js`](examples/worker.js) —— 在 Web Worker 里用 `OffscreenCanvas` 渲染。
- [`examples/node-render.mjs`](examples/node-render.mjs) —— 在 Node.js 里把 SVG 转成 PNG。
- [`examples/minigame.js`](examples/minigame.js) —— 在小游戏里画 SVG，并缓存到离屏 canvas。

### 性能建议

解析和路径计算都在 JavaScript 里完成。每帧都要画的东西，**先把 SVG 画到一张离屏 canvas 上，之后用 `drawImage` 贴这张图** —— 和画 PNG 一样快，缩放变化时再按新尺寸重画一次就行。

## 支持哪些内容

- **元素：** `svg`（可嵌套）、`g`、`path`（全部指令，包括圆弧）、`rect`（圆角）、`circle`、`ellipse`、`line`、`polyline`、`polygon`、`text` / `tspan`、`use` / `symbol`、`image`、`defs`、`clipPath`
- **绘制：** 填充、描边、透明度、fill-/stroke-opacity、fill-rule、虚线和偏移、线帽、拐角、miter limit、`currentColor`
- **渐变：** 线性和径向，`objectBoundingBox` 和 `userSpaceOnUse`，`gradientTransform`，`href` 继承
- **变换：** matrix、translate、scale、rotate、skewX、skewY
- **样式：** `style=""` 属性，以及 `<style>` 里的 `.class`、`#id`、标签选择器
- **布局：** `viewBox`、`preserveAspectRatio`（meet / slice / none + 对齐）
- **动画：** SMIL `animate`、`animateTransform`、`set`（values、keyTimes、from/to、discrete 模式、repeat、freeze）
- **滤镜：** `feGaussianBlur`（需要 `ctx.filter` 支持）；噪点之类的生成型滤镜会被跳过

暂不支持：mask（蒙版）、pattern（图案填充）、marker（箭头标记）、`textPath`、CSS 动画、复杂 CSS 选择器。需要的话，带一个示例 SVG 提 issue。

## 从源码构建

```bash
git clone https://github.com/pitilessrome-spec/svg2canvas.git
cd svg2canvas
npm install
npm start            # 运行桌面工具
npm test             # 运行测试
npm run dist:mac     # 或 dist:win / dist:linux —— 安装包输出到 release/
```

不装 Electron 也能用：用任意静态服务器打开这个文件夹（例如 `npx serve .`），然后访问 `/app/index.html`，在现代浏览器里就能运行。

推送 `v1.2.0` 这样的标签，GitHub Actions 会自动打包三个系统的安装包并发布到 Release。

## 参与贡献

最有帮助的是：附上一个渲染结果不一样的小 SVG 来报 bug —— 用**差异**视图一眼就能看出哪里不对。欢迎提交 Pull Request。

## 协议

[MIT](LICENSE) © 2026 Qomo Games。个人和商业用途都免费。

如果这个工具帮你省了时间，在 GitHub 点个 ⭐ 能让更多人发现它。
