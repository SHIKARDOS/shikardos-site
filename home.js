(() => {
  const boxes=[...document.querySelectorAll('.build-checks input')],status=document.getElementById('builder-status'),preview=document.getElementById('preview-modules');
  const names={music:'Музыка',radio:'Радио',video:'Видео',camera:'Камера',geq:'GEq',peq:'PEq',orbital:'ORBITAL'};
  const content=['music','radio','video','camera'],sound=['music','radio','video'];
  function update(changed){
    let selected=boxes.filter(b=>b.checked).map(b=>b.value);
    let note='';
    if(!selected.some(v=>content.includes(v))){if(changed)changed.checked=true;else boxes[0].checked=true;note='Хотя бы один раздел с вашими материалами остаётся включённым. ';}
    selected=boxes.filter(b=>b.checked).map(b=>b.value);const hasSound=selected.some(v=>sound.includes(v));
    boxes.filter(b=>!content.includes(b.value)).forEach(b=>{b.disabled=!hasSound;});
    selected=boxes.filter(b=>b.checked&&!b.disabled).map(b=>b.value);
    preview.innerHTML='';selected.forEach(v=>{const s=document.createElement('span');s.textContent=names[v];preview.append(s);});
    status.textContent=note+(hasSound?selected.map(v=>names[v]).join(' · ')+'. Состав можно изменить.':'Только камера. Эквалайзеры доступны, когда выбран раздел со звуком.');
    const art=document.querySelector('.phone-art b');art.textContent=selected.includes('music')?'Ваша музыка.':selected.includes('radio')?'Ваш эфир.':selected.includes('video')?'Ваше видео.':'Ваши кадры.';
  }
  boxes.forEach(b=>b.addEventListener('change',()=>update(b)));
  document.getElementById('music-only')?.addEventListener('click',()=>{boxes.forEach(b=>b.checked=b.value==='music');update();});
  if(boxes.length)update();
})();
