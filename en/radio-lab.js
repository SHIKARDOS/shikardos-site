import {mountRadarInstrument} from './radar-instrument.js?v=20261029-r4';
/* Original, deterministic educational model. No fetch, media, sockets or station URLs. */
export const FIRST_SOUND_THRESHOLD_MS = 2000;
export const SCENARIO_DURATION_MS = 20000;
const RESPONSE_LIMIT_MS = 3000;
const sourceBase = [
  {id:'A',ttfb:237,burst:0,gap:120,x:292,y:242},
  {id:'B',ttfb:510,burst:700,gap:260,x:454,y:218},
  {id:'C',ttfb:820,burst:2100,gap:90,x:512,y:330},
  {id:'D',ttfb:365,burst:300,gap:550,x:410,y:450},
  {id:'E',ttfb:1320,burst:1200,gap:250,x:276,y:422},
  {id:'F',ttfb:690,burst:1400,gap:180,x:237,y:320}
];
export function makeScenario(kind = 'steady') {
  if (!['steady','delay','gaps'].includes(kind)) throw new RangeError('Unknown scenario');
  let seed = 0x5348494b;
  const next = () => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) / 4294967296; };
  const longGaps = [240,2900,300,2800,1800,2850];
  return sourceBase.map((base,index) => {
    const variation = index === 0 ? 0 : Math.round(next() * 30);
    const raw = kind === 'delay' ? Math.round(base.ttfb * 2.8 + 180 + index * 37 + variation) : base.ttfb + variation + (kind === 'gaps' ? 80 : 0);
    const responded = raw <= RESPONSE_LIMIT_MS;
    const burst = kind === 'delay' ? Math.round(base.burst * .55) : kind === 'gaps' && index === 5 ? 0 : base.burst;
    return Object.freeze({id:base.id,index,x:base.x,y:base.y,responded,ttfbMs:responded ? raw : null,burstMs:burst,maxGapMs:kind === 'gaps' ? longGaps[index] : kind === 'delay' ? base.gap + 750 : base.gap,responseAt:600 + index * 720,soundAt:6200 + index * 720,qualityAt:11800 + index * 1350});
  });
}
export function firstSoundMs(record, burst = record.burstMs) {
  return record.responded ? record.ttfbMs + Math.max(0, FIRST_SOUND_THRESHOLD_MS - burst) : null;
}
export function audibleGapMs(record) {
  return record.responded && record.maxGapMs > FIRST_SOUND_THRESHOLD_MS + record.burstMs ? record.maxGapMs : 0;
}
export function snapshot(records, elapsed) {
  const time = Math.max(0, Math.min(SCENARIO_DURATION_MS, elapsed));
  const rows = records.map(record => {
    const answered = time >= record.responseAt;
    const soundKnown = answered && record.responded && time >= record.soundAt;
    const qualityKnown = soundKnown && time >= record.qualityAt;
    const bucket = !answered ? 2 : record.responded ? 0 : 3;
    const sound = soundKnown ? firstSoundMs(record) : null;
    const gap = qualityKnown ? audibleGapMs(record) : 0;
    const rank = answered && record.responded ? firstSoundMs(record, soundKnown ? record.burstMs : 0) + gap : null;
    return {record,answered,soundKnown,qualityKnown,bucket,sound,gap,rank};
  });
  const fastest = rows.filter(row => row.answered && row.record.responded).sort((a,b) => a.record.ttfbMs-b.record.ttfbMs)[0];
  return {time,rows,phase:time === 0 ? 'idle' : time >= SCENARIO_DURATION_MS ? 'complete' : time < 5500 ? 'response' : time < 11000 ? 'sound' : 'quality',answered:rows.filter(row=>row.answered && row.record.responded).length,silent:rows.filter(row=>row.answered && !row.record.responded).length,smooth:rows.filter(row=>row.qualityKnown && row.gap === 0).length,gaps:rows.filter(row=>row.qualityKnown && row.gap > 0).length,fastest:fastest?.record || null};
}
export function rankedIds(rows) {
  return [...rows].sort((a,b) => a.bucket-b.bucket || (a.rank ?? Infinity)-(b.rank ?? Infinity) || a.record.index-b.record.index).map(row=>row.record.id);
}
export function modelPace(row, time) {
  if (!time || time >= SCENARIO_DURATION_MS) return 0;
  if (time < 5500) return .8;
  if (!row.record.responded || !row.soundKnown) return 0;
  const local = time - row.record.soundAt;
  if (local < 600) return 2.4;
  const gapStart = 12000 + (row.record.index % 2) * 350;
  if (time >= gapStart && time < gapStart + row.record.maxGapMs) return 0;
  return 1 + Math.sin(local / 950 + row.record.index) * .08;
}

