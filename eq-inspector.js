import {designBand,magnitudeDb,responseAt,responseCombinedAt} from './equalizer-math.js?v=20261029-r4';
export function inspectFrequency(state,frequency){
  const selected=state.bands[state.selected];
  const own=state.bypass?0:magnitudeDb(designBand(selected),frequency);
  const total=responseAt(state,frequency),combined=responseCombinedAt(state,frequency);
  return {own,others:total-own,total,effects:combined-total,combined,coefficients:designBand(selected)};
}
export function createEqInspector(root,onProbe){
  const panel=document.createElement('section');panel.className='eq-inspector';
  panel.setAttribute('aria-label','Из чего складывается отклик');
  panel.innerHTML=`<div class="eq-inspector-head"><div><span class="eyebrow">ПОД ПОВЕРХНОСТЬЮ КРИВОЙ</span><h3>Из полос — в одно целое.</h3></div><output data-probe-hz></output></div><label class="eq-probe-label">Проведите щуп по частотам<input data-eq-probe type="range" min="0" max="1000" value="566" aria-label="Частота измерительного щупа"></label><div class="eq-sum-rows">${[['own','Выбранная полоса'],['others','Остальные полосы'],['effects','GRAVITY + CRYSTAL'],['combined','Итог с эффектами']].map(([id,title])=>`<div class="eq-sum-row" data-sum="${id}"><span>${title}</span><div><i></i></div><output></output></div>`).join('')}</div><p class="eq-probe-copy" data-probe-copy></p><details><summary>Заглянуть в формулу</summary><p>Каждая полоса — фильтр. В каскаде его отклики складываются в децибелах. Выбранная полоса + остальные + эффекты = итог на частоте щупа.</p><code data-eq-coefficients></code></details>`;
  root.querySelector('.eq-theatre').append(panel);
  const input=panel.querySelector('input');input.addEventListener('input',()=>onProbe(20*Math.exp(Number(input.value)/1000*Math.log(1000))));
  return {update(state,frequency){
    const result=inspectFrequency(state,frequency);input.value=Math.log(frequency/20)/Math.log(1000)*1000;
    panel.querySelector('[data-probe-hz]').textContent=frequency>=1000?(frequency/1000).toFixed(2)+' кГц':Math.round(frequency)+' Гц';
    panel.querySelectorAll('[data-sum]').forEach(row=>{const v=result[row.dataset.sum],bar=row.querySelector('i');row.querySelector('output').textContent=(v>0?'+':'')+v.toFixed(2)+' дБ';bar.style.width=Math.min(50,Math.abs(v)/24*50)+'%';bar.style.left=(v<0?50-Math.min(50,Math.abs(v)/24*50):50)+'%';});
    panel.querySelector('[data-probe-copy]').textContent=state.bypass?'Обработка выключена. Итог равен нулю; ручки помнят ваши настройки.':`На этой частоте вклад полосы ${state.selected+1} ${result.own>=0?'поднимает':'ослабляет'} уровень на ${Math.abs(result.own).toFixed(2)} дБ. Остальные полосы тоже влияют на результат.`;
    panel.querySelector('[data-eq-coefficients]').textContent=Object.entries(result.coefficients).map(([k,v])=>`${k} = ${v.toFixed(6)}`).join(' · ');
    panel.dataset.result=JSON.stringify(result);
  }};
}
