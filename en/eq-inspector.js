import {designBand,magnitudeDb,responseAt,responseCombinedAt} from './equalizer-math.js?v=20261029-r4';
export function inspectFrequency(state,frequency){
  const selected=state.bands[state.selected];
  const own=state.bypass?0:magnitudeDb(designBand(selected),frequency);
  const total=responseAt(state,frequency),combined=responseCombinedAt(state,frequency);
  return {own,others:total-own,total,effects:combined-total,combined,coefficients:designBand(selected)};
}
export function createEqInspector(root,onProbe){
  const panel=document.createElement('section');panel.className='eq-inspector';
  panel.setAttribute('aria-label',"What makes up the response");
  panel.innerHTML=`<div class="eq-inspector-head"><div><span class="eyebrow">BENEATH THE CURVE</span><h3>Individual bands. One combined response.</h3></div><output data-probe-hz></output></div><label class="eq-probe-label">Move the probe across the frequencies<input data-eq-probe type="range" min="0" max="1000" value="566" aria-label="Measurement probe frequency"></label><div class="eq-sum-rows">${[['own',"Selected band"],['others',"Other bands"],['effects','GRAVITY + CRYSTAL'],['combined',"Result with effects"]].map(([id,title])=>`<div class="eq-sum-row" data-sum="${id}"><span>${title}</span><div><i></i></div><output></output></div>`).join('')}</div><p class="eq-probe-copy" data-probe-copy></p><details><summary>View the formula</summary><p>Each band is a filter. In a cascade, their responses add in decibels. Selected band + other bands + effects = the result at the probe frequency.</p><code data-eq-coefficients></code></details>`;
  root.querySelector('.eq-theatre').append(panel);
  const input=panel.querySelector('input');input.addEventListener('input',()=>onProbe(20*Math.exp(Number(input.value)/1000*Math.log(1000))));
  return {update(state,frequency){
    const result=inspectFrequency(state,frequency);input.value=Math.log(frequency/20)/Math.log(1000)*1000;
    panel.querySelector('[data-probe-hz]').textContent=frequency>=1000?(frequency/1000).toFixed(2)+" kHz":Math.round(frequency)+" Hz";
    panel.querySelectorAll('[data-sum]').forEach(row=>{const v=result[row.dataset.sum],bar=row.querySelector('i');row.querySelector('output').textContent=(v>0?'+':'')+v.toFixed(2)+" dB";bar.style.width=Math.min(50,Math.abs(v)/24*50)+'%';bar.style.left=(v<0?50-Math.min(50,Math.abs(v)/24*50):50)+'%';});
    panel.querySelector('[data-probe-copy]').textContent=state.bypass?"Processing is off. The total is zero; the controls remember your settings.":`At this frequency, the band’s contribution ${state.selected+1} ${result.own>=0?"raises":"reduces"} the level by ${Math.abs(result.own).toFixed(2)} dB. The other bands also affect the result.`;
    panel.querySelector('[data-eq-coefficients]').textContent=Object.entries(result.coefficients).map(([k,v])=>`${k} = ${v.toFixed(6)}`).join(' · ');
    panel.dataset.result=JSON.stringify(result);
  }};
}
