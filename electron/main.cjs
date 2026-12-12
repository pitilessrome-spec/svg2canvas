// SVG2Canvas — Electron main process: window, app:// protocol, native open/save dialogs, file associations.
const { app, BrowserWindow, protocol, ipcMain, dialog, Menu, shell, net } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

const ROOT = path.join(__dirname, '..');
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

let win = null; const pending = [];
const readSvg = (p) => { try { return { name: path.basename(p), text: fs.readFileSync(p, 'utf8') }; } catch { return null; } };
const svgArgs = (argv) => argv.filter((a) => /\.svg$/i.test(a) && fs.existsSync(a));
function sendFiles(paths) {
  const got = paths.map(readSvg).filter(Boolean); if (!got.length) return;
  if (win && !win.webContents.isLoading()) win.webContents.send('open-files', got); else pending.push(...got);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1280, height: 820, minWidth: 900, minHeight: 600, show: false, backgroundColor: '#f4f5f8',
    title: 'SVG2Canvas', titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    icon: path.join(ROOT, 'build', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true },
  });
  win.loadURL('app://local/app/index.html');
  win.once('ready-to-show', () => win.show());
  win.webContents.on('did-finish-load', () => { if (pending.length) win.webContents.send('open-files', pending.splice(0)); });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
}

function menu() {
  const isMac = process.platform === 'darwin';
  const tpl = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { label: 'File', submenu: [
      { label: 'Open SVG…', accelerator: 'CmdOrCtrl+O', click: async () => { const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'SVG', extensions: ['svg'] }] }); if (!r.canceled) sendFiles(r.filePaths); } },
      { type: 'separator' }, isMac ? { role: 'close' } : { role: 'quit' },
    ] },
    { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
    { role: 'help', submenu: [{ label: 'GitHub', click: () => shell.openExternal('https://github.com/pitilessrome-spec/svg2canvas') }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(tpl));
}

// one window only; a second launch (e.g. double-clicking another .svg) hands its files to the first
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_, argv) => { sendFiles(svgArgs(argv)); if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.on('open-file', (e, p) => { e.preventDefault(); sendFiles([p]); }); // macOS
  app.whenReady().then(() => {
    protocol.handle('app', (req) => {
      const u = new URL(req.url), p = path.normalize(path.join(ROOT, decodeURIComponent(u.pathname)));
      if (!p.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
      return net.fetch(pathToFileURL(p).toString());
    });
    ipcMain.handle('open-files', async () => {
      const r = await dialog.showOpenDialog(win, { properties: ['openFile', 'multiSelections'], filters: [{ name: 'SVG', extensions: ['svg'] }] });
      return r.canceled ? [] : r.filePaths.map(readSvg).filter(Boolean);
    });
    ipcMain.handle('save-file', async (_, name, bytes) => {
      const r = await dialog.showSaveDialog(win, { defaultPath: name });
      if (r.canceled || !r.filePath) return null; fs.writeFileSync(r.filePath, Buffer.from(bytes)); return r.filePath;
    });
    ipcMain.handle('pick-folder', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? null : r.filePaths[0]; });
    ipcMain.handle('write-file', async (_, dir, name, bytes) => { const p = path.join(dir, path.basename(name)); fs.writeFileSync(p, Buffer.from(bytes)); return p; });
    menu(); createWindow();
    sendFiles(svgArgs(process.argv)); // Windows / Linux: files passed on the command line
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
