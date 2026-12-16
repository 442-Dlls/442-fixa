(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.CrosshairConfig=api;})(globalThis,function(){
  const shortcutKeys=['Insert','Home','End','Delete','PageUp','PageDown','Pause','ScrollLock',...Array.from({length:12},(_,i)=>'F'+(i+1))];
  const defaults={enabled:true,type:'cross',color:'#b69bff',size:4,thickness:1,gap:3,dot:false,outline:false,outlineThickness:1,alpha:255,x:0,y:0,panelOpacity:97,banner:'city',bannerImage:'',bannerDim:55,monitor:'',gameWidth:0,gameHeight:0,incompleteCommands:[],visibilityFixes:[],extras:{}};
  const nativeExtras={cl_crosshaircolor:'1',cl_crosshaircolor_r:'50',cl_crosshaircolor_g:'250',cl_crosshaircolor_b:'50',cl_crosshairstyle:'0',cl_crosshairusealpha:'true',cl_crosshair_t:'false',cl_crosshair_dynamic_splitdist:'7',cl_crosshair_dynamic_maxdist_splitratio:'0.35',cl_crosshair_dynamic_splitalpha_innermod:'1',cl_crosshair_dynamic_splitalpha_outermod:'0.5'};
  const nativeDefaults={type:'cross',color:'#32fa32',size:5,thickness:.5,gap:1,dot:true,outline:true,outlineThickness:1,alpha:200};
  const ranges={size:[-1000,1000],thickness:[-100,100],gap:[-1000,1000],outlineThickness:[0,100],alpha:[0,255],panelOpacity:[35,100],bannerDim:[0,100],gameWidth:[0,16384],gameHeight:[0,16384]};
  const numeric=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i,validName=/^(?:cl_crosshair[a-z_]*|cl_fixedcrosshairgap|cl_customcrosshair)$/i;
  const bool=v=>typeof v==='boolean'?v:numeric.test(String(v))?Number(v)!==0:/^true$/i.test(String(v));
  const cppRound=n=>n<0?-Math.floor(-n+.5):Math.floor(n+.5);
  const palette=['#fa3232','#32fa32','#fafa32','#3232fa','#32fafa'];
  function normalize(input={}){
    const c={...defaults,...input,x:0,y:0};
    c.designMode=['custom','legacy'].includes(input.designMode)?input.designMode:(Object.keys(input.extras||{}).length?'legacy':'custom');
    c.overlayMode=['focus','running','manual','native'].includes(input.overlayMode)?input.overlayMode:'focus';
    const designDefaults={dotWidth:4,dotHeight:4,armLengthX:9,armLengthY:9,armWidth:2,gapX:4,gapY:4,rotation:0,roundness:0,ringWidth:1.5,armTop:true,armBottom:true,armLeft:true,armRight:true};
    for(const[k,v]of Object.entries(designDefaults)){
      if(typeof v==='boolean')c[k]=input[k]===undefined?v:bool(input[k]);
      else{const n=Number(input[k]??v);const limits=k==='rotation'?[-180,180]:k==='roundness'?[0,100]:k.startsWith('gap')?[-30,80]:[.25,120];c[k]=Number.isFinite(n)?Math.max(limits[0],Math.min(limits[1],n)):v;}
    }
    c.shortcutKey=shortcutKeys.includes(c.shortcutKey)?c.shortcutKey:'Insert';
    for(const[k,[min,max]]of Object.entries(ranges)){const n=Number(c[k]);c[k]=Number.isFinite(n)?Math.max(min,Math.min(max,n)):defaults[k];}
    c.gameWidth=Math.trunc(c.gameWidth);c.gameHeight=Math.trunc(c.gameHeight);if(!c.gameWidth||!c.gameHeight){c.gameWidth=0;c.gameHeight=0;}
    for(const k of ['enabled','dot','outline'])c[k]=bool(c[k]);
    if(!/^#[0-9a-f]{6}$/i.test(c.color))c.color=defaults.color;
    if(!['cross','dot','ring'].includes(c.type))c.type='cross';if(!['city','noir','grid','custom'].includes(c.banner))c.banner='city';
    if(typeof c.bannerImage!=='string'||!/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(c.bannerImage)||c.bannerImage.length>12000000)c.bannerImage='';
    if(typeof c.monitor!=='string')c.monitor='';
    c.incompleteCommands=Array.isArray(c.incompleteCommands)?c.incompleteCommands.filter(k=>typeof k==='string'&&validName.test(k)).slice(0,10):[];
    c.visibilityFixes=Array.isArray(c.visibilityFixes)?c.visibilityFixes.filter(s=>typeof s==='string').map(s=>s.slice(0,200)).slice(0,5):[];
    c.extras=Object.fromEntries(Object.entries(c.extras||{}).filter(([k,v])=>validName.test(k)&&(numeric.test(String(v))||/^(true|false)$/i.test(String(v)))&&(/^(true|false)$/i.test(String(v))||Number.isFinite(Number(v)))).slice(0,80).map(([k,v])=>[k.toLowerCase(),String(v)]));return c;
  }
  const known={cl_crosshairsize:'size',cl_crosshairthickness:'thickness',cl_crosshairgap:'gap',cl_crosshair_outlinethickness:'outlineThickness',cl_crosshairalpha:'alpha'};
  // Console tokenizer: quoted/unquoted pairs, comments, seta, and old exports
  // containing a whole command inside one quoted token.
  function tokens(text){const result=[];let i=0;while(i<text.length){
    if(/\s|;/.test(text[i])){i++;continue;}if(text.startsWith('//',i)){while(i<text.length&&text[i]!=='\n')i++;continue;}
    const start=i;let value='';
    if(text[i]==='"'||text[i]==="'"){const quote=text[i++];while(i<text.length&&text[i]!==quote)value+=text[i++];if(i===text.length)throw Error('Há uma aspa sem fechamento no código.');i++;}
    else{while(i<text.length&&!/[\s;]/.test(text[i])&&!text.startsWith('//',i))value+=text[i++];}
    if(!value&&i===start)throw Error('Código inválido.');
    const wrapped=value.trim().match(/^(cl_crosshair[a-z_]*|cl_customcrosshair)\s+(.+)$/i);if(wrapped)result.push(wrapped[1],wrapped[2].trim());else result.push(value);
  }return result;}
  function parse(text,current=defaults){
    if(typeof text==='string'){
      // Discord captions may contain an emoji link and a title before the arrow.
      text=text.replace(/^[^;\r\n]{0,500}?[➜→]\s*(?=["']?(?:cl_crosshair|cl_fixedcrosshairgap|cl_customcrosshair))/i,'');
    }
    if(typeof text==='string'&&text.trim().startsWith('{'))return parseProfile(text,current);
    if(typeof text!=='string'||text.length>50000)throw Error('O código está vazio ou é muito grande.');const input=tokens(text),values={};
    for(let i=0;i<input.length;){let name=input[i++].toLowerCase();if(['set','seta','setr'].includes(name))name=String(input[i++]||'').toLowerCase();const value=input[i++];
      if(!validName.test(name)||value===undefined||!(numeric.test(value)||/^(true|false)$/i.test(value))||(numeric.test(value)&&!Number.isFinite(Number(value))))throw Error('Comando ou valor inválido: '+name.slice(0,65));
      if(['cl_crosshair_length','cl_crosshair_thickness','cl_crosshair_gap','cl_crosshair_screen_height'].includes(name))throw Error('Este código é do sistema novo do CS2. Importe os comandos legados do FiveM/CS:GO.');
      values[name]=value;
    }
    if(!Object.keys(values).length)throw Error('Cole pelo menos um comando de mira.');
    const out={...normalize(current),...nativeDefaults,designMode:'legacy',enabled:true,incompleteCommands:[],visibilityFixes:[],extras:{...nativeExtras}};
    for(const[k,v]of Object.entries(values)){if(known[k])out[known[k]]=Number(v);else if(k==='cl_crosshairdot')out.dot=bool(v);else if(k==='cl_crosshair_drawoutline')out.outline=bool(v);else out.extras[k]=v;}
    const index=Math.trunc(Number(out.extras.cl_crosshaircolor));
    out.color=index===5?'#'+['r','g','b'].map(k=>Math.max(0,Math.min(255,Math.trunc(Number(out.extras['cl_crosshaircolor_'+k])))).toString(16).padStart(2,'0')).join(''):(palette[index]||palette[1]);
    // Zero-length arms can still have visible native outline rectangles.
    out.type=out.dot&&out.size===0&&(!out.outline||out.outlineThickness===0)?'dot':'cross';
    for(const[command,key]of Object.entries(known))if(Number(values[command])<ranges[key][0]||Number(values[command])>ranges[key][1])throw Error('Valor fora da faixa suportada: '+command);
    return normalize(out);
  }
  function fieldForCommand(name){return known[name]||({cl_crosshairdot:'dot',cl_crosshair_drawoutline:'outline',cl_customcrosshair:'enabled'})[name];}
  function importWarnings(input){const c=normalize(input);return c.incompleteCommands.map(name=>{
    const field=fieldForCommand(name),value=field?c[field]:c.extras[name]??nativeExtras[name];
    return `${name} veio sem valor. Mantido: ${value}. Ajuste esse campo ou importe o código completo.`;
  });}
  function parseDetailed(text,current=defaults){
    try{return{config:parse(text,current),warnings:[]};}catch(error){
      if(typeof text!=='string'||text.length>50000)throw error;
      // Recover only a final, recognized setting query. All preceding commands
      // still pass through the strict parser; no console commands are executed.
      const tail=text.match(/(?:^|[;\r\n])\s*(?:(?:set|seta|setr)\s+)?["']?(cl_crosshair[a-z_]*|cl_customcrosshair)["']?\s*;?\s*$/i);
      if(!tail)throw error;
      const name=tail[1].toLowerCase(),field=fieldForCommand(name);
      if(!field&&nativeExtras[name]===undefined)throw error;
      const c=parse(text.slice(0,tail.index),current),previous=normalize(current);
      if(field)c[field]=previous[field];else{
        const snapshot=parse(serialize(previous));
        c.extras[name]=snapshot.extras[name]??nativeExtras[name];
        if(name==='cl_crosshaircolor'||/^cl_crosshaircolor_[rgb]$/.test(name)){
          const index=Math.trunc(Number(c.extras.cl_crosshaircolor));
          c.color=index===5?'#'+['r','g','b'].map(k=>Math.max(0,Math.min(255,Math.trunc(Number(c.extras['cl_crosshaircolor_'+k])))).toString(16).padStart(2,'0')).join(''):(palette[index]||palette[1]);
        }
      }
      c.type=c.dot&&c.size===0&&(!c.outline||c.outlineThickness===0)?'dot':'cross';
      c.incompleteCommands=[name];
      return{config:normalize(c),warnings:importWarnings(c)};
    }
  }
  function serialize(input){
    const c=normalize(input),rgb=[1,3,5].map(p=>parseInt(c.color.slice(p,p+2),16));const index=Math.trunc(Number(c.extras.cl_crosshaircolor));const keepPalette=index>=0&&index<=4&&palette[index]===c.color.toLowerCase();
    const v={...nativeExtras,cl_crosshairstyle:'4',...c.extras,cl_customcrosshair:c.extras.cl_customcrosshair??String(c.enabled),cl_crosshair_drawoutline:String(c.outline),cl_crosshair_outlinethickness:String(c.outlineThickness),cl_crosshairalpha:String(Math.trunc(c.alpha)),cl_crosshaircolor:String(keepPalette?index:5),
      cl_crosshaircolor_r:keepPalette?c.extras.cl_crosshaircolor_r??'50':String(rgb[0]),cl_crosshaircolor_g:keepPalette?c.extras.cl_crosshaircolor_g??'250':String(rgb[1]),cl_crosshaircolor_b:keepPalette?c.extras.cl_crosshaircolor_b??'50':String(rgb[2]),
      cl_crosshairdot:String(c.type==='dot'||c.dot),cl_crosshairgap:String(c.type==='dot'&&c.designMode!=='legacy'?-4:c.gap),cl_crosshairsize:String(c.type==='dot'?0:c.size),cl_crosshairthickness:String(c.thickness)};
    if(c.type==='dot'&&c.designMode!=='legacy')v.cl_crosshairstyle='4';
    return Object.entries(v).map(([k,val])=>`"${k}" "${val}"`).join('; ')+';';
  }
  // FiveM legacy DoCrosshairDraw at constant spread. Reference: citizenfx/fivem,
  // 62c4e1f, DrawImNatives.cpp:3239–3505. Coordinates are game-resolution pixels.
  function geometry(input,options={}){
    const c=normalize(input),e={...nativeExtras,cl_crosshairstyle:'4',...c.extras};const h=Math.max(1,Number(options.height)||1080),dpr=Math.max(.25,Number(options.pixelRatio)||1);
    const style=Math.trunc(Number(e.cl_crosshairstyle)),length=cppRound((c.type==='dot'?0:c.size)*h/480),thickness=Math.max(1,cppRound(c.thickness*h/480)),half=Math.trunc(thickness/2);
    const distance=style===4?Math.trunc(4+c.gap):cppRound(4*h/1200+c.gap),alpha=bool(e.cl_crosshairusealpha)?Math.trunc(c.alpha):200;
    const split=Number(e.cl_crosshair_dynamic_splitdist),spread=64/Math.tan(85*.0174533*.5),rects=[];
    function quad(x0,y0,x1,y1,a,role){
      function rect(ax,ay,bx,by,fill){const w=Math.abs(bx-ax),h=Math.abs(by-ay);if(w>0&&h>0)rects.push({x:Math.min(ax,bx),y:Math.min(ay,by),width:w,height:h,fill,alpha:Math.max(0,Math.min(255,Math.trunc(a))),role});}
      if(c.outline&&c.outlineThickness>0){const t=c.outlineThickness;rect(x0-t,y0-t,x1+t,y1+t,'#000000');}rect(x0,y0,x1,y1,c.color);
    }
    let innerDistance=distance,innerLength=length,innerAlpha=alpha;
    if(c.type!=='dot'&&style===2&&spread>split){const ratio=Number(e.cl_crosshair_dynamic_maxdist_splitratio),outerLength=Math.floor(length*ratio);innerLength=Math.ceil(length*(1-ratio));innerDistance=0;innerAlpha=alpha*Number(e.cl_crosshair_dynamic_splitalpha_innermod);const a=alpha*Number(e.cl_crosshair_dynamic_splitalpha_outermod);
      const left=-distance-half-innerLength,right=left+2*(distance+innerLength)+thickness;quad(left-outerLength,-half,left,-half+thickness,a,'outer-left');quad(right,-half,right+outerLength,-half+thickness,a,'outer-right');
      const top=-distance-half-innerLength,bottom=top+2*(distance+innerLength)+thickness;quad(-half,top-outerLength,-half+thickness,top,a,'outer-top');quad(-half,bottom,-half+thickness,bottom+outerLength,a,'outer-bottom');
    }
    if(c.type!=='dot'){const left=-innerDistance-half,right=left+2*innerDistance+thickness;quad(left-innerLength,-half,left,-half+thickness,innerAlpha,'left');quad(right,-half,right+innerLength,-half+thickness,innerAlpha,'right');const bottom=innerDistance-half;quad(-half,bottom,-half+thickness,bottom+innerLength,innerAlpha,'bottom');if(!bool(e.cl_crosshair_t)){const top=-innerDistance-half;quad(-half,top,-half+thickness,top-innerLength,innerAlpha,'top');}}
    if(c.type==='dot'||c.dot)quad(-half,-half,-half+thickness,-half+thickness,alpha,'dot');
    return{rects,length,thickness,distance,alpha,scaleX:(Number(options.scaleX)||1)/dpr,scaleY:(Number(options.scaleY)||1)/dpr};
  }
  // No automatic rewriting of alpha, size, split ratio, or dot on imported codes.
  function ensureVisible(input){return{config:normalize(input),adjusted:false};}
  function customSvg(input,options={}){
    const c=normalize(input),parts=[],stroke=c.outline?` stroke="#000000" stroke-width="${c.outlineThickness*2}" paint-order="stroke"`:'';
    const ellipse=(ring=false)=>`<ellipse data-part="${ring?'ring':'dot'}" cx="0" cy="0" rx="${c.dotWidth/2}" ry="${c.dotHeight/2}" fill="${ring?'none':c.color}"${ring?` stroke="${c.color}" stroke-width="${c.ringWidth}"`:stroke}/>`;
    const arm=(name,x,y,w,h)=>{if(c['arm'+name])parts.push(`<rect data-part="${name.toLowerCase()}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${Math.min(w,h)*c.roundness/200}" fill="${c.color}"${stroke}/>`);};
    if(c.type==='dot')parts.push(ellipse());
    else if(c.type==='ring'){
      if(c.outline)parts.push(`<ellipse cx="0" cy="0" rx="${c.dotWidth/2}" ry="${c.dotHeight/2}" fill="none" stroke="#000000" stroke-width="${c.ringWidth+c.outlineThickness*2}"/>`);
      parts.push(ellipse(true));
    }else{
      const t=c.armWidth;
      arm('Left',-c.gapX-c.armLengthX,-t/2,c.armLengthX,t);arm('Right',c.gapX,-t/2,c.armLengthX,t);
      arm('Top',-t/2,-c.gapY-c.armLengthY,t,c.armLengthY);arm('Bottom',-t/2,c.gapY,t,c.armLengthY);
      if(c.dot)parts.push(ellipse());
    }
    const dpr=Math.max(.25,Number(options.pixelRatio)||1);
    return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="-90 -90 180 180" overflow="visible" aria-hidden="true"><g transform="scale(${1/dpr}) rotate(${c.rotation})" opacity="${c.alpha/255}">${parts.join('')}</g></svg>`;
  }
  function svg(input,preview=false,options={}){const c=normalize(input);if(c.designMode==='custom')return customSvg(c,options);const g=geometry(c,options);const shapes=g.rects.map(r=>`<rect data-part="${r.role}" x="${r.x}" y="${r.y}" width="${r.width}" height="${r.height}" fill="${r.fill}" opacity="${r.alpha/255}"/>`).join('');return `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="-90 -90 180 180" overflow="visible" shape-rendering="crispEdges" aria-hidden="true"><g transform="translate(0 0) scale(${g.scaleX} ${g.scaleY})">${shapes}</g></svg>`;}
  const profileKeys=['designMode','type','color','size','thickness','gap','dot','outline','outlineThickness','alpha','extras','dotWidth','dotHeight','armLengthX','armLengthY','armWidth','gapX','gapY','rotation','roundness','ringWidth','armTop','armBottom','armLeft','armRight'];
  function serializeProfile(input){const c=normalize(input);return JSON.stringify({format:'442-fixa',version:2,crosshair:Object.fromEntries(profileKeys.map(k=>[k,c[k]]))},null,2);}
  function parseProfile(text,current=defaults){let data;try{data=JSON.parse(text);}catch{throw Error('O perfil 442 está com JSON inválido.');}if(data?.format!=='442-fixa'||data.version!==2||!data.crosshair||typeof data.crosshair!=='object'||Array.isArray(data.crosshair))throw Error('Este não é um perfil 442 válido.');return normalize({...normalize(current),...Object.fromEntries(profileKeys.filter(k=>Object.hasOwn(data.crosshair,k)).map(k=>[k,data.crosshair[k]])),enabled:true,incompleteCommands:[],visibilityFixes:[]});}
  function legacyApproximation(input){const c=normalize(input);return serialize({...c,designMode:'legacy',type:c.type==='ring'?'dot':c.type,size:c.type==='cross'?c.armLengthX/(1080/480):0,thickness:c.type==='cross'?c.armWidth/(1080/480):c.dotWidth/(1080/480),gap:c.gapX-4,extras:{cl_crosshairstyle:'4',cl_crosshairusealpha:'true'}});}
  function recoveryCrosshair(input,options){
    const c=normalize(input);
    const hasShape=c.type!=='cross'||c.dot||c.armTop||c.armBottom||c.armLeft||c.armRight;
    const visible=c.designMode==='legacy'?geometry(c,options).rects.some(rect=>rect.alpha>0):c.alpha>0&&hasShape;
    return visible?c:{...c,designMode:'custom',type:'dot',color:'#ffffff',dotWidth:5,dotHeight:5,alpha:255,outline:true,outlineThickness:1};
  }
  function nativeRecoveryCommand(input,options){
    const source=recoveryCrosshair(input,options);
    const code=source.designMode==='legacy'?serialize(source):legacyApproximation(source);
    const native=parse(code);
    native.extras.cl_customcrosshair='true';
    return serialize(native).replace(/"/g,'');
  }
  function renderOptions(c,width,height,pixelRatio=1){const outputWidth=width*pixelRatio,outputHeight=height*pixelRatio,gameWidth=c.gameWidth||outputWidth,gameHeight=c.gameHeight||outputHeight;return{height:gameHeight,pixelRatio,scaleX:outputWidth/gameWidth,scaleY:outputHeight/gameHeight};}
  return{defaults,shortcutKeys,normalize,parse,parseDetailed,importWarnings,fieldForCommand,serialize,serializeProfile,parseProfile,legacyApproximation,geometry,ensureVisible,svg,renderOptions,recoveryCrosshair,nativeRecoveryCommand};
});
