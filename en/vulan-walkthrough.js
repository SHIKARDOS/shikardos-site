import {vulanPath} from './vulan-model.js?v=20261029-r4';
const root=document.querySelector('[data-vulan]'),area=document.querySelector('[data-vulan-cases]');
if(root&&area){
 const q=s=>root.querySelector(s);
 const cases={clean:{file:'cd',depth:'file',dac:'full',level:100},wide:{file:'cd',depth:'24',dac:'full',level:100},narrow:{file:'studio',depth:'16',dac:'full',level:100},changed:{file:'studio',depth:'24',dac:'full',level:70}};
 const settings=()=>({file:q('[data-vulan-file]').value,depth:q('[data-vulan-depth]').value,dac:q('[data-vulan-dac]').value,level:Number(q('[data-vulan-level]').value)});
 function sync(){const s=settings(),m=vulanPath(s);area.querySelector('strong').textContent=`${m.source.bits??'MP3'} → ${m.output.bits} bits · ${m.status}`;area.querySelector('[data-case-explanation]').textContent=m.explanation;area.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Object.entries(cases[b.dataset.vulanCase]).every(([k,v])=>s[k]===v))));}
 area.querySelectorAll('button').forEach(button=>button.addEventListener('click',()=>{const s=cases[button.dataset.vulanCase];for(const key of ['file','depth','dac','level']){const input=q(`[data-vulan-${key}]`);input.value=s[key];input.dispatchEvent(new Event(key==='level'?'input':'change',{bubbles:true}));}sync();root.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'start'});}));
 for(const key of ['file','depth','dac','level'])q(`[data-vulan-${key}]`).addEventListener(key==='level'?'input':'change',sync);
 sync();
}
