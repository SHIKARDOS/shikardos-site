import {createOrbitalAnatomy} from './orbital-anatomy.js?v=20261029-r4';
import {SOUND,IMAGE,calculate,getKinship,soundParameters,imageParameters,mixedColor,positionedPoles} from './orbital-math.js?v=20261029-r4';

document.querySelectorAll('[data-orbital]').forEach(initOrbital);
function initOrbital(root){
  const canvas=root.querySelector('canvas'),fallback=root.querySelector('[data-flat-scene]'),meters=root.querySelector('[data-readings]'),presets=root.querySelector('[data-presets]');
  const angle=root.querySelector('[data-angle]'),radius=root.querySelector('[data-radius]');
  let mode='sound',x=.43,y=.29,scene=null,exploded=false,flat=false,view=false,selected=0,linkOn=false,pair=[2,4];
  let inspecting=false,anatomy=null;
  const poleAngles={sound:{},image:{}};
  if(root.dataset.orbital==='lab')anatomy=createOrbitalAnatomy(root,on=>{inspecting=on;scene?.setInspection(on);const b=q('[data-action=inspect]');if(b){b.setAttribute('aria-pressed',String(on));b.textContent=on?'Вся Орбита':'Крупный план';}});
  const poles=()=>positionedPoles(mode,poleAngles[mode]);
  const currentModel=(nx=x,ny=y)=>calculate(mode,nx,ny,undefined,poleAngles[mode]);
  const signed=(v,n=2)=>`${v>0?'+':v<0?'−':''}${Math.abs(v).toFixed(n)}`;
  const q=s=>root.querySelector(s);
  function build(){
    root.querySelectorAll('[data-pair-a],[data-pair-b]').forEach(select=>{select.replaceChildren();poles().forEach((p,i)=>{const o=document.createElement('option');o.value=String(i);o.textContent=p.label;select.append(o);});select.value=String(pair[select.hasAttribute('data-pair-a')?0:1]);});
    if(meters){meters.innerHTML=poles().map((p,i)=>`<button type="button" class="orb-meter" data-reading-pole="${p.id}" aria-pressed="false" style="--c:${p.color}"><div><span>${p.label}<small>${p.ru.toLowerCase()===p.label.toLowerCase()?'':p.ru}</small></span><output data-value="${i}">0</output></div><div class="orb-meter-track"><i data-fill="${i}"></i></div></button>`).join('');meters.querySelectorAll('[data-reading-pole]').forEach(b=>b.addEventListener('click',()=>selectPole(b.dataset.readingPole)));}
    if(presets){presets.innerHTML='';poles().forEach((p,i)=>{const b=document.createElement('button');b.textContent=p.label;b.style.setProperty('--c',p.color);b.setAttribute('aria-label',`Направление: ${p.ru}`);b.addEventListener('click',()=>{selected=i;const a=poles()[i].angle*Math.PI/180;setXY(Math.cos(a)*.8,Math.sin(a)*.8);});presets.append(b);});}
    if(fallback){
      const labels=poles().map(p=>`<g data-flat-pole="${p.id}" role="slider" tabindex="0" aria-label="${p.label}: положение цветной точки" aria-valuemin="0" aria-valuemax="359" aria-valuenow="${p.angle}"><line data-pole-ray x1="300" y1="300" stroke="${p.color}" opacity=".25"/><circle data-pole-touch r="25" fill="transparent"/><circle data-pole-ring r="12" fill="#101b21" stroke="#ddc493" stroke-width="2"/><circle data-pole-dot r="8" fill="${p.color}"/><text data-pole-caption text-anchor="middle" fill="#d6e0e0" font-size="12">${p.label}</text></g>`).join('');
      fallback.innerHTML=`<svg viewBox="0 0 600 600" role="group" aria-label="Интерактивная схема Орбиты. Цветные точки можно переставлять по окружности."><circle cx="300" cy="300" r="220" fill="#101b21" stroke="#9f9478"/><circle cx="300" cy="300" r="200" fill="none" stroke="#ffffff22"/><circle cx="300" cy="300" r="100" fill="none" stroke="#ffffff18" stroke-dasharray="3 8"/><g data-flat-projection><line data-projection-axis stroke="#ddc493" opacity=".65"/><path data-projection-drop stroke="#ddc493" stroke-dasharray="4 6" fill="none"/><circle data-projection-foot r="6" fill="#0b151c" stroke="#ddc493"/></g>${labels}<circle data-fallback-point cx="300" cy="300" r="10" fill="#ffe5a8"/></svg>`;
    }
    if(fallback){
      const svg=fallback.querySelector('svg'),ribbons=document.createElementNS('http://www.w3.org/2000/svg','g');
      poles().forEach(p=>{const path=document.createElementNS(svg.namespaceURI,'path');path.dataset.flatRibbon=p.id;path.setAttribute('fill','none');path.setAttribute('stroke',p.color);path.setAttribute('stroke-linecap','round');ribbons.append(path);});
      svg.insertBefore(ribbons,svg.querySelector('[data-flat-projection]'));
    }
    buildPoleEditor();updateFlatPoles();
  }
  function updateFlatPoles(){
    if(!fallback)return;
    poles().forEach(p=>{const g=fallback.querySelector(`[data-flat-pole="${p.id}"]`);if(!g)return;const a=p.angle*Math.PI/180,cx=300+200*Math.cos(a),cy=300-200*Math.sin(a);g.setAttribute('aria-valuenow',p.angle.toFixed(1));g.setAttribute('aria-valuetext',`${p.label}: ${p.angle.toFixed(1)} градусов`);g.querySelector('[data-pole-ray]').setAttribute('x2',cx);g.querySelector('[data-pole-ray]').setAttribute('y2',cy);g.querySelectorAll('circle').forEach(c=>{c.setAttribute('cx',cx);c.setAttribute('cy',cy);});g.querySelector('text').setAttribute('x',300+250*Math.cos(a));g.querySelector('text').setAttribute('y',305-250*Math.sin(a));});
  }
  function buildPoleEditor(){
    const select=q('[data-pole-select]');if(select){select.replaceChildren(...poles().map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.label+(p.ru===p.label?'':' / '+p.ru);return o;}));}syncPoleEditor();
  }
  function syncPoleEditor(){
    const p=poles()[selected]||poles()[0];if(q('[data-pole-select]'))q('[data-pole-select]').value=p.id;
    if(q('[data-pole-angle]'))q('[data-pole-angle]').value=p.angle;
    if(q('[data-pole-angle-value]'))q('[data-pole-angle-value]').textContent=(Math.round(p.angle*10)/10)+'°';
    root.dataset.poleAngles=JSON.stringify(Object.fromEntries(poles().map(p=>[p.id,p.angle])));
  }
  function selectPole(id){const i=poles().findIndex(p=>p.id===id);if(i<0)return;selected=i;syncPoleEditor();show(currentModel());}
  function movePole(id,value,fromScene=false){
    if(!poles().some(p=>p.id===id)||!Number.isFinite(value))return;
    poleAngles[mode][id]=((value%360)+360)%360;selected=poles().findIndex(p=>p.id===id);
    if(!fromScene)scene?.setPoleAngle(id,value,false);
    updateFlatPoles();syncPoleEditor();show(currentModel());
  }
  function resetPoles(){poleAngles[mode]={};scene?.setAngles({});updateFlatPoles();syncPoleEditor();show(currentModel());}

  const descriptions={
    telo:['BODY / Тело','Нижняя основа звучания. ORBITAL управляет подъёмом или ослаблением области 100 Гц.'],
    vozduh:['AIR / Воздух','Верхняя полка от 6 кГц. Добавляет или смягчает верхнюю часть звучания.'],
    plotnost:['DENSITY / Плотность','Два связанных участка — 250 и 630 Гц. Меняется насыщенность нижней середины.'],
    prostor:['WIDTH / Ширина сцены','Стереоширина: от более собранного звучания до более широкой сцены. Это отдельный параметр, а не полоса частот.'],
    golos:['VOICE / Голос','Область 3 кГц. Управление присутствием и выразительностью середины.'],
    yarkost:['Яркость','Общая светлота изображения. Её настройка связана с другими параметрами через модель Студии.'],
    kontrast:['Контраст','Соотношение светлых и тёмных участков. Движение точки меняет несколько параметров совместно.'],
    nasyshchennost:['Насыщенность','Выраженность цвета. Одна из шести сторон Студии изображения.'],
    ottenok:['Оттенок','Сдвиг цветового тона. На этой странице видны расчётные значения управления.'],
    teplota:['Теплота','Соотношение тёплого и холодного характера изображения.'],
    gamma:['Гамма','Распределение светлоты средних тонов.']
  };
  function show(m){
    x=m.x;y=m.y;syncPoleEditor();root.dataset.orbitalMode=mode;
    if(q('[data-result-label]'))q('[data-result-label]').textContent=mode==='sound'?'ПЯТЬ СТОРОН / ЖИВОЙ РЕЗУЛЬТАТ':'ШЕСТЬ СТОРОН / ЖИВОЙ РЕЗУЛЬТАТ';
    poles().forEach((p,i)=>{const line=q('[data-flat-ribbon="'+p.id+'"]');if(!line)return;const a=p.angle*Math.PI/180,px=300+m.x*200,py=300-m.y*200,ex=300+200*Math.cos(a),ey=300-200*Math.sin(a);line.setAttribute('d','M'+px+','+py+' Q'+((px+ex)/2+12*Math.sin(a))+','+((py+ey)/2+12*Math.cos(a))+' '+ex+','+ey);line.setAttribute('stroke-width',1+Math.abs(m.steps[i])/6*9);line.setAttribute('stroke-dasharray',m.steps[i]<0?'5 6':'none');line.setAttribute('opacity',.14+Math.min(1,Math.abs(m.steps[i])/6)*.7);});
    if(angle)angle.value=Math.round(m.phi);if(radius)radius.value=Math.round(m.r*100);
    if(q('[data-angle-value]'))q('[data-angle-value]').textContent=Math.round(m.phi)+'°';if(q('[data-radius-value]'))q('[data-radius-value]').textContent=Math.round(m.r*100)+'%';
    root.querySelectorAll('[data-value]').forEach((e,i)=>e.textContent=signed(m.steps[i]));
    root.querySelectorAll('[data-reading-pole]').forEach((b,i)=>{b.setAttribute('aria-pressed',String(i===selected));b.dataset.sign=m.steps[i]<0?'minus':'plus';b.style.setProperty('--strength',Math.min(1,Math.abs(m.steps[i])/6));});
    root.querySelectorAll('[data-fill]').forEach((e,i)=>{const v=m.steps[i],w=Math.min(50,Math.abs(v)/6*50);e.style.width=w+'%';e.style.left=(v<0?50-w:50)+'%';});
    const fp=q('[data-fallback-point]');if(fp){fp.setAttribute('cx',300+x*200);fp.setAttribute('cy',300-y*200);fp.setAttribute('fill','#f5fbff');}
    const pole=poles()[selected]||poles()[0],desc=descriptions[pole.id];scene?.setSelected(selected);
    const axis=q('[data-projection-axis]'),drop=q('[data-projection-drop]'),foot=q('[data-projection-foot]');if(axis){const a=pole.angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),dot=x*dx+y*dy;Object.entries({x1:300-dx*205,y1:300+dy*205,x2:300+dx*205,y2:300-dy*205,stroke:pole.color}).forEach(([k,v])=>axis.setAttribute(k,v));drop.setAttribute('d',`M${300+x*200},${300-y*200}L${300+dot*dx*200},${300-dot*dy*200}`);drop.setAttribute('stroke',pole.color);foot.setAttribute('cx',300+dot*dx*200);foot.setAttribute('cy',300-dot*dy*200);foot.setAttribute('stroke',pole.color);}
    
    const actual=mode==='sound'?soundParameters(m.values)[pole.id].text:`${pole.ru}: ${signed(m.values[selected],1)}`;anatomy?.update(m,pole,selected,actual);if(q('[data-orb-flow-handoff]')){q('[data-orb-flow-handoff]').disabled=mode!=='sound';q('[data-orb-flow-handoff]').textContent=mode==='sound'?'Продолжить в FLOW ↓':'FLOW — для звука';}
    if(q('[data-pole-title]'))q('[data-pole-title]').textContent=desc?.[0]||pole.ru;
    if(q('[data-pole-description]'))q('[data-pole-description]').textContent=desc?.[1]||'Параметр изображения.';
    if(q('[data-actual]')){
      const values=mode==='sound'?soundParameters(m.values):imageParameters(m.values);
      const p=values[pole.id];q('[data-actual]').textContent=mode==='sound'?p.text:`Отсчёт ручки: ${signed(m.values[selected],1)} · параметр ${p.toFixed(3).replace('.',',')}`;
    }
    if(q('[data-flow]'))q('[data-flow]').textContent=`Напор ${m.H.toFixed(2)} · проход ${(m.P*100).toFixed(0)}% · геометрический ход ${m.g.toFixed(3)}`;
    if(q('[data-relation]')){const ps=poles(),a=Math.min(pair[0],ps.length-1),b=Math.min(pair[1],ps.length-1),rho=getKinship(mode,ps[a].id,ps[b].id),w=2*rho*m.u[a]*m.u[b];q('[data-relation]').textContent=`${ps[a].label} ↔ ${ps[b].label}: родство ${signed(rho,3)}; встреча ${signed(w,3)}.`;}
    if(q('[data-state-text]'))q('[data-state-text]').textContent=m.r<.03?'Точка в центре. Вклад сторон равен нулю.':`${mode==='sound'?'Пять сторон звука':'Шесть сторон изображения'} · направление ${Math.round(m.phi)}° · удаление ${Math.round(m.r*100)}%.`;
  }
  function setXY(nx,ny){const m=scene?scene.update(nx,ny,false):currentModel(nx,ny);show(m);}
  build();show(currentModel());
  q('[data-orb-flow-handoff]')?.addEventListener('click',()=>{if(mode==='sound')document.dispatchEvent(new CustomEvent('orbital-to-flow',{detail:{x,y,angles:{...poleAngles.sound},selected:poles()[selected].id}}));});
  q('[data-orb-spread]')?.addEventListener('input',e=>{const value=Number(e.target.value);exploded=value>0;const b=q('[data-action=explode]');if(b){b.setAttribute('aria-pressed',String(exploded));b.textContent=exploded?'Собрать прибор':'Раскрыть слои';}if(exploded&&q('.orb-under-hood'))q('.orb-under-hood').open=true;scene?.setSpread(value/100);q('[data-orb-spread-value]').textContent=value+'%';});
  q('[data-pole-select]')?.addEventListener('change',e=>selectPole(e.target.value));
  q('[data-pole-angle]')?.addEventListener('input',e=>movePole(poles()[selected].id,Number(e.target.value)));
  q('[data-pole-reset]')?.addEventListener('click',resetPoles);
  root.querySelectorAll('[data-pair-a],[data-pair-b]').forEach(select=>select.addEventListener('change',()=>{pair=[Number(q('[data-pair-a]').value),Number(q('[data-pair-b]').value)];if(pair[0]===pair[1]){const other=select.hasAttribute('data-pair-a')?1:0;pair[other]=(pair[other]+1)%poles().length;q(other===0?'[data-pair-a]':'[data-pair-b]').value=String(pair[other]);}if(linkOn)scene?.setPair(...pair);show(currentModel());}));
  [angle,radius].forEach(e=>e?.addEventListener('input',()=>{const a=Number(angle.value)*Math.PI/180,r=Number(radius.value)/100;setXY(Math.cos(a)*r,Math.sin(a)*r);}));
  root.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
    const a=button.dataset.action;if(a==='inspect'){anatomy?.toggleInspect();return;}
    if(a==='reset'){setXY(0,0);return;}
    if(a==='explode'){exploded=!exploded;const hood=q('.orb-under-hood');if(hood)hood.open=exploded;scene?.setExploded(exploded);if(q('[data-orb-spread]'))q('[data-orb-spread]').value=exploded?100:0;if(q('[data-orb-spread-value]'))q('[data-orb-spread-value]').textContent=exploded?'100%':'0%';button.setAttribute('aria-pressed',String(exploded));button.textContent=exploded?'Собрать прибор':'Раскрыть слои';}
    if(a==='flat'){flat=!flat;scene?.setFlat(flat);button.setAttribute('aria-pressed',String(flat));button.textContent=flat?'Объёмный вид':'Вид сверху';}
    if(a==='view'){view=!view;if(scene)scene.dragMode=view?'view':'point';button.setAttribute('aria-pressed',String(view));button.textContent=view?'Жест: поворот':'Жест: точка';}
    if(a==='links'){linkOn=!linkOn;if(linkOn&&q('.orb-under-hood'))q('.orb-under-hood').open=true;button.setAttribute('aria-pressed',String(linkOn));if(linkOn)scene?.setPair(...pair);else scene?.clearPair();q('[data-relation-box]')?.classList.toggle('is-open',linkOn);}
  }));
  root.querySelectorAll('[data-mode]').forEach(button=>button.addEventListener('click',()=>{
    inspecting=false;anatomy?.resetInspect();scene?.setInspection(false);q('[data-action=inspect]')?.setAttribute('aria-pressed','false');if(q('[data-action=inspect]'))q('[data-action=inspect]').textContent='Крупный план';mode=button.dataset.mode;selected=0;pair=mode==='sound'?[2,4]:[0,1];linkOn=false;build();scene?.setMode(mode,poleAngles[mode]);setXY(x,y);
    root.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));root.querySelector('[data-action="links"]')?.setAttribute('aria-pressed','false');q('[data-relation-box]')?.classList.remove('is-open');
    if(q('[data-mode-label]'))q('[data-mode-label]').textContent=mode==='sound'?'ЗВУК · ПЯТЬ СТОРОН':'ИЗОБРАЖЕНИЕ · ШЕСТЬ СТОРОН';
    const lightLink=q('[data-render-toggle]');if(lightLink)lightLink.href=`orbital.html?mode=${mode}${new URLSearchParams(location.search).get('render')==='2d'?'':'&render=2d'}#explore`;
  }));
  if(root.dataset.orbital==='lab'&&new URLSearchParams(location.search).get('mode')==='image')root.querySelector('[data-mode="image"]')?.click();
  const loading=q('[data-loading]'),lightMode=new URLSearchParams(location.search).get('render')==='2d';
  if(lightMode&&q('[data-action=inspect]'))q('[data-action=inspect]').disabled=true;
  if(lightMode&&q('[data-anatomy-inspect]'))q('[data-anatomy-inspect]').disabled=true;
  const renderToggle=q('[data-render-toggle]');if(renderToggle){renderToggle.textContent=lightMode?'Включить объёмную сцену →':'Лёгкая 2D-схема →';renderToggle.href=`orbital.html?mode=${mode}${lightMode?'':'&render=2d'}#explore`;}
  const observer=new IntersectionObserver(async entries=>{if(!entries.some(e=>e.isIntersecting))return;observer.disconnect();try{
    const {OrbitalScene}=await import('./orbital-scene.js?v=20261029-r4');scene=new OrbitalScene(canvas,{mode,x,y,poleAngles:poleAngles[mode],onPoleMove:(id,value)=>movePole(id,value,true),onPoleSelect:selectPole,hero:root.dataset.orbital==='hero',onChange:show});root.classList.add('scene-ready');if(loading)loading.textContent='ЖИВАЯ 3D-СХЕМА';
    scene.setSpread(q('[data-orb-spread]')?Number(q('[data-orb-spread]').value)/100:(exploded?1:0));scene.setInspection(inspecting);scene.setSelected(selected);scene.setFlat(flat);scene.dragMode=view?'view':'point';if(linkOn)scene.setPair(...pair);
  }catch(error){root.classList.add('scene-fallback');if(q('[data-action=inspect]'))q('[data-action=inspect]').disabled=true;if(q('[data-anatomy-inspect]'))q('[data-anatomy-inspect]').disabled=true;if(loading)loading.textContent='ПЛОСКАЯ СХЕМА';root.querySelectorAll('[data-action="explode"],[data-action="flat"],[data-action="view"],[data-action="links"]').forEach(b=>b.hidden=true);console.warn('ORBITAL: доступна плоская схема.',error.message);}}, {rootMargin:'150px'});
  if(lightMode){root.classList.add('scene-fallback');if(loading)loading.textContent='ЛЁГКАЯ 2D-СХЕМА';root.querySelectorAll('[data-action="explode"],[data-action="flat"],[data-action="view"],[data-action="links"]').forEach(b=>b.hidden=true);}else observer.observe(root);
  root.addEventListener('scene-lost',()=>{root.classList.remove('scene-ready');root.classList.add('scene-fallback');if(q('[data-action=inspect]'))q('[data-action=inspect]').disabled=true;if(q('[data-anatomy-inspect]'))q('[data-anatomy-inspect]').disabled=true;if(loading)loading.textContent='ПЛОСКАЯ СХЕМА';});
  root.addEventListener('scene-restored',()=>{root.classList.remove('scene-fallback');root.classList.add('scene-ready');if(q('[data-action=inspect]'))q('[data-action=inspect]').disabled=false;if(q('[data-anatomy-inspect]'))q('[data-anatomy-inspect]').disabled=false;if(loading)loading.textContent='ЖИВАЯ 3D-СХЕМА';});
  canvas.tabIndex=0;
  const keyboardPoint=e=>{const steps={ArrowLeft:[-.04,0],ArrowRight:[.04,0],ArrowUp:[0,.04],ArrowDown:[0,-.04]};if(steps[e.key]){e.preventDefault();const [dx,dy]=steps[e.key];setXY(x+dx,y+dy);}else if(e.key==='Home'){e.preventDefault();setXY(0,0);}};
  canvas.addEventListener('keydown',keyboardPoint);root.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspecting){inspecting=false;anatomy?.resetInspect();scene?.setInspection(false);q('[data-action=inspect]')?.setAttribute('aria-pressed','false');if(q('[data-action=inspect]'))q('[data-action=inspect]').textContent='Крупный план';}});
  if(fallback){
    let dragging=false,dragPole=null;fallback.tabIndex=0;fallback.setAttribute('aria-label','Орбита: белая точка внутри круга, цветные точки двигаются по окружности');
    fallback.addEventListener('keydown',e=>{const g=e.target.closest?.('[data-flat-pole]');if(g&&['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home'].includes(e.key)){e.preventDefault();e.stopPropagation();const id=g.dataset.flatPole,p=poles().find(p=>p.id===id),home=(mode==='sound'?SOUND:IMAGE).find(p=>p.id===id).angle;movePole(id,e.key==='Home'?home:p.angle+(['ArrowRight','ArrowUp'].includes(e.key)?1:-1)*(e.shiftKey?5:1));}else keyboardPoint(e);});
    const local=e=>{const svg=fallback.querySelector('svg'),matrix=svg?.getScreenCTM();return matrix?new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse()):null;};
    const move=e=>{const p=local(e);if(!p)return;if(dragPole){if(Math.hypot(p.x-300,p.y-300)>4)movePole(dragPole,Math.atan2(300-p.y,p.x-300)*180/Math.PI);}else setXY((p.x-300)/200,(300-p.y)/200);};
    fallback.addEventListener('pointerdown',e=>{if(e.button!==0)return;const p=local(e);if(!p)return;dragging=true;dragPole=null;const svg=fallback.querySelector('svg'),matrix=svg.getScreenCTM(),limit=30/Math.hypot(matrix.a,matrix.b);let best=limit;poles().forEach(pole=>{const a=pole.angle*Math.PI/180,d=Math.hypot(p.x-(300+200*Math.cos(a)),p.y-(300-200*Math.sin(a)));if(d<best){best=d;dragPole=pole.id;}});fallback.setPointerCapture(e.pointerId);if(dragPole)selectPole(dragPole);else move(e);});
    fallback.addEventListener('pointermove',e=>{if(dragging)move(e);});
    const end=()=>{dragging=false;dragPole=null;};fallback.addEventListener('pointerup',end);fallback.addEventListener('pointercancel',end);fallback.addEventListener('lostpointercapture',end);
  }
  window.addEventListener('pagehide',e=>{if(!e.persisted)scene?.dispose();},{once:true});
}
