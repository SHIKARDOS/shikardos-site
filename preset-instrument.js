import {presetProbe} from './preset-layers-model.js?v=20261029-r4';
const root=document.querySelector('[data-preset-instrument]');
if(root){
  const q=s=>root.querySelector(s),graph=document.getElementById('pr-graph'),canvas=q('canvas');
  let scene=null,data=null,selected=2,probe=.5,spread=.85,preamp=false,inspect=false,light=new URLSearchParams(location.search).get('render')!=='3d',disposed=false,generation=0,viewVisible=false;
  const initialDeepLink=new URLSearchParams(location.hash.slice(1)).has('m');let initialFocusDone=false;
  const num=v=>(v>0?'+':'')+v.toFixed(2).replace('.',',')+' дБ';
  function readout(){if(!data)return;const p=presetProbe(data,probe,preamp);q('[data-preset-frequency-value]').textContent=p.hz<1000?Math.round(p.hz)+' Гц':(p.hz/1000).toFixed(2).replace('.',',')+' кГц';for(const k of ['base','character','preamp','total'])q('[data-preset-'+k+']').textContent=num(p[k]);q('[data-preset-model]').textContent=data.model+' · '+data.character;q('[data-preset-preamp-label]').textContent='Предусиление '+num(data.preamp);root.dataset.presetLayerState=String(selected);root.dataset.presetProbePosition=probe.toFixed(3);root.dataset.presetPreampState=String(preamp);scene?.setProbe(probe);}
  function select(i){selected=i;root.querySelectorAll('[data-preset-layer]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.presetLayer)===i)));q('[data-preset-explanation]').textContent=[
    'Базовая поправка рассчитана по выбранному замеру наушников. Это действие эквалайзера, а не измеренная АЧХ.',
    'Этот слой показывает только вклад выбранного характера. У NATURAL тоже есть свои мягкие фильтры поверх базовой поправки.',
    'Итог — сумма базовой поправки и характера. Предусиление при включении сдвигает всю итоговую кривую вниз, создавая запас.'
  ][i];scene?.select(i);readout();}
  function sync(){root.classList.toggle('preset-light',light);q('[data-preset-render]').textContent=light?'Разобрать по слоям':'Вернуть светлый график';q('[data-preset-view-note]').textContent=light?'Обычный график показывает кривые без предусиления. Щуп учитывает его, если стоит галочка.':'Тяните кривую — щуп покажет вклад каждого слоя на этой частоте.';q('[data-preset-inspect]').disabled=light;q('[data-preset-inspect]').textContent=inspect?'Все слои':'Рассмотреть слой';q('[data-preset-inspect]').setAttribute('aria-pressed',String(inspect));q('[data-preset-spread]').value=spread*100;q('[data-preset-spread-value]').textContent=Math.round(spread*100)+'%';q('[data-preset-frequency]').value=Math.round(probe*1000);canvas.tabIndex=light?-1:0;canvas.setAttribute('aria-hidden',String(light));}
  function inspection(on){inspect=on&&!light;scene?.setInspection(inspect);sync();}
  async function start(){if(light||scene||disposed||!data||!viewVisible)return;const token=++generation;try{const {createPresetScene}=await import('./preset-scene.js?v=20261029-r4');if(disposed||light||token!==generation)return;scene=createPresetScene(canvas,{onProbe:t=>{probe=t;readout();sync();},onSelect:select,onSpread:v=>{spread=v;sync();},onInspect:inspection});scene.update(data,preamp);scene.setSpread(spread);scene.select(selected);scene.setProbe(probe);root.classList.add('preset-ready');}catch{fallback();}}
  function fallback(){generation++;scene?.dispose();scene=null;light=true;root.classList.remove('preset-ready');inspection(false);sync();}
  function accept(){try{data=JSON.parse(graph.dataset.presetViewState);}catch{return;}if(!data)return;scene?.update(data,preamp);readout();start();if(initialDeepLink&&!initialFocusDone){initialFocusDone=true;requestAnimationFrame(()=>root.closest('.pr-detail').scrollIntoView({block:'start',behavior:'auto'}));}}
  root.querySelectorAll('[data-preset-layer]').forEach(b=>b.addEventListener('click',()=>select(Number(b.dataset.presetLayer))));
  q('[data-preset-preamp-toggle]').addEventListener('change',e=>{preamp=e.target.checked;scene?.update(data,preamp);readout();});
  q('[data-preset-frequency]').addEventListener('input',e=>{probe=Number(e.target.value)/1000;readout();});
  q('[data-preset-spread]').addEventListener('input',e=>{spread=Number(e.target.value)/100;scene?.setSpread(spread);sync();});
  q('[data-preset-inspect]').addEventListener('click',()=>inspection(!inspect));q('[data-preset-front]').addEventListener('click',()=>{scene?.reset();inspection(false);});
  q('[data-preset-render]').addEventListener('click',()=>{generation++;scene?.dispose();scene=null;root.classList.remove('preset-ready');light=!light;inspection(false);sync();if(!light)start();});
  canvas.addEventListener('instrument-error',fallback);canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();probe=Math.max(0,Math.min(1,probe+(e.key==='ArrowRight'?.01:-.01)));readout();sync();}});
  const viewObserver=new IntersectionObserver(entries=>{viewVisible=entries.some(e=>e.isIntersecting);if(viewVisible)start();},{rootMargin:'100px'});viewObserver.observe(root);document.addEventListener('preset-view-change',accept);window.addEventListener('pagehide',e=>{if(e.persisted)return;disposed=true;generation++;viewObserver.disconnect();scene?.dispose();});
  select(2);sync();accept();
}
