(() => {
  const root=document.querySelector('.sound-guide-page');if(!root)return;
  const input=root.querySelector('#control-search'),cards=[...root.querySelectorAll('[data-guide-card]')];
  const norm=s=>s.toLocaleLowerCase('ru').replaceAll('ё','е').trim();
  let group='all';
  function filter(){
    const words=norm(input.value).split(/\s+/).filter(Boolean);let count=0;
    for(const card of cards){const text=norm(card.textContent+' '+card.dataset.search);card.hidden=!(group==='all'||card.dataset.group===group)||!words.every(w=>text.includes(w));if(!card.hidden)count++;}
    root.querySelector('[data-guide-status]').textContent=`Найдено: ${count} из ${cards.length}`;
    root.querySelector('.guide-empty').hidden=count!==0;
    root.querySelectorAll('[data-group-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.groupFilter===group)));
  }
  input.addEventListener('input',filter);
  root.querySelectorAll('[data-group-filter]').forEach(b=>b.addEventListener('click',()=>{group=b.dataset.groupFilter;filter();}));
  root.querySelector('[data-guide-reset]').addEventListener('click',()=>{group='all';input.value='';filter();input.focus();});
  root.querySelector('[data-guide-search]').hidden=false;filter();
})();
