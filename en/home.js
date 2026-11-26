(() => {
  const boxes=[...document.querySelectorAll('.build-checks input')],status=document.getElementById('builder-status'),preview=document.getElementById('preview-modules');
  const names={music:"Music",radio:"Radio",video:"Video",camera:"Camera",geq:'GEq',peq:'PEq',orbital:'ORBITAL'};
  const content=['music','radio','video','camera'],sound=['music','radio','video'];
  function update(changed){
    let selected=boxes.filter(b=>b.checked).map(b=>b.value);
    let note='';
    if(!selected.some(v=>content.includes(v))){if(changed)changed.checked=true;else boxes[0].checked=true;note="At least one section for your media must remain enabled. ";}
    selected=boxes.filter(b=>b.checked).map(b=>b.value);const hasSound=selected.some(v=>sound.includes(v));
    boxes.filter(b=>!content.includes(b.value)).forEach(b=>{b.disabled=!hasSound;});
    selected=boxes.filter(b=>b.checked&&!b.disabled).map(b=>b.value);
    preview.innerHTML='';selected.forEach(v=>{const s=document.createElement('span');s.textContent=names[v];preview.append(s);});
    status.textContent=note+(hasSound?selected.map(v=>names[v]).join(' · ')+". You can change the setup.":"Camera only. Equalizers are available when a section with audio is selected.");
    const art=document.querySelector('.phone-art b');art.textContent=selected.includes('music')?"Your music.":selected.includes('radio')?"Your broadcasts.":selected.includes('video')?"Your video.":"Your images.";
  }
  boxes.forEach(b=>b.addEventListener('change',()=>update(b)));
  document.getElementById('music-only')?.addEventListener('click',()=>{boxes.forEach(b=>b.checked=b.value==='music');update();});
  if(boxes.length)update();
})();
