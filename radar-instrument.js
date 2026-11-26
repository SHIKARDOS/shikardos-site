export function mountRadarInstrument(root,{onSelect}={}){
  const q=s=>root.querySelector(s),canvas=q('[data-radar-canvas]');
  let scene=null,light=new URLSearchParams(location.search).get('render')==='2d',disposed=false,generation=0,spread=0,inspecting=false,lastData=null,lastSelected='A',lastAngle=0,lastPace=0;
  function inspection(on){inspecting=on&&!light;scene?.setInspection(inspecting);q('[data-radar-inspect]').setAttribute('aria-pressed',String(inspecting));q('[data-radar-inspect]').textContent=inspecting?'Весь радар':'Рассмотреть источник';}
  function sync(){root.classList.toggle('radar-light',light);q('[data-radar-render]').textContent=light?'Объёмный радар':'Лёгкая схема';q('[data-radar-inspect]').disabled=light;canvas.tabIndex=light?-1:0;canvas.setAttribute('aria-hidden',String(light));q('[data-radar-spread]').value=Math.round(spread*100);q('[data-radar-spread-value]').textContent=Math.round(spread*100)+'%';}
  async function start(){
    if(light||scene||disposed)return;const token=++generation;
    try{const {createRadarScene}=await import('./radar-scene.js?v=20261029-r4');if(light||disposed||token!==generation)return;
      scene=createRadarScene(canvas,{onSelect,onSpread:value=>{spread=value;sync();},onInspect:inspection});scene.setSpread(spread);scene.setInspection(inspecting);if(lastData)scene.update(lastData,lastSelected);scene.motion(lastAngle,lastPace);root.classList.add('radar-ready');
    }catch{light=true;scene?.dispose();scene=null;inspection(false);sync();}
  }
  q('[data-radar-inspect]').addEventListener('click',()=>inspection(!inspecting));
  q('[data-radar-spread]').addEventListener('input',e=>{spread=Number(e.target.value)/100;scene?.setSpread(spread);root.style.setProperty('--radar-spread',String(spread));sync();});
  q('[data-radar-front]').addEventListener('click',()=>{scene?.reset();inspection(false);});
  q('[data-radar-render]').addEventListener('click',()=>{generation++;scene?.dispose();scene=null;root.classList.remove('radar-ready');light=!light;inspection(false);sync();if(!light)start();});
  canvas.addEventListener('instrument-error',()=>{generation++;scene?.dispose();scene=null;light=true;inspection(false);sync();});
  canvas.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const ids=['A','B','C','D','E','F'];onSelect(ids[(ids.indexOf(lastSelected)+(e.key==='ArrowRight'?1:5))%6]);});
  root.addEventListener('keydown',e=>{if(e.key==='Escape')inspection(false);});
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'100px'});observer.observe(canvas.parentElement);
  window.addEventListener('pagehide',e=>{if(e.persisted)return;disposed=true;generation++;observer.disconnect();scene?.dispose();});sync();
  return {update(data,selected){lastData=data;lastSelected=selected;q('[data-radar-selected]').textContent='ИСТОЧНИК '+selected;scene?.update(data,selected);},motion(angle,pace){lastAngle=angle;lastPace=pace;scene?.motion(angle,pace);}};
}
