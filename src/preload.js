'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('hub', {
  getState: () => ipcRenderer.invoke('hub:getState'),
  login: (password) => ipcRenderer.invoke('hub:login', password),
  refresh: () => ipcRenderer.invoke('hub:refresh'),
  install: (id, asset, version) => ipcRenderer.invoke('hub:install', id, asset, version),
  cancel: (id) => ipcRenderer.invoke('hub:cancel', id),
  open: (url) => ipcRenderer.invoke('hub:open', url),
  openDownloads: () => ipcRenderer.invoke('hub:openDownloads'),
  getPrefs: () => ipcRenderer.invoke('hub:getPrefs'),
  setPrefs: (p) => ipcRenderer.invoke('hub:setPrefs', p),
  checkSelfUpdate: () => ipcRenderer.invoke('hub:checkSelfUpdate'),
  downloadSelfUpdate: () => ipcRenderer.invoke('hub:downloadSelfUpdate'),
  installSelfUpdate: () => ipcRenderer.invoke('hub:installSelfUpdate'),
  onProgress: (cb) => ipcRenderer.on('hub:progress', (_e, d) => cb(d)),
  onSelfUpdate: (cb) => ipcRenderer.on('hub:selfUpdate', (_e, d) => cb(d)),
});
