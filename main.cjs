const {app,BrowserWindow,ipcMain,globalShortcut,screen,Tray,Menu,nativeImage,dialog,clipboard} = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const {spawn} = require('node:child_process');
const C = require('./src/config.js');
const os=require('node:os');
const {createPresenceTracker,shouldShowOverlay}=require('./overlay-presence.cjs');
app.setName('442 fixa');
if(process.platform==='win32')app.setAppUserModelId('br.fixa442.desktop');
if(!app.isPackaged && process.env.FIXA_TEST_DATA) app.setPath('userData',process.env.FIXA_TEST_DATA);
const gotLock = app.requestSingleInstanceLock();
let panel, overlay, tray, monitor, timer, config, configPath, saveTimer;
let connection = {running:false,active:false,error:false};
let shortcut = false, testUntil = 0, saveError = false, closing = false;
let compareUntil=0;
let recovering=false;
let registeredKey=null;
let monitorUpdated=0;
let monitorConfirmed=false;
const presence=createPresenceTracker();
let monitorRetry;
let monitorRestarting=false;
let overlayLoading;
let overlayRetryAt=0;
let overlayUnresponsiveAt=0;
let overlayRaisedAt=0;
let stopUpdater;
let updateStatus='Atualizações automáticas';
if (!gotLock) app.quit();
function displays() { return screen.getAllDisplays().map((d,i)=>({id:String(d.id),name:d.label || `Monitor ${i+1}`,primary:d.id === screen.getPrimaryDisplay().id,width:d.bounds.width,height:d.bounds.height,scaleFactor:d.scaleFactor})); }
function selectedDisplay() { return screen.getAllDisplays().find(d=>String(d.id)===config.monitor) || screen.getPrimaryDisplay(); }
function visibleConfig(value){const c=C.normalize(value),display=screen.getAllDisplays().find(d=>String(d.id)===c.monitor)||screen.getPrimaryDisplay();return C.ensureVisible(c,C.renderOptions(c,display.bounds.width,display.bounds.height,display.scaleFactor));}
function state() { return {config,connection,shortcut,saveError,displays:displays(),testing:Date.now()<testUntil,recovering,version:app.getVersion(),system:{platform:process.platform,arch:process.arch,windows:os.release()},detector:'native'}; }
function broadcast() { for(const w of [panel,overlay]) if(w&&!w.isDestroyed()) w.webContents.send('state',state()); }
function persist() {
  try { fs.mkdirSync(path.dirname(configPath),{recursive:true}); fs.writeFileSync(configPath+'.tmp',JSON.stringify(config,null,2)); fs.renameSync(configPath+'.tmp',configPath); saveError=false; }
  catch {saveError=true; broadcast();}
}
function updateOverlay() {
  if(closing || !config) return;
  const now=Date.now();
  const show=shouldShowOverlay(config,connection,now,compareUntil,testUntil);
  if(overlayLoading) return;
  if(!overlay||overlay.isDestroyed()||overlay.webContents.isCrashed()||
      (overlayUnresponsiveAt&&now-overlayUnresponsiveAt>=5000)){
    if(show&&now>=overlayRetryAt)loadOverlay().catch(()=>{});
    return;
  }
  const b=selectedDisplay().bounds;
  const old=overlay.getBounds();
  const boundsChanged=['x','y','width','height'].some(k=>b[k]!==old[k]);
  if(boundsChanged)overlay.setBounds(b);
  if(!show){if(overlay.isVisible())overlay.hide();return;}
  const wasHidden=!overlay.isVisible();
  if(!overlay.isAlwaysOnTop())overlay.setAlwaysOnTop(true,'screen-saver');
  if(wasHidden)overlay.showInactive();
  if((!panel||panel.isDestroyed()||!panel.isFocused())&&(wasHidden||boundsChanged||now-overlayRaisedAt>=1200)){
    overlay.moveTop();
    overlayRaisedAt=now;
  }
}
function showPanel() { if(!panel || panel.isDestroyed()) return; panel.show(); panel.focus(); }
function refreshTray(){
  if(!tray || tray.isDestroyed()) return;
  tray.setContextMenu(Menu.buildFromTemplate([
    {label:'Abrir 442 fixa',click:showPanel},
    {label:'Ativar / desativar mira',click:()=>{config.enabled=!config.enabled;persist();broadcast();updateOverlay();}},
    {type:'separator'},
    {label:updateStatus,enabled:false},
    {label:'Sair',click:()=>app.quit()}
  ]));
}
function setShortcut(key,save=true){
  if(!C.shortcutKeys.includes(key))return{ok:false,error:'Escolha uma tecla da lista.'};
  if(key===registeredKey&&shortcut)return{ok:true};
  let ok=false;
  try{ok=globalShortcut.register(key,()=>{if(panel.isVisible())panel.hide();else showPanel();});}catch{}
  if(!ok)return{ok:false,error:`${key} já está em uso por outro programa. A tecla anterior foi mantida.`};
  if(registeredKey&&registeredKey!==key)globalShortcut.unregister(registeredKey);
  registeredKey=key;shortcut=true;config.shortcutKey=key;
  tray?.setToolTip(`442 fixa · ${key} para abrir`);
  if(save)persist();broadcast();return{ok:true};
}
function makeWindows() {
  const area=screen.getPrimaryDisplay().workArea;
  panel=new BrowserWindow({width:Math.min(1080,area.width-32),height:Math.min(780,area.height-32),minWidth:760,minHeight:580,
    frame:false,transparent:true,backgroundColor:'#00000000',show:false,resizable:true,title:'442 fixa',
    icon:path.join(__dirname,'assets/icon.ico'),webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true}});
  panel.setAlwaysOnTop(true,'screen-saver');
  panel.loadFile('src/index.html'); panel.once('ready-to-show',showPanel);
  panel.on('close',e=>{if(!closing){e.preventDefault();panel.hide();}});
  protectWindow(panel);
  loadOverlay().catch(()=>{});
  screen.on('display-metrics-changed',()=>{updateOverlay();broadcast();});
  screen.on('display-added',()=>broadcast());screen.on('display-removed',()=>{updateOverlay();broadcast();});
}
function protectWindow(window){
  window.webContents.setWindowOpenHandler(()=>({action:'deny'}));
  window.webContents.on('will-navigate',e=>e.preventDefault());
}
function loadOverlay(){
  if(overlayLoading)return overlayLoading;
  if(overlay&&!overlay.isDestroyed())overlay.destroy();
  overlayRetryAt=Date.now()+1500;
  overlayUnresponsiveAt=0;
  overlayRaisedAt=0;
  overlay=new BrowserWindow({...selectedDisplay().bounds,frame:false,transparent:true,backgroundColor:'#00000000',
    show:false,skipTaskbar:true,focusable:false,resizable:false,hasShadow:false,
    webPreferences:{preload:path.join(__dirname,'preload.cjs'),contextIsolation:true,nodeIntegration:false,sandbox:true,backgroundThrottling:false}});
  overlay.setIgnoreMouseEvents(true); overlay.setAlwaysOnTop(true,'screen-saver');
  protectWindow(overlay);
  const win=overlay;
  win.webContents.on('render-process-gone',()=>{if(overlay===win&&!closing)updateOverlay();});
  win.on('unresponsive',()=>{if(overlay===win)overlayUnresponsiveAt=Date.now();});
  win.on('responsive',()=>{if(overlay===win)overlayUnresponsiveAt=0;});
  overlayLoading=win.loadFile('src/overlay.html').then(()=>{
    if(overlay===win&&!win.isDestroyed())broadcast();
  }).catch(error=>{
    if(!win.isDestroyed())win.destroy();
    throw error;
  }).finally(()=>{overlayLoading=null;updateOverlay();});
  return overlayLoading;
}
function publishPresence(next){
  if(next.running===connection.running&&next.active===connection.active&&next.error===connection.error)return;
  connection=next;
  broadcast();
  updateOverlay();
}
function monitorFailed(child){
  if(closing||monitor!==child||monitorRestarting)return;
  monitorRestarting=true;
  monitorConfirmed=false;
  publishPresence(presence.update({error:true},Date.now()));
  if(child.exitCode===null)child.kill();
  monitorRetry=setTimeout(()=>{if(!closing){monitorRestarting=false;startMonitor();}},2000);
}
function startMonitor() {
  monitorUpdated=Date.now();
  monitorConfirmed=false;
  const child=spawn(path.join(__dirname,'native','442-monitor.exe'),[String(process.pid)],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  monitor=child;
  let buffer='';
  let failures=0;
  child.stdout.on('data',chunk=>{
    if(monitor!==child||monitorRestarting)return;
    buffer+=chunk.toString(); const lines=buffer.split(/\r?\n/);buffer=lines.pop();
    for(const line of lines)try{
      const v=JSON.parse(line);
      if(typeof v.running!=='boolean'||typeof v.active!=='boolean'||typeof v.error!=='boolean')continue;
      monitorUpdated=Date.now();monitorConfirmed=!v.error;
      publishPresence(presence.update(v,monitorUpdated));
      failures=v.error?failures+1:0;
      if(failures>=3){monitorFailed(child);break;}
    }catch{}
  });
  child.on('error',()=>monitorFailed(child));
  child.once('exit',()=>monitorFailed(child));
}
app.whenReady().then(()=>{
  configPath=path.join(app.getPath('userData'),'settings.json');
  try {config=C.normalize(JSON.parse(fs.readFileSync(configPath,'utf8')));}catch{config=C.normalize();}
  config=visibleConfig(config).config;
  makeWindows();
  tray=new Tray(nativeImage.createFromPath(path.join(__dirname,'assets/icon.png')));
  tray.setToolTip(`442 fixa · ${config.shortcutKey} para abrir`);
  refreshTray();
  tray.on('double-click',showPanel);
  setShortcut(config.shortcutKey,false);
  startMonitor();
  timer=setInterval(()=>{
    const now=Date.now();
    if(monitor&&!monitorRestarting&&now-monitorUpdated>6000)monitorFailed(monitor);
    publishPresence(presence.read(now));
    if(compareUntil&&now>=compareUntil)compareUntil=0;
    if(testUntil&&now>=testUntil){testUntil=0;recovering=false;broadcast();}
    updateOverlay();
  },300);
  if(app.isPackaged && process.platform==='win32'){
    const {autoUpdater}=require('electron-updater');
    const {startUpdater}=require('./updater.cjs');
    stopUpdater=startUpdater({
      updater:autoUpdater,
      canRestart:()=>monitorConfirmed&&!connection.error&&!connection.running&&!connection.active&&Date.now()-monitorUpdated<6000,
      saveSettings:()=>{clearTimeout(saveTimer);persist();return !saveError;},
      onStatus:value=>{updateStatus=value;refreshTray();}
    });
  }
});
app.on('second-instance',showPanel);
app.on('before-quit',()=>{closing=true;stopUpdater?.();clearTimeout(saveTimer);clearTimeout(monitorRetry);if(config)persist();if(monitor)monitor.kill();clearInterval(timer);globalShortcut.unregisterAll();});
ipcMain.handle('get-state',()=>state());
ipcMain.handle('save-config',(_,value)=>{
  const previousMode=config.overlayMode;
  const key=config.shortcutKey;
  config=C.normalize(value);
  config.shortcutKey=key;
  if(config.overlayMode==='native'&&previousMode!=='native'){
    compareUntil=0;
    testUntil=0;
    recovering=false;
  }
  clearTimeout(saveTimer);
  saveTimer=setTimeout(persist,250);
  updateOverlay();
  broadcast();
  return !saveError;
});
ipcMain.handle('set-shortcut',(_,key)=>setShortcut(key));
ipcMain.on('hide-panel',()=>panel.hide());
ipcMain.on('quit-app',()=>app.quit());
ipcMain.handle('compare-overlay',()=>{testUntil=0;recovering=false;compareUntil=Date.now()+8000;panel.hide();updateOverlay();broadcast();return true;});
ipcMain.handle('test-overlay',()=>{testUntil=Date.now()+8000;recovering=false;panel.hide();updateOverlay();broadcast();return true;});
ipcMain.handle('recover-crosshair',async()=>{
  if(config.overlayMode==='native'){
    const display=selectedDisplay();
    const options=C.renderOptions(config,display.bounds.width,display.bounds.height,display.scaleFactor);
    clipboard.writeText(C.nativeRecoveryCommand(config,options));
    return {mode:'native'};
  }
  try{
    await loadOverlay();
  }catch{
    return {error:'Não foi possível reiniciar a mira.'};
  }
  config.enabled=true;
  persist();
  compareUntil=0;
  testUntil=Date.now()+15000;
  recovering=true;
  broadcast();
  panel.hide();
  updateOverlay();
  return {mode:'overlay'};
});
ipcMain.handle('copy-config',(_,text)=>{clipboard.writeText(String(text).slice(0,50000));return true;});
ipcMain.handle('export-config',async(_,text)=>{
  const profile=String(text).trim().startsWith('{');
  const result=await dialog.showSaveDialog(panel,{defaultPath:profile?'minha-mira.442.json':'442-fixa.cfg',filters:[{name:profile?'Perfil 442 completo':'Configuração CS:GO',extensions:profile?['json']:['cfg']}]});
  if(result.canceled)return {canceled:true};
  try {fs.writeFileSync(result.filePath,String(text).slice(0,50000),'utf8');return {ok:true};}catch{return {error:'Não foi possível salvar o arquivo.'};}
});
ipcMain.handle('diagnostics',async()=>{
  const report={version:app.getVersion(),platform:process.platform,arch:process.arch,windows:os.release(),electron:process.versions.electron,connection,detector:'native',secondsSinceMonitorMessage:Math.round((Date.now()-monitorUpdated)/1000),shortcutRegistered:shortcut,saveError,displays:displays(),overlay:overlay?.getBounds(),overlayVisible:overlay?.isVisible(),settings:{enabled:config.enabled,overlayMode:config.overlayMode,designMode:config.designMode,monitor:config.monitor,gameWidth:config.gameWidth,gameHeight:config.gameHeight}};
  const result=await dialog.showSaveDialog(panel,{defaultPath:'442-diagnostico.json',filters:[{name:'Diagnóstico',extensions:['json']}]});
  if(result.canceled)return{canceled:true};try{fs.writeFileSync(result.filePath,JSON.stringify(report,null,2));return{ok:true};}catch{return{error:'Não foi possível salvar o diagnóstico.'};}
});
ipcMain.handle('select-banner',async()=>{
  const result=await dialog.showOpenDialog(panel,{properties:['openFile'],filters:[{name:'Imagem',extensions:['png','jpg','jpeg','webp']}]});
  if(result.canceled)return null;
  const file=result.filePaths[0];
  if(fs.statSync(file).size>8*1024*1024) return {error:'Escolha uma imagem de até 8 MB.'};
  const ext=path.extname(file).slice(1).toLowerCase(),mime=ext==='jpg'?'jpeg':ext;
  const img=nativeImage.createFromPath(file);
  if(img.isEmpty())return {error:'Não foi possível abrir essa imagem.'};
  const dimensions=img.getSize();
  const resized=dimensions.width>2560?img.resize({width:2560}):img;
  return {data:'data:image/jpeg;base64,'+resized.toJPEG(85).toString('base64')};
});
