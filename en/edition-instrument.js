import {EDITION_FORMS,editionAction} from './edition-model.js?v=20261029-r4';
const root=document.querySelector('[data-edition-instrument]');
if(root){
  const q=s=>root.querySelector(s),tabs=document.querySelector('[data-edition-tabs]'),canvas=q('canvas');
  let state={form:'phone',portrait:false,focus:0,chosen:null,playing:false},scene=null,spread=.8,inspect=false,light=new URLSearchParams(location.search).get('render')==='2d',generation=0,disposed=false;
  const banks={android:{focus:0,chosen:null,playing:false},windows:{focus:0,chosen:null,playing:false}};
  const platform=form=>form==='windows'?'windows':'android';
  function flat(){
    const f=EDITION_FORMS[state.form],swap=state.form==='tablet'&&state.portrait,w=(swap?f.height:f.width)*50,h=(swap?f.width:f.height)*50,x=spread>.1?450:360;
    q('[data-edition-flat]').innerHTML=`<svg viewBox="0 0 760 520" role="group" aria-label="Interactive model of the interface, engine and controls"><defs><linearGradient id="edition-metal"><stop stop-color="#263f4e"/><stop offset="1" stop-color="#101b25"/></linearGradient></defs><rect x="40" y="50" width="680" height="420" rx="25" fill="#0c1720" stroke="#54717f"/><g transform="translate(${spread>.1?180:360} 260)"><rect x="-58" y="-58" width="116" height="116" rx="15" fill="url(#edition-metal)" stroke="#ddc493"/><circle r="34" fill="none" stroke="#ddc493"/><text y="85" text-anchor="middle" fill="#ddc493" font-size="15">${state.form==='windows'?'WINDOWS':"ENGINE"}</text></g><rect x="${x-w/2}" y="${260-h/2}" width="${w}" height="${h}" rx="18" fill="url(#edition-metal)" stroke="#8ba8ba"/><text x="${x}" y="${245-h/2}" text-anchor="middle" fill="#bbd9e3" font-size="17">${f.name.toUpperCase()}</text>${[0,1,2].map(i=>`<g data-edition-flat-tile="${i}" role="button" tabindex="0" aria-label="Select a demo recording ${i+1}"><rect x="${x-w*.4}" y="${260-h*.31+i*h*.20}" width="${w*.8}" height="${h*.15}" rx="4" fill="${i===state.focus?'#374b4d':'#152a35'}" stroke="${i===state.focus?'#ddc493':'#466c7c'}"/><text x="${x}" y="${260-h*.21+i*h*.20}" text-anchor="middle" fill="#bbd9e3" font-size="12">Your recording 0${i+1}</text></g>`).join('')}</svg>`;
  }
  function render(command=false){
    const f=EDITION_FORMS[state.form];q('[data-edition-name]').textContent=f.name;q('[data-edition-platform]').textContent=f.platform;q('[data-edition-method]').textContent=f.method;q('[data-edition-copy]').textContent=f.copy;
    q('[data-edition-orient]').disabled=state.form!=='tablet';q('[data-edition-orient]').setAttribute('aria-pressed',String(state.portrait));
    q('[data-edition-result]').textContent=state.chosen===null?"Focus: your recording 0"+(state.focus+1):`${state.playing?"Selected":"Paused"} demo recording 0${state.chosen+1} · Focus: 0${state.focus+1}`;
    q('[data-edition-role]').textContent=state.form==='pult'?"Phone → command → TV. This model does not connect to your devices.":state.form==='windows'?"Windows has its own release. This diagram demonstrates mouse and keyboard control.":"One Android APK. The interface layout and controls adapt to the device.";
    q('[data-edition-guide]').href='manual/index.html#'+(state.form==='pult'?'remote':`path-${state.form}`);
    root.dataset.editionState=state.form;root.dataset.editionFocus=String(state.focus);root.dataset.editionChosen=state.chosen===null?'none':String(state.chosen);
    scene?.update({...state,command});flat();
  }
  function action(command){state=editionAction(state,command);render(true);}
  function readTab(){
    const tab=tabs.querySelector('[aria-selected="true"]'),kind=tab?.getAttribute('aria-controls')?.replace('edition-','');if(!EDITION_FORMS[kind])return;
    if(kind!==state.form){const previous=platform(state.form),next=platform(kind);banks[previous]={focus:state.focus,chosen:state.chosen,playing:state.playing};state={...state,...banks[next],form:kind};inspect=false;scene?.setInspection(false);sync();}render();
  }
  function inspection(on){inspect=on&&!light;if(inspect&&spread<.7){spread=.85;scene?.setSpread(spread);}scene?.setInspection(inspect);sync();}
  function sync(){root.classList.toggle('edition-light',light);q('[data-edition-render]').textContent=light?"3D scene":"Simple diagram";q('[data-edition-inspect]').disabled=light;q('[data-edition-inspect]').setAttribute('aria-pressed',String(inspect));q('[data-edition-inspect]').textContent=inspect?"Whole assembly":"Explore the engine";q('[data-edition-spread]').value=spread*100;q('[data-edition-spread-value]').textContent=Math.round(spread*100)+'%';canvas.tabIndex=light?-1:0;canvas.setAttribute('aria-hidden',String(light));}
  async function start(){
    if(light||scene||disposed)return;const token=++generation;
    try{const {createEditionScene}=await import('./edition-scene.js?v=20261029-r4');if(disposed||light||token!==generation)return;scene=createEditionScene(canvas,{onAction:action,onSpread:value=>{spread=value;sync();},onInspect:inspection});scene.setSpread(spread);scene.setInspection(inspect);scene.update(state);root.classList.add('edition-ready');}
    catch{light=true;scene?.dispose();scene=null;inspection(false);sync();}
  }
  root.querySelectorAll('[data-edition-command]').forEach(b=>b.addEventListener('click',()=>action(b.dataset.editionCommand)));
  q('[data-edition-flat]').addEventListener('click',e=>{const tile=e.target.closest('[data-edition-flat-tile]');if(tile)action('tile:'+tile.dataset.editionFlatTile);});
  q('[data-edition-flat]').addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){const tile=e.target.closest('[data-edition-flat-tile]');if(tile){e.preventDefault();action('tile:'+tile.dataset.editionFlatTile);}}});
  q('[data-edition-orient]').addEventListener('click',()=>{if(state.form!=='tablet')return;state.portrait=!state.portrait;render();});
  q('[data-edition-spread]').addEventListener('input',e=>{spread=Number(e.target.value)/100;scene?.setSpread(spread);sync();flat();});
  q('[data-edition-inspect]').addEventListener('click',()=>inspection(!inspect));q('[data-edition-reset]').addEventListener('click',()=>{scene?.reset();inspection(false);});
  q('[data-edition-render]').addEventListener('click',()=>{generation++;scene?.dispose();scene=null;root.classList.remove('edition-ready');light=!light;inspection(false);sync();if(!light)start();});
  canvas.addEventListener('instrument-error',()=>{generation++;scene?.dispose();scene=null;light=true;inspection(false);sync();});
  canvas.addEventListener('keydown',e=>{const commands={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'up',ArrowDown:'down',Enter:'ok',Backspace:'back'};if(commands[e.key]){e.preventDefault();action(commands[e.key]);}});
  root.addEventListener('keydown',e=>{if(e.key==='Escape')inspection(false);});
  const tabObserver=new MutationObserver(readTab);tabObserver.observe(tabs,{attributes:true,subtree:true,attributeFilter:['aria-selected']});
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'100px'});observer.observe(canvas.parentElement);
  window.addEventListener('pagehide',e=>{if(e.persisted)return;disposed=true;generation++;observer.disconnect();tabObserver.disconnect();scene?.dispose();});
  function followEditionLink(){if(/^#(?:edition-)?(?:phone|tablet|car|tv|pult|windows)$/.test(location.hash))requestAnimationFrame(()=>root.scrollIntoView({block:'start',behavior:'auto'}));}
  window.addEventListener('hashchange',followEditionLink);readTab();sync();followEditionLink();document.body.classList.add('edition-instrument-ready');
}
