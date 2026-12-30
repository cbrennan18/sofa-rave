const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('judge', {
  load: () => ipcRenderer.invoke('load'),
  save: (judged) => ipcRenderer.invoke('save', judged),
});
