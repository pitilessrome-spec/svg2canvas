// Safe bridge between the page and the main process (no Node in the page).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  openFiles: () => ipcRenderer.invoke('open-files'),
  saveFile: (name, bytes) => ipcRenderer.invoke('save-file', name, bytes),
  pickFolder: () => ipcRenderer.invoke('pick-folder'),
  writeFile: (dir, name, bytes) => ipcRenderer.invoke('write-file', dir, name, bytes),
  onOpenFiles: (cb) => ipcRenderer.on('open-files', (_, files) => cb(files)),
});
