const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('sofa', {
  requestRestart: () => ipcRenderer.send('restart-capture'),
});
