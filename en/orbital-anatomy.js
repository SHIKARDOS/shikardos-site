// Geometric projection is explanatory; calculate() remains the single source
// of ORBITAL strengths. Moving a pole rotates its axis, not the formula.
export function poleProjection(x,y,angle){
  if(![x,y,angle].every(Number.isFinite))throw new TypeError('Finite projection coordinates required');
  const a=angle*Math.PI/180,dx=Math.cos(a),dy=Math.sin(a),dot=x*dx+y*dy;
  return {x:dot*dx,y:dot*dy,dot,dx,dy};
}
export function createOrbitalAnatomy(root,onInspect){
  const panel=document.createElement('section');panel.className='orb-anatomy';panel.setAttribute('aria-label',"How movement becomes a setting");
  panel.innerHTML=`<header><div><span class="eyebrow">INSIDE ORBITAL</span><h3 data-anatomy-name>BODY</h3></div><button type="button" data-anatomy-inspect aria-pressed="false">Inspect a dimension</button></header><div class="orb-anatomy-steps"><div><span>01 · Direction</span><output data-anatomy-direction></output><small>Towards a dimension increases it; away decreases it.</small></div><div><span>02 · Strength and relationships</span><output data-anatomy-strength></output><small>Distance sets the input. Relationships limit the combined intensity.</small></div><div><span>03 · Result</span><output data-anatomy-result></output><small>Control the selected dimension.</small></div></div><p data-anatomy-copy></p><button type="button" class="orb-flow-handoff" data-orb-flow-handoff>Continue in FLOW ↓</button>`;
  const visual=root.querySelector('.lab-visual'),relation=root.querySelector('[data-relation-box]'),stack=document.createElement('div');stack.className='orb-analysis-stack';const shell=document.createElement('details');shell.className='orb-under-hood';const summary=document.createElement('summary');summary.textContent="How movement becomes a setting";shell.append(summary,stack);visual?.append(shell);if(relation)stack.append(relation);stack.append(panel);
  let inspecting=false;const button=panel.querySelector('button');
  function toggleInspect(){inspecting=!inspecting;button.setAttribute('aria-pressed',String(inspecting));button.textContent=inspecting?"Whole Orbit":"Inspect a dimension";onInspect(inspecting);}
  button.addEventListener('click',toggleInspect);
  return {toggleInspect,update(m,pole,index,actual){
    panel.style.setProperty('--side',pole.color);panel.querySelector('[data-anatomy-name]').textContent=pole.label.toLowerCase()===pole.ru.toLowerCase()?pole.ru:pole.label+' / '+pole.ru;
    const u=m.u[index]||0;panel.querySelector('[data-anatomy-direction]').textContent=(u>0?'+':'')+u.toFixed(2);
    panel.querySelector('[data-anatomy-strength]').textContent=`${Math.round(m.r*100)}% · throughput ${Math.round(m.P*100)}%`;
    panel.querySelector('[data-anatomy-result]').textContent=(m.steps[index]>0?'+':'')+m.steps[index].toFixed(2)+" steps";
    panel.querySelector('[data-anatomy-copy]').textContent=actual;
    panel.dataset.direction=u.toFixed(6);panel.dataset.steps=m.steps[index].toFixed(6);
  },resetInspect(){inspecting=false;button.setAttribute('aria-pressed','false');button.textContent="Inspect a dimension";}};
}
