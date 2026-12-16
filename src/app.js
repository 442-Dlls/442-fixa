const C = CrosshairConfig;
let config=C.normalize(), runtime={}, activeTab='crosshair', dialogMode='import', toastTimer,previewZoom=1;
let saveTimer,dirty=false,saving=0,saveWaiters=[];
const $=id=>document.getElementById(id);
const icons={
  crosshair:'<circle cx="12" cy="12" r="7"/><path d="M12 2v5m0 10v5M2 12h5m10 0h5"/>',
  sliders:'<path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
  image:'<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8" cy="8" r="1"/><path d="m3 17 5-5 4 4 4-6 5 7"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  keyboard:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 13h.01M10 13h.01M14 13h.01M18 13h.01M8 16h8"/>',
  minus:'<path d="M5 12h14"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',
  reset:'<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',plus:'<path d="M12 4v16M4 12h16"/>',
  ruler:'<path d="m3 16 13-13 5 5L8 21Z"/><path d="m13 6 3 3m-6 0 2 2m-5 1 3 3"/>',
  move:'<path d="M12 3v18M3 12h18m-12-6 3-3 3 3m-6 12 3 3 3-3M6 9l-3 3 3 3m12-6 3 3-3 3"/>',
  arrow:'<path d="M5 12h14m-5-5 5 5-5 5"/>',upload:'<path d="M12 16V3m-4 4 4-4 4 4M4 16v5h16v-5"/>',
  download:'<path d="M12 3v13m-4-4 4 4 4-4M4 16v5h16v-5"/>',layers:'<path d="m12 3 10 5-10 5L2 8Zm-10 9 10 5 10-5M2 16l10 5 10-5"/>'
};
function icon(name){return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name]||icons.crosshair}</svg>`;}
function hydrateIcons(){document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));}
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3500);}
function slider(container,key,label,min,max,step){
  const row=document.createElement('div');row.className='slider-row';
  row.innerHTML=`<label for="range-${container}-${key}">${label}</label><input id="range-${container}-${key}" type="range" min="${min}" max="${max}" step="${step}" data-bind="${key}" aria-label="${label}"><input type="number" min="${min}" max="${max}" step="${step}" data-bind="${key}" aria-label="${label} — valor">`;
  $(container).appendChild(row);
}
slider('dimension-controls','size','Tamanho',-5,30,.25);
slider('dimension-controls','thickness','Espessura',0,10,.25);
slider('dimension-controls','gap','Abertura',-20,30,.5);
slider('appearance-controls','alpha','Opacidade',0,255,1);
slider('point-controls','dotWidth','Largura do ponto',.5,50,.25);
slider('point-controls','dotHeight','Altura do ponto',.5,50,.25);
slider('point-controls','ringWidth','Borda do anel',.25,12,.25);
slider('cross-controls','armLengthX','Braços horizontais',.5,60,.25);
slider('cross-controls','armLengthY','Braços verticais',.5,60,.25);
slider('cross-controls','armWidth','Espessura da cruz',.5,15,.25);
slider('cross-controls','gapX','Abertura horizontal',-20,50,.25);
slider('cross-controls','gapY','Abertura vertical',-20,50,.25);
slider('shared-custom-controls','rotation','Rotação',-180,180,1);
slider('finish-controls','alpha','Opacidade',0,255,1);
slider('finish-controls','roundness','Pontas arredondadas',0,100,1);
slider('finish-controls','outlineThickness','Espessura do contorno',0,6,.25);
document.querySelectorAll('[data-bind="alpha"][type="number"]').forEach(el=>{el.max='100';el.setAttribute('aria-label','Opacidade em porcentagem');});
document.querySelector('[data-bind="alpha"][type="number"]').setAttribute('aria-label','Opacidade em porcentagem');
slider('visual-controls','panelOpacity','Opacidade do painel',35,100,1);
slider('banner-controls','bannerDim','Escurecimento',0,100,1);
C.shortcutKeys.forEach(key=>$('shortcut-select').add(new Option(key,key)));
$('shortcut-select').addEventListener('change',async e=>{
  const control=e.target;control.disabled=true;$('shortcut-error').textContent='';
  try{const result=await window.desktop.shortcut(control.value);
    if(!result.ok){$('shortcut-error').textContent=result.error;control.value=config.shortcutKey;}
    else{toast(`Tecla ${control.value} salva para abrir e ocultar o painel.`);}
  }catch{$('shortcut-error').textContent='Não foi possível alterar a tecla. Tente novamente.';control.value=config.shortcutKey;}
  finally{control.disabled=false;}
});
const colors=['#ff7878','#ffb66a','#ffe07b','#7de2ac','#6fdde1','#77afff','#b69bff','#ffffff'];
colors.forEach(color=>{const b=document.createElement('button');b.className='swatch';b.style.setProperty('--swatch',color);b.dataset.color=color;b.setAttribute('aria-label','Cor '+color);b.addEventListener('click',()=>{config.color=color;changed();});$('swatches').appendChild(b);});
const custom=document.createElement('label');custom.className='custom-color';custom.title='Escolher outra cor';custom.innerHTML='<input id="custom-color" type="color" aria-label="Escolher cor personalizada" data-bind="color">';$('swatches').appendChild(custom);
const presets=[
  {name:'442 original',desc:'Equilíbrio em violeta',color:'#b69bff',type:'cross',size:4,thickness:1,gap:3,dot:false,outline:false},
  {name:'Ponto preciso',desc:'Só o essencial',color:'#ffffff',type:'dot',size:0,thickness:1.5,gap:0,dot:true,outline:true},
  {name:'Clássica',desc:'Verde, sempre visível',color:'#7de2ac',type:'cross',size:5,thickness:1,gap:1,dot:false,outline:true},
  {name:'Compacta',desc:'Pequena e discreta',color:'#6fdde1',type:'cross',size:2,thickness:.75,gap:-1,dot:false,outline:true},
  {name:'Foco central',desc:'Cruz com ponto',color:'#ffb66a',type:'cross',size:3,thickness:1,gap:4,dot:true,outline:false},
  {name:'Branca clean',desc:'Contraste sem distração',color:'#ffffff',type:'cross',size:3.5,thickness:.75,gap:1,dot:false,outline:true}
];
presets.forEach((preset,i)=>{const b=document.createElement('button');b.className='preset-card';b.innerHTML=`<div class="preset-thumb">${C.svg({...C.defaults,...preset},true)}</div><div class="preset-info"><div><strong>${preset.name}</strong><small>${preset.desc}</small></div><span>↗</span></div>`;b.addEventListener('click',()=>{Object.assign(config,preset,{designMode:'custom',armLengthX:preset.size*2||8,armLengthY:preset.size*2||8,armWidth:preset.thickness*2,gapX:preset.gap,gapY:preset.gap,dotWidth:preset.thickness*2,dotHeight:preset.thickness*2,rotation:0,roundness:0,armTop:true,armBottom:true,armLeft:true,armRight:true,alpha:255,outlineThickness:1,extras:{}});config=C.normalize(config);changed();toast('Preset “'+preset.name+'” aplicado.');});$('preset-grid').appendChild(b);});
function renderPreview(){
  const preview=$('crosshair-preview');
  const displays=runtime.displays||[],monitor=displays.find(d=>d.id===config.monitor)||displays.find(d=>d.primary);
  const options=C.renderOptions(config,monitor?.width||screen.width,monitor?.height||screen.height,monitor?.scaleFactor||devicePixelRatio);
  options.pixelRatio=devicePixelRatio;
  preview.innerHTML=config.enabled?C.svg(config,true,options):'';
  if(previewZoom!==1&&preview.firstElementChild){preview.firstElementChild.style.transform=`scale(${previewZoom})`;preview.firstElementChild.style.transformOrigin='center';}
  const safe=C.ensureVisible(config,options);
  $('visibility-note').textContent='O código gera opacidade zero ou nenhum segmento nesta resolução. Os valores foram preservados; confira a ampliação e a resolução.';
  $('visibility-note').hidden=config.designMode!=='legacy'||C.geometry(config,options).rects.some(r=>r.alpha>0);
}
new ResizeObserver(renderPreview).observe($('preview-scene'));
function render(){
  const free=config.designMode==='custom';
  $('custom-editor').hidden=!free;$('legacy-editor').hidden=free;$('design-mode').value=config.designMode;
  $('mode-title').textContent=free?'Editor livre':'Código CS:GO preservado';
  $('mode-description').textContent=free?'Ponto redondo, oval, anel ou cruz. Ajustes em pixels.':'Tamanho, alfa e divisão originais. Nenhum ajuste automático no código.';
  document.querySelector('[data-bind="roundness"]').closest('.slider-row').hidden=config.type!=='cross';
  document.querySelector('[data-bind="dot"]').closest('label').hidden=free&&config.type!=='cross';
  $('point-controls').hidden=config.type==='cross'&&!config.dot;
  $('cross-controls').hidden=config.type!=='cross';$('arm-switches').hidden=config.type!=='cross';
  document.querySelectorAll('[data-bind="ringWidth"]').forEach(el=>el.closest('.slider-row').hidden=config.type!=='ring');
  $('export-tip').textContent=free?'Exporte em Perfil 442 para manter ovais, anéis e braços personalizados.':'Importação preservada. A aparência também depende da resolução usada no FiveM.';
  document.querySelector('[data-type="ring"]').hidden=!free;
  document.querySelectorAll('[data-bind]').forEach(input=>{
    const key=input.dataset.bind;
    if(['size','thickness','gap','outlineThickness'].includes(key)){
      input.min=Math.min(Number(input.dataset.baseMin??input.min),config[key]);
      input.max=Math.max(Number(input.dataset.baseMax??input.max),config[key]);
    }
    if(document.activeElement!==input || input.type==='range') {
      if(input.type==='checkbox')input.checked=config[key];else input.value=(key==='alpha'&&input.type==='number')?Math.round(config[key]/255*100):config[key];
    }
    if(input.type==='range'){input.style.setProperty('--progress',((config[key]-Number(input.min))/(Number(input.max)-Number(input.min))*100)+'%');if(key==='alpha')input.setAttribute('aria-valuetext',Math.round(config.alpha/255*100)+'%');}
  });
  document.querySelectorAll('[data-type]').forEach(b=>{const selected=b.dataset.type===config.type;b.classList.toggle('active',selected);b.setAttribute('aria-pressed',selected);});
  document.querySelectorAll('[data-color]').forEach(b=>{const selected=b.dataset.color===config.color.toLowerCase();b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected);});
  document.querySelectorAll('button[data-banner]').forEach(b=>{const selected=b.dataset.banner===config.banner;b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',selected);});
  renderPreview();
  $('hex-value').textContent=config.color.toUpperCase();
  $('shell').style.setProperty('--panel-alpha',config.panelOpacity/100);
  $('shell').style.setProperty('--card-alpha',Math.max(.45,config.panelOpacity/100-.05));
  $('shell').style.setProperty('--banner-dim',config.bannerDim/100);
  $('shell').dataset.banner=config.banner;
  if(config.banner==='custom'&&config.bannerImage)$('shell').style.setProperty('--wallpaper',`url("${config.bannerImage}")`);
  else $('shell').style.removeProperty('--wallpaper');
  $('upload-note').textContent=config.banner==='custom'?'Seu banner personalizado está ativo.':'A imagem fica salva apenas neste dispositivo.';
  const style=$('crosshair-style'),styleValue=config.extras.cl_crosshairstyle??'4';
  if(!Array.from(style.options).some(o=>o.value===styleValue))style.add(new Option('Estilo '+styleValue,styleValue));
  style.value=styleValue;
  $('use-alpha').checked=!/^(false|0)$/i.test(config.extras.cl_crosshairusealpha??'true');
  $('t-style').checked=/^(true|1)$/i.test(config.extras.cl_crosshair_t??'false');
  $('footer-status').textContent=config.enabled?'Alterações aplicadas em tempo real':'Mira desativada';
  $('import-notice').textContent=C.importWarnings(config).join(' ');
  $('import-notice').hidden=!config.incompleteCommands.length;
}
function changed(){config=C.normalize(config);render();dirty=true;clearTimeout(saveTimer);return new Promise(resolve=>{saveWaiters.push(resolve);saveTimer=setTimeout(async()=>{const snapshot=C.normalize(config);dirty=false;saving++;try{const ok=await window.desktop.save(snapshot);$('saved-status').textContent=ok?'Salvo neste dispositivo':'Erro ao salvar configurações';}catch{toast('Não foi possível salvar suas configurações.');}finally{saving--;if(!dirty&&!saving){const waiting=saveWaiters.splice(0);waiting.forEach(done=>done());}}},70);});}
document.querySelectorAll('[data-bind]').forEach(input=>{
  if(input.min!==undefined){input.dataset.baseMin=input.min;input.dataset.baseMax=input.max;}
  input.addEventListener('input',()=>{
    if(input.type==='number' && (input.value===''||input.value==='-'))return;
    const key=input.dataset.bind;config[key]=input.type==='checkbox'?input.checked:(input.type==='color'?input.value:(key==='alpha'&&input.type==='number'?Math.round(Number(input.value)*2.55):Number(input.value)));
    config.incompleteCommands=config.incompleteCommands.filter(command=>C.fieldForCommand(command)!==key);
    changed();
  });
  input.addEventListener('change',()=>{config=C.normalize(config);input.value=input.dataset.bind==='alpha'&&input.type==='number'?Math.round(config.alpha/255*100):config[input.dataset.bind];render();});
});
document.querySelectorAll('[data-type]').forEach(b=>b.addEventListener('click',()=>{config.type=b.dataset.type;changed();}));
$('design-mode').addEventListener('change',e=>{config.designMode=e.target.value;if(config.designMode==='legacy'&&config.type==='ring')config.type='dot';changed();});
$('overlay-mode').addEventListener('change',e=>{
  config.overlayMode=e.target.value;
  $('recovery-status').textContent='';
  renderOverlayMode();
  changed();
});
function renderOverlayMode(){
  const native=config.overlayMode==='native';
  $('overlay-mode').value=config.overlayMode;
  $('recovery-help').textContent=native
    ?'O FiveM desenha a mira em tela cheia exclusiva. Formas do editor livre são aproximadas.'
    :'Reinicia a sobreposição e força a exibição no monitor selecionado por 15 segundos.';
  $('compare-overlay').hidden=native;
  $('compare-help').hidden=native;
}
$('recover-crosshair').addEventListener('click',async()=>{
  const button=$('recover-crosshair');
  const status=$('recovery-status');
  button.disabled=true;
  status.textContent='';
  try{
    if(dirty||saving)await changed();
    const result=await window.desktop.recover();
    if(result.error)status.textContent=result.error;
    else if(result.mode==='native')status.textContent='Comando copiado. No FiveM, pressione F8, cole com Ctrl+V e aperte Enter.';
    else status.textContent='Sobreposição reiniciada. A mira foi ativada e o teste dura 15 segundos.';
  }catch{
    status.textContent='Não foi possível recuperar a mira. Tente novamente.';
  }finally{
    button.disabled=false;
  }
});
$('save-diagnostics').addEventListener('click',async()=>{const r=await window.desktop.diagnostics();if(r.ok)toast('Diagnóstico salvo.');else if(r.error)toast(r.error);});
document.querySelectorAll('button[data-banner]').forEach(b=>b.addEventListener('click',()=>{config.banner=b.dataset.banner;changed();}));
const tabs={crosshair:['01','Precisão começa aqui.','Uma mira sua. Em cada detalhe.'],visuals:['02','Menos ruído. Mais foco.','O seu painel na medida certa.'],banner:['03','O cenário é seu.','Sua identidade, em primeiro plano.'],presets:['04','Encontre o seu estilo.','Escolha, ajuste e faça sua assinatura.']};
function setTab(tab){activeTab=tab;document.querySelectorAll('.page').forEach(p=>p.hidden=p.id!=='page-'+tab);document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('active',b.dataset.tab===tab);b.setAttribute('aria-current',b.dataset.tab===tab?'page':'false');});const data=tabs[tab];$('section-number').textContent=data[0];$('page-title').textContent=data[1];$('page-subtitle').textContent=data[2];document.querySelector('main').scrollTo(0,0);}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>setTab(b.dataset.tab)));
$('reset-crosshair').addEventListener('click',()=>{const keep={panelOpacity:config.panelOpacity,banner:config.banner,bannerImage:config.bannerImage,bannerDim:config.bannerDim,monitor:config.monitor,overlayMode:config.overlayMode,gameWidth:config.gameWidth,gameHeight:config.gameHeight,shortcutKey:config.shortcutKey,designMode:'custom'};config=C.normalize(keep);changed();toast('Editor livre restaurado.');});
$('crosshair-style').addEventListener('change',e=>{config.extras.cl_crosshairstyle=e.target.value;changed();});
$('use-alpha').addEventListener('change',e=>{config.extras.cl_crosshairusealpha=String(e.target.checked);changed();});
$('t-style').addEventListener('change',e=>{config.extras.cl_crosshair_t=String(e.target.checked);changed();});
let resolutionEditing=false;
for(const id of ['game-width','game-height'])$(id).addEventListener('input',()=>{resolutionEditing=true;});
$('apply-resolution').addEventListener('click',()=>{const w=Number($('game-width').value),h=Number($('game-height').value);if(!Number.isInteger(w)||!Number.isInteger(h)||w<320||h<240||w>16384||h>16384){toast('Informe uma resolução válida do jogo, como 1920 × 1080.');return;}config.gameWidth=w;config.gameHeight=h;resolutionEditing=false;changed();toast('Resolução da mira atualizada.');});
$('auto-resolution').addEventListener('click',()=>{config.gameWidth=0;config.gameHeight=0;resolutionEditing=false;changed();toast('Usando a resolução do monitor.');});
$('hide-panel').addEventListener('click',()=>window.desktop.hide());
$('quit-app').addEventListener('click',()=>window.desktop.quit());
$('compare-overlay').addEventListener('click',()=>window.desktop.compare());
document.querySelectorAll('[data-shape]').forEach(button=>button.addEventListener('click',()=>{
  const shape=button.dataset.shape;
  const point=shape==='circle'||shape==='oval';
  Object.assign(config,{designMode:'custom',type:point?'dot':'cross',dot:false,rotation:shape==='diagonal'?45:0,
    dotWidth:shape==='oval'?10:4,dotHeight:4,armTop:true,armBottom:true,armLeft:true,armRight:true,
    armLengthX:6,armLengthY:6,armWidth:2,gapX:2,gapY:2,roundness:0});
  changed();
}));
$('test-overlay').addEventListener('click',async()=>{if(!config.enabled){toast('Ative a mira antes de testar.');return;}await window.desktop.test();});
$('preview-zoom').addEventListener('click',()=>{previewZoom=previewZoom===1?4:previewZoom===4?8:1;$('preview-zoom').textContent=`Prévia ${previewZoom}×`;$('preview-zoom').setAttribute('aria-pressed',String(previewZoom!==1));renderPreview();});
$('monitor-select').addEventListener('change',e=>{config.monitor=e.target.value;changed();toast('Monitor atualizado.');});
$('upload-banner').addEventListener('click',async()=>{try{const result=await window.desktop.image();if(!result)return;if(result.error){toast(result.error);return;}config.bannerImage=result.data;config.banner='custom';changed();toast('Banner atualizado.');}catch{toast('Não foi possível carregar a imagem.');}});
function refreshExport(){const profile=$('export-format').value==='442';$('code-input').value=profile?C.serializeProfile(config):(config.designMode==='legacy'?C.serialize(config):C.legacyApproximation(config));$('format-warning').textContent=!profile&&config.designMode==='custom'?'Conversão aproximada: comandos CS:GO não representam ovais, anéis, rotação ou braços independentes. O Perfil 442 mantém tudo.':profile?'Mantém a forma completa e todos os ajustes da mira.':'Comandos legados, sem ajustes automáticos de visibilidade.';}
$('export-format').addEventListener('change',refreshExport);
function openCode(mode){
  dialogMode=mode;
  const isExport=mode==='export';
  $('dialog-title').textContent=isExport?'Sua mira, em código.':'Importar mira';
  $('dialog-description').textContent=isExport?'Escolha o formato para compartilhar sua mira.':'Cole o código da mira ou abra um arquivo .cfg ou .json.';
  $('code-input').readOnly=isExport;
  $('export-format-row').hidden=!isExport;
  $('format-warning').hidden=!isExport;
  $('export-format').value=config.designMode==='custom'?'442':'legacy';
  if(isExport)refreshExport();else $('code-input').value='';
  $('apply-code').textContent=isExport?'Copiar código':'Aplicar mira';
  $('apply-code').disabled=false;
  $('download-code').hidden=!isExport;
  $('choose-code-file').hidden=isExport;
  $('code-file').value='';
  $('code-error').textContent='';
  $('code-hint').textContent=isExport?'O visual do painel é um ajuste local.':'Confira o conteúdo e clique em Aplicar mira.';
  $('code-dialog').showModal();
  $('code-input').focus();
}
for(const id of ['open-import','preset-import'])$(id).addEventListener('click',()=>openCode('import'));
for(const id of ['open-export','preset-export'])$(id).addEventListener('click',()=>openCode('export'));
$('choose-code-file').addEventListener('click',()=>$('code-file').click());
$('code-file').addEventListener('change',async event=>{
  const picker=event.target;
  const file=picker.files[0];
  if(!file)return;
  const dialog=$('code-dialog');
  $('code-error').textContent='';
  $('apply-code').disabled=true;
  try{
    if(!/\.(cfg|json)$/i.test(file.name))throw Error('Escolha um arquivo .cfg ou .json.');
    if(file.size>200002)throw Error('O arquivo é grande demais para importar.');
    const buffer=await file.arrayBuffer();
    if(!dialog.open||picker.files[0]!==file)return;
    const bytes=new Uint8Array(buffer);
    const bigEndian=bytes[0]===0xfe&&bytes[1]===0xff;
    const littleEndian=bytes[0]===0xff&&bytes[1]===0xfe;
    const encoding=bigEndian?'utf-16be':littleEndian?'utf-16le':'utf-8';
    const code=new TextDecoder(encoding).decode(buffer);
    if(!code.trim())throw Error('O arquivo está vazio.');
    $('code-input').value=code;
    $('code-hint').textContent='Arquivo carregado. Confira o conteúdo e clique em Aplicar mira.';
    $('code-input').focus();
  }catch(error){
    if(dialog.open&&picker.files[0]===file)$('code-error').textContent=error.message;
  }finally{
    if(picker.files[0]===file){
      picker.value='';
      $('apply-code').disabled=false;
    }
  }
});
$('code-input').addEventListener('input',()=>{
  $('code-error').textContent='';
  if(dialogMode==='import')$('code-hint').textContent='Confira o conteúdo e clique em Aplicar mira.';
});
$('apply-code').addEventListener('click',async()=>{
  if(dialogMode==='export'){await window.desktop.copy($('code-input').value);toast('Código copiado para a área de transferência.');return;}
  const code=$('code-input').value.trim();
  try{
    const result=C.parseDetailed(code,config);
    config=result.config;
    changed();
    $('code-dialog').close();
    setTab('crosshair');
    document.querySelector('[data-tab="crosshair"]').focus();
    toast(result.warnings.length?'Mira importada com aviso. Confira o campo que veio sem valor.':code.startsWith('{')?'Perfil 442 importado. Confira a prévia.':'Mira CS:GO importada. Confira a prévia.');
  }catch(error){
    $('code-error').textContent=error.message;
    $('code-input').focus();
  }
});
$('download-code').addEventListener('click',async()=>{const result=await window.desktop.export($('code-input').value);if(result.ok)toast('Arquivo salvo.');else if(result.error)$('code-error').textContent=result.error;});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('code-dialog').open)window.desktop.hide();});
function renderRuntime(data){runtime=data;const c=data.connection;$('connection-text').textContent=c.error?'Detecção indisponível':c.running?'FiveM detectado':'Aguardando o jogo';$('connection-dot').classList.toggle('connected',c.running&&!c.error);$('shortcut-status').textContent=data.shortcut?'Abre e oculta o painel, mesmo com o jogo em foco.':`${config.shortcutKey} está em uso por outro programa. Escolha outra tecla ou use o ícone da bandeja.`;if(!data.shortcut)$('saved-status').textContent=`Atalho ${config.shortcutKey} indisponível`;else $('saved-status').textContent=data.saveError?'Erro ao salvar configurações':'Salvo neste dispositivo';
  const key=config.shortcutKey;
  renderOverlayMode();
  $('detector-status').textContent=data.connection.error?'Detector indisponível. Use o modo manual para exibir a mira e salve o diagnóstico.':`Detector nativo ativo · ${data.system?.arch||'Windows'} · v${data.version||'2.0.0'}`;
  $('shortcut-select').value=key;$('shortcut-current').textContent=key;
  $('shortcut-badge').textContent=({Insert:'INS',Delete:'DEL',PageUp:'PGUP',PageDown:'PGDN',ScrollLock:'SCRLK'})[key]||key.toUpperCase();
  $('hide-panel').title=`Ocultar · ${key}`;
  const select=$('monitor-select');const ids=(data.displays||[]).map(d=>d.id).join(',');
  if(select.dataset.ids!==ids){select.replaceChildren();const auto=new Option('Monitor principal (automático)','');select.add(auto);for(const d of data.displays||[])select.add(new Option(d.name+(d.primary?' · principal':''),d.id));select.dataset.ids=ids;}
  select.value=config.monitor;renderPreview();
  if(!resolutionEditing){$('game-width').value=config.gameWidth||'';$('game-height').value=config.gameHeight||'';}
}
hydrateIcons();render();setTab('crosshair');
window.desktop.get().then(data=>{config=C.normalize(data.config);render();renderRuntime(data);});
window.desktop.onState(data=>{if(!dirty&&!saving)config=C.normalize(data.config);else config.shortcutKey=data.config.shortcutKey;render();renderRuntime(data);});
