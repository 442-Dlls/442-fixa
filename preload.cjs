const {contextBridge,ipcRenderer} = require('electron');
contextBridge.exposeInMainWorld('desktop', {
  get: () => ipcRenderer.invoke('get-state'),
  save: config => ipcRenderer.invoke('save-config', config),
  shortcut: key => ipcRenderer.invoke('set-shortcut',key),
  diagnostics:()=>ipcRenderer.invoke('diagnostics'),
  hide: () => ipcRenderer.send('hide-panel'),
  quit: () => ipcRenderer.send('quit-app'),
  compare:()=>ipcRenderer.invoke('compare-overlay'),
  test: () => ipcRenderer.invoke('test-overlay'),
  recover: () => ipcRenderer.invoke('recover-crosshair'),
  image: () => ipcRenderer.invoke('select-banner'),
  copy: text => ipcRenderer.invoke('copy-config',text),
  export: text => ipcRenderer.invoke('export-config',text),
  onState: callback => { const fn=(_,data)=>callback(data); ipcRenderer.on('state',fn); return ()=>ipcRenderer.removeListener('state',fn); }
});
