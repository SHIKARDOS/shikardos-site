import {EFFECTS,effectModel} from './effect-model.js?v=20261030-tech1';
const root=document.querySelector('[data-effect]');
if(root){
 const kind=root.dataset.effect,profile=EFFECTS[kind],q=s=>root.querySelector(s),canvas=q('canvas'),flat=q('[data-effect-flat]');
 const motionPreference=matchMedia('(prefers-reduced-motion:reduce)');
 let amount=profile.amount,probe=profile.probe,selected=0,spread=0,scene=null,playing=!motionPreference.matches,disposed=false,generation=0,light=false;
 const hz=f=>f>=1000?(f/1000).toFixed(f>=10000?1:2)+" kHz":Math.round(f)+" Hz";
 const fmt=db=>(db>=0?'+':'')+db.toFixed(2)+" dB";
 function draw(){
  const model=effectModel(kind,amount,probe),X=f=>45+Math.log(f/20)/Math.log(1000)*910,Y=g=>250-g*13;
  const path=a=>a.map((v,i)=>(i?'L':'M')+X(model.frequencies[i]).toFixed(2)+','+Y(v).toFixed(2)).join(' ');
  flat.innerHTML=`<svg viewBox="0 0 1000 410" role="img" aria-label="Response ${profile.name} at strength ${Math.round(amount*100)} percent"><defs><linearGradient id="effect-fill" x2="0" y2="1"><stop stop-color="${profile.colour}" stop-opacity=".5"/><stop offset="1" stop-color="${profile.colour}" stop-opacity="0"/></linearGradient></defs>${[-3,0,3,6,9,12].map(db=>`<path d="M45,${Y(db)}H955" stroke="#91b0c3" opacity="${db===0?.4:.13}"/><text x="12" y="${Y(db)+4}" fill="#91b0c3" font-size="13">${db}</text>`).join('')}${[20,100,1000,10000,20000].map(f=>`<path d="M${X(f)},50V330" stroke="#91b0c3" opacity=".1"/><text x="${X(f)}" y="355" text-anchor="middle" fill="#aac4d3" font-size="13">${hz(f)}</text>`).join('')}<path d="${path(model.total)}L955,330H45Z" fill="url(#effect-fill)"/>${spread?model.sections.map((a,i)=>`<path d="${path(a)}" fill="none" stroke="${i===selected?'#fff0cb':profile.colour}" stroke-width="${i===selected?2.5:1}" opacity="${i===selected?1:.4}"/>`).join(''):''}<path d="${path(model.total)}" fill="none" stroke="${profile.colour}" stroke-width="3"/><path d="M${X(probe)},45V330" stroke="#efd8a6" opacity=".7" stroke-dasharray="4 6"/><circle cx="${X(probe)}" cy="${Y(model.db)}" r="8" fill="#ffeac1"/></svg>`;
  q('input[data-effect-amount]').value=String(amount*100);q('[data-effect-amount-value]').textContent=Math.round(amount*100)+'%';
  q('input[data-effect-probe]').value=String(Math.log(probe/20)/Math.log(1000)*1000);q('[data-effect-probe-value]').textContent=hz(probe);
  q('[data-effect-response]').textContent=fmt(model.db);q('[data-effect-amplitude]').textContent=model.amplitude.toFixed(2)+'×';
  q('[data-effect-section-title]').textContent=profile.sections[selected].title;q('[data-effect-section-copy]').textContent=profile.sections[selected].text;
  q('[data-effect-section-frequency]').textContent=hz(profile.sections[selected].frequency);
  q('[data-effect-readout]').textContent=`${profile.name} ${Math.round(amount*100)}% · ${hz(probe)} · ${fmt(model.db)}`;
  root.querySelectorAll('[data-effect-section]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.effectSection)===selected)));
  q('[data-effect-layers]').textContent=spread?"Combine the wave":"Reveal the filters";q('[data-effect-layers]').setAttribute('aria-pressed',String(Boolean(spread)));
  q('[data-effect-compare]').textContent=amount===0?"Restore strength":"Bypass processing";q('[data-effect-compare]').setAttribute('aria-pressed',String(amount===0));
  scene?.setModel(model);scene?.select(selected);
 }
 function syncMotion(){const button=q('[data-effect-motion]');button.disabled=!scene||motionPreference.matches;button.textContent=motionPreference.matches?"Motion is disabled in your system settings":!scene?"Animate in 3D":playing?"Pause the wave":"Animate the wave";button.setAttribute('aria-pressed',String(Boolean(scene)&&playing&&!motionPreference.matches));}
 async function start(){const token=++generation;try{const {createEffectScene}=await import('./effect-scene.js?v=20261030-tech1');if(disposed||token!==generation)return;scene=createEffectScene(canvas,effectModel(kind,amount,probe),s=>{amount=s.amount;probe=s.probe;draw();},value=>{spread=value;draw();});root.classList.add('effect-3d');scene.setPlaying(playing&&!document.body.classList.contains('lira-cinema-open'));scene.setSpread(spread);q('[data-effect-render]').textContent="Simple diagram";syncMotion();}catch{root.classList.remove('effect-3d');q('[data-effect-render]').textContent="Try 3D";syncMotion();}}
 q('input[data-effect-amount]').addEventListener('input',e=>{amount=Number(e.target.value)/100;draw();});
 q('input[data-effect-probe]').addEventListener('input',e=>{probe=20*Math.exp(Number(e.target.value)/1000*Math.log(1000));draw();});
 let previous=amount;
 q('[data-effect-compare]').addEventListener('click',()=>{if(amount===0)amount=previous||profile.amount;else{previous=amount;amount=0;}draw();});
 q('[data-effect-reset]').addEventListener('click',()=>{amount=profile.amount;probe=profile.probe;spread=0;selected=0;scene?.setSpread(0);scene?.reset();draw();});
 q('[data-effect-layers]').addEventListener('click',()=>{spread=spread?0:1;scene?.setSpread(spread);draw();});
 q('[data-effect-motion]').addEventListener('click',e=>{playing=!playing;scene?.setPlaying(playing);syncMotion();});
 q('[data-effect-render]').addEventListener('click',()=>{if(scene){generation++;scene.dispose();scene=null;root.classList.remove('effect-3d');q('[data-effect-render]').textContent="3D scene";syncMotion();}else start();});
 root.querySelectorAll('[data-effect-section]').forEach(button=>button.addEventListener('click',()=>{selected=Number(button.dataset.effectSection);spread=1;scene?.setSpread(1);draw();}));
 canvas.addEventListener('effect-section',e=>{selected=e.detail;draw();});
 canvas.addEventListener('instrument-error',()=>{scene?.dispose();scene=null;root.classList.remove('effect-3d');q('[data-effect-render]').textContent="Try 3D";syncMotion();});
 canvas.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if(e.key==='ArrowUp')amount=Math.min(1,amount+.02);if(e.key==='ArrowDown')amount=Math.max(0,amount-.02);if(e.key==='ArrowRight')probe=Math.min(20000,probe*1.08);if(e.key==='ArrowLeft')probe=Math.max(20,probe/1.08);draw();}});
 document.addEventListener('lira:film-open',()=>scene?.setPlaying(false));
 document.addEventListener('lira:film-close',()=>scene?.setPlaying(playing));
 window.addEventListener('pagehide',e=>{if(!e.persisted){disposed=true;generation++;scene?.dispose();}});
 motionPreference.addEventListener('change',()=>{if(motionPreference.matches)playing=false;scene?.setPlaying(playing);syncMotion();});syncMotion();
  draw();const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'100px'});observer.observe(q('.effect-stage')); 
}