function startInterface() {
  const lab = document.getElementById('radar-lab');
  if (!lab) return;
  const $ = selector => lab.querySelector(selector);
  const $$ = selector => [...lab.querySelectorAll(selector)];
  const put = (selector,value) => { const element=$(selector); const next=String(value); if(element && element.textContent!==next) element.textContent=next; };
  const sec = ms => (ms / 1000).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2}) + " s";
  const milliseconds = ms => ms.toLocaleString("en-US") + " ms";
  const names = {steady:"Stable",delay:"Delay",gaps:"Pauses"};
  const phaseText = {
    idle:["00 / INTRODUCTION","Your list comes first.","Choose a condition and start the simulated scan."],
    response:["01 / FIRST BYTE","Who responded?","Data starts arriving. The response is already visible; the sound estimate appears at the next step."],
    sound:["02 / FIRST SOUND","A buffer is needed.","The initial data portion reduces the wait. Time to sound: response time plus the missing part of the two-second buffer."],
    quality:["03 / STREAM TEST","Will it survive a pause?","We compare the longest pause with the startup threshold and the initial data portion combined."],
    complete:["03 / RESULT","Now the order is visible.","Responding sources are ranked by time to sound, taking pauses into account. This is the result of the teaching model."]
  };
  let kind='steady',records=makeScenario(kind),elapsed=0,selected='A',running=false,visible=true,lastTick=0,lastUi=0,raf=0,timer=0,angle=0,sorted=false,previousPhase='idle';
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const rowElements=new Map(),dotElements=new Map();
  const list=$('[data-source-list]');
  const ns='http://www.w3.org/2000/svg';
  records.forEach(record=>{
    const li=document.createElement('li'); li.className='rl-source'; li.dataset.id=record.id;
    const button=document.createElement('button'); button.type='button'; button.dataset.source=record.id; button.setAttribute('aria-pressed',String(record.id===selected));
    button.innerHTML='<span class="rl-source-order"></span><span><span class="rl-source-name"></span><span class="rl-source-state"></span></span><span class="rl-source-value"><span data-row-value></span><small data-row-unit></small></span>';
    button.querySelector('.rl-source-name').textContent="Source "+record.id;
    button.addEventListener('click',()=>selectSource(record.id));
    li.append(button);list.append(li);rowElements.set(record.id,li);
    const group=document.createElementNS(ns,'g');group.classList.add('rl-dot');group.setAttribute('role','button');group.setAttribute('tabindex','0');group.setAttribute('aria-label',"Source metrics "+record.id);group.setAttribute('aria-pressed',String(record.id===selected));group.dataset.id=record.id;
    for(const [className,r,fill] of [['rl-dot-hit',22,'transparent'],['rl-dot-ring',15,'none'],['rl-dot-core',4,'']]){const circle=document.createElementNS(ns,'circle');circle.setAttribute('cx',record.x);circle.setAttribute('cy',record.y);circle.setAttribute('r',r);circle.classList.add(className);if(fill)circle.setAttribute('fill',fill);group.append(circle);}
    const label=document.createElementNS(ns,'text');label.setAttribute('x',record.x+20);label.setAttribute('y',record.y+5);label.textContent=record.id;group.append(label);
    group.addEventListener('click',()=>selectSource(record.id));
    group.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();selectSource(record.id);}});
    $('[data-planet-dots]').append(group);dotElements.set(record.id,group);
  });
  const instrument=mountRadarInstrument(lab,{onSelect:selectSource});
  function selectSource(id){selected=id;const next=render();drawMotion(next.active,0);}
  function stopClock(){if(raf)cancelAnimationFrame(raf);if(timer)clearTimeout(timer);raf=0;timer=0;lastTick=0;}
  function isActive(){return running && visible && !document.hidden && elapsed<SCENARIO_DURATION_MS;}
  function status(message){put('[data-control-status]',message);}
  function controls(){
    $('[data-pause]').disabled=!running;
    $('[data-start]').disabled=running;
    put('[data-start]',elapsed>=SCENARIO_DURATION_MS?"Replay the scenario":elapsed>0?"Continue":"Run the scenario");
    $('[data-step]').disabled=elapsed>=SCENARIO_DURATION_MS;
    $('[data-sort]').disabled=elapsed<SCENARIO_DURATION_MS;
    put('[data-running-label]',running?(visible&&!document.hidden?"RUNNING":"PAUSED"):elapsed>=SCENARIO_DURATION_MS?"DONE":elapsed>0?"PAUSED":"READY");
  }
  function reorder(ids,animate=true){
    const before=new Map([...rowElements].map(([id,element])=>[id,element.getBoundingClientRect().top]));
    const focused=list.contains(document.activeElement)?document.activeElement:null;
    ids.forEach(id=>list.append(rowElements.get(id)));
    if(focused)focused.focus({preventScroll:true});
    ids.forEach((id,index)=>{
      const element=rowElements.get(id);element.querySelector('.rl-source-order').textContent=String(index+1).padStart(2,'0');
      const offset=before.get(id)-element.getBoundingClientRect().top;
      if(animate&&!reduced.matches&&Math.abs(offset)>1&&typeof element.animate==='function')element.animate([{transform:'translateY('+offset+'px)'},{transform:'translateY(0)'}],{duration:650,easing:'cubic-bezier(.2,.7,.2,1)'});
    });
    put('[data-order-label]',sorted?"ORDERED BY RESULT":"ORIGINAL ORDER");
    put('[data-sort]',sorted?"Original order":"By result");
    $('[data-sort]').setAttribute('aria-pressed',String(sorted));
  }
  function sourceState(row){return !row.answered?"Waiting for the next step":!row.record.responded?"No response within 3 s":row.qualityKnown?(row.gap>0?"Pause exceeds buffer":"Steady in this run"):row.soundKnown?"Time to audio calculated":"Response received";}
  function render(){
    const view=snapshot(records,elapsed);const phase=phaseText[view.phase];
    put('[data-phase-number]',phase[0]);put('[data-phase-title]',phase[1]);put('[data-phase-copy]',phase[2]);
    for(const metric of ['answered','silent','smooth','gaps'])put('[data-count="'+metric+'"]',view[metric]);
    view.rows.forEach(row=>{
      const element=rowElements.get(row.record.id),button=element.querySelector('button'),dot=dotElements.get(row.record.id);
      const state=!row.answered?'waiting':!row.record.responded?'silent':row.qualityKnown?(row.gap>0?'gaps':'quality'):'responded';
      element.dataset.state=state;dot.dataset.state=state;
      const isSelected=row.record.id===selected;button.setAttribute('aria-pressed',String(isSelected));dot.setAttribute('aria-pressed',String(isSelected));
      element.querySelector('.rl-source-state').textContent=sourceState(row);
      element.querySelector('[data-row-value]').textContent=!row.answered?'—':!row.record.responded?"Timed out":row.soundKnown?sec(row.sound):milliseconds(row.record.ttfbMs);
      element.querySelector('[data-row-unit]').textContent=!row.answered?"no data yet":!row.record.responded?"in this model":row.soundKnown?"until first audio":"first response";
    });
    const active=view.rows.find(row=>row.record.id===selected),record=active.record;
    put('[data-detail-title]',"Source "+selected);put('[data-detail-state]',sourceState(active));
    put('[data-detail="ttfb"]',active.answered?(record.responded?milliseconds(record.ttfbMs):"Timed out"):'—');
    put('[data-detail="sound"]',active.soundKnown?sec(active.sound):'—');
    put('[data-detail="burst"]',active.soundKnown?sec(record.burstMs):'—');
    put('[data-detail="gap"]',active.qualityKnown?sec(record.maxGapMs):'—');
    const reserve=FIRST_SOUND_THRESHOLD_MS+record.burstMs;
    $('[data-radar-burst]').value=String(record.burstMs);$('[data-radar-gap]').value=String(record.maxGapMs);put('[data-radar-burst-value]',sec(record.burstMs));put('[data-radar-gap-value]',sec(record.maxGapMs));instrument.update(view,selected);
    put('[data-reserve]',active.soundKnown?sec(reserve):'—');put('[data-gap-label]',active.qualityKnown?sec(record.maxGapMs):'—');
    // One shared 0..6 second scale makes reserve and gap visually comparable.
    $('[data-buffer-reserve]').style.width=(active.soundKnown?reserve/6000*100:0)+'%';
    $('[data-buffer-gap]').style.left=(active.qualityKnown?Math.min(100,record.maxGapMs/6000*100):0)+'%';
    $('[data-buffer-gap]').style.opacity=active.qualityKnown?'1':'0';
    put('[data-buffer-copy]',active.qualityKnown?(active.gap>0?"Pause "+sec(record.maxGapMs)+" longer than the buffer "+sec(reserve)+". This pause is added to the ranking time.":"Pause "+sec(record.maxGapMs)+" fits within the buffer "+sec(reserve)+". It adds no waiting time in this run."):active.soundKnown?"Starting threshold of 2 s + initial portion "+sec(record.burstMs)+" = buffer "+sec(reserve)+'.':"A buffer helps keep playback going when incoming data pauses.");
    put('[data-formula]',active.soundKnown?milliseconds(record.ttfbMs)+" + max(0, 2.00 s − "+sec(record.burstMs)+') = '+sec(active.sound)+(active.qualityKnown?" · Including pauses: "+sec(active.rank):''):active.answered&&!record.responded?"In this model, the first byte did not arrive within 3 s. This says nothing about the availability of any real source.":"Time to audio = response time + time to fill the starting buffer.");
    put('[data-fastest]',view.fastest?"Fastest response: source "+view.fastest.id+' · '+milliseconds(view.fastest.ttfbMs)+". This is the time to the first byte.":"A quick response does not always mean the audio starts quickly.");
    $('[data-timeline]').value=String(elapsed/1000);
    put('[data-clock]',(elapsed/1000).toLocaleString("en-US",{minimumFractionDigits:1,maximumFractionDigits:1})+" / 20 s");
    if(view.phase==='complete'&&previousPhase!=='complete'){
      sorted=true;reorder(rankedIds(view.rows));running=false;stopClock();
      put('[data-sort-note]',"The model scan is complete. The order changed once; you can restore the original order.");status("The demo scenario is complete. The list is sorted by result.");
    }else if(view.phase!=='complete'&&sorted){sorted=false;reorder(records.map(item=>item.id),false);put('[data-sort-note]',"Rows stay in place during the scan. Results are sorted when it finishes.");}
    previousPhase=view.phase;controls();
    return {view,active};
  }
  function drawMotion(active,dt){
    const pace=isActive()?modelPace(active,elapsed):0;
    if(!reduced.matches&&pace>0)angle=(angle+dt/1000*72*pace)%360;
    $('[data-beam]').setAttribute('transform','rotate('+(reduced.matches?0:angle)+' 380 320)');
    $('[data-beam]').setAttribute('opacity',pace>0 ? (reduced.matches ? .26 : Math.min(.8,.4+pace*.2)) : 0);
    $('[data-transfer]').setAttribute('opacity',pace>0&&!reduced.matches ? .7 : 0);
    $('[data-transfer]').setAttribute('stroke-dashoffset',String(-angle*.7));
    instrument.motion(angle,pace);
    put('[data-intake]',elapsed===0?"MODEL INPUT: —":pace>0?"MODEL INPUT: "+pace.toLocaleString("en-US",{minimumFractionDigits:1,maximumFractionDigits:1})+'×':"MODEL INPUT: PAUSED");
  }
  function schedule(){
    if(!isActive()||raf||timer)return;
    const active=snapshot(records,elapsed).rows.find(row=>row.record.id===selected);
    if(reduced.matches||modelPace(active,elapsed)===0)timer=setTimeout(()=>{timer=0;tick(performance.now());},reduced.matches?250:120);
    else raf=requestAnimationFrame(now=>{raf=0;tick(now);});
  }
  function tick(now){
    if(!isActive()){lastTick=0;return;}
    const dt=lastTick?Math.min(250,now-lastTick):0;lastTick=now;elapsed=Math.min(SCENARIO_DURATION_MS,elapsed+dt);
    let active;
    if(now-lastUi>=100||elapsed>=SCENARIO_DURATION_MS){active=render().active;lastUi=now;}
    else active=snapshot(records,elapsed).rows.find(row=>row.record.id===selected);
    drawMotion(active,dt);schedule();
  }
  function pause(message="Scenario paused. Metrics and position are saved."){
    running=false;stopClock();const state=render();drawMotion(state.active,0);status(message);
  }
  function reset(){
    running=false;stopClock();elapsed=0;angle=0;sorted=false;previousPhase='idle';records=makeScenario(kind);reorder(records.map(record=>record.id),false);
    const state=render();drawMotion(state.active,0);put('[data-sort-note]',"Rows stay in place during the scan. Results are sorted when it finishes.");status("Scenario “"+names[kind]+"” is ready. All numbers come from the demo model.");
  }
  for(const [selector,key] of [['[data-radar-burst]','burstMs'],['[data-radar-gap]','maxGapMs']])$(selector).addEventListener('input',event=>{
    running=false;stopClock();const value=Number(event.target.value);records=records.map(record=>record.id===selected?Object.freeze({...record,[key]:value}):record);
    elapsed=Math.max(elapsed,records.find(record=>record.id===selected).qualityAt);const state=render();drawMotion(state.active,0);status("You are changing the conditions for demo source "+selected+". Result recalculated; no network connection is made.");
  });
  $('[data-start]').addEventListener('click',()=>{
    if(elapsed>=SCENARIO_DURATION_MS)reset();running=true;lastTick=performance.now();controls();status("Demo scenario “"+names[kind]+"” is running. You can pause it at any time.");schedule();
  });
  $('[data-pause]').addEventListener('click',()=>pause());
  $('[data-reset]').addEventListener('click',reset);
  $('[data-step]').addEventListener('click',()=>{
    running=false;stopClock();elapsed=elapsed<5500?5500:elapsed<11000?11000:SCENARIO_DURATION_MS;
    const state=render();drawMotion(state.active,0);if(elapsed<SCENARIO_DURATION_MS)status("The next stage is open. The scenario is paused for inspection.");
  });
  $('[data-timeline]').addEventListener('input',event=>{
    running=false;stopClock();elapsed=Number(event.target.value)*1000;const state=render();drawMotion(state.active,0);if(elapsed<SCENARIO_DURATION_MS)status("Position selected on the timeline. Press “Continue” to animate.");
  });
  $('[data-sort]').addEventListener('click',()=>{
    if(elapsed<SCENARIO_DURATION_MS)return;sorted=!sorted;reorder(sorted?rankedIds(snapshot(records,elapsed).rows):records.map(record=>record.id));
    status(sorted?"The list is now sorted by the demo model’s results.":"Original order A–F restored. Metrics are saved.");
  });
  $$('[data-scenario]').forEach(button=>button.addEventListener('click',()=>{
    kind=button.dataset.scenario;$$('[data-scenario]').forEach(item=>item.setAttribute('aria-pressed',String(item===button)));reset();
  }));
  lab.addEventListener('keydown',event=>{
    const button=event.target.closest('[data-scenario]');if(!button)return;
    const buttons=$$('[data-scenario]'),index=buttons.indexOf(button);let next;
    if(event.key==='ArrowRight')next=(index+1)%buttons.length;if(event.key==='ArrowLeft')next=(index-1+buttons.length)%buttons.length;
    if(event.key==='Home')next=0;if(event.key==='End')next=buttons.length-1;
    if(next!==undefined){event.preventDefault();buttons[next].focus();buttons[next].click();}
  });
  function resumeVisibility(){stopClock();controls();if(isActive()){lastTick=performance.now();schedule();}}
  document.addEventListener('visibilitychange',resumeVisibility);
  if('IntersectionObserver'in window)new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;resumeVisibility();},{threshold:0.01}).observe(lab);
  reduced.addEventListener('change',()=>{stopClock();const state=render();drawMotion(state.active,0);if(isActive()){lastTick=performance.now();schedule();}});
  window.addEventListener('pagehide',stopClock);
  window.addEventListener('pageshow',()=>{if(isActive()){lastTick=performance.now();schedule();}});
  lab.hidden=false;reorder(records.map(record=>record.id),false);render();
}
if(typeof document!=='undefined')startInterface();
