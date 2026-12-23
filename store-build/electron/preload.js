// The one thing the game may ask of the computer: save a screenshot (see 'shot' in main.js)
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('dustroadShots', { save: (name, data) => ipcRenderer.invoke('shot', name, data) });
