const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hanger', {
  setIgnoreMouse: (ignore) => ipcRenderer.send('ignore-mouse', ignore),
  onToggle: (fn) => ipcRenderer.on('toggle', () => fn())
});
