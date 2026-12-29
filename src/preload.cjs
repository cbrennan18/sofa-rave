const { contextBridge, ipcRenderer } = require('electron');

const argument = (name) =>
  process.argv.find((arg) => arg.startsWith(`--sofa-${name}=`))?.split('=')[1];

contextBridge.exposeInMainWorld('sofa', {
  tv: argument('tv') === '1',
  silenceSeconds: Number(argument('silence')) || undefined, // dev only
  requestRestart: (reason) => ipcRenderer.send('restart-capture', reason),
  toggleFullscreen: () => ipcRenderer.send('toggle-fullscreen'),
  status: () => ipcRenderer.invoke('status'),
});
