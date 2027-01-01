const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'file:') {
  contextBridge.exposeInMainWorld('servers', {
    read: () => ipcRenderer.invoke('settings:read'),
    save: (typed) => ipcRenderer.invoke('settings:save', typed),
  });
}
