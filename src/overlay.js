let current;
function render(state){
  current=state;
  const c=state.config;
  const options=CrosshairConfig.renderOptions(c,innerWidth,innerHeight,devicePixelRatio);
  const visible=state.recovering?CrosshairConfig.recoveryCrosshair(c,options):c;
  document.getElementById('aim').innerHTML=CrosshairConfig.svg(visible,false,options);
}
window.addEventListener('resize',()=>{if(current)render(current);});
window.desktop.get().then(render);window.desktop.onState(render);
