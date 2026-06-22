'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('loRain', {
  onConfig: (cb) => {
    ipcRenderer.on('config', (_e, cfg) => cb(cfg));
  },
  onLayout: (cb) => {
    ipcRenderer.on('layout', (_e, layout) => cb(layout));
  },
  getConfig: () => ipcRenderer.invoke('get-config'),
  setConfig: (partial) => ipcRenderer.send('set-config', partial)
});
