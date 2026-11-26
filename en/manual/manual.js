(() => {
  'use strict';
  const search = document.getElementById('manual-search');
  const device = document.getElementById('device');
  const topic = document.getElementById('topic');
  const chapters = [...document.querySelectorAll('.chapter')];
  const lessons = [...document.querySelectorAll('.lesson')];
  const panel = document.querySelector('.filter-panel');
  const status = document.getElementById('search-status');
  const empty = document.getElementById('empty');
  const normalize = value => value.toLowerCase().replaceAll('ё','е').replace(/[^\p{L}\p{N}\s-]/gu,' ').trim();
  const index = new Map(lessons.map(item => [item, normalize(`${item.textContent} ${item.dataset.keywords || ''}`)]));
  const aliases = { "dac":["dac",'dac','usb'], "headphones":["headphone",'bluetooth',"dac"], "not playing":["no sound","silence","not playing"], "missing":["hidden","build","checkbox"], "flash drive":["folder","file"], "dsd":['dsd','dop'], "orbital":['orbital',"orbit"], "equalizer":["equalizer",'eq'], "update":["updat","beta","version"], "gain":['gain'], "crossfeed":['xfeed','crossfeed',"crossfeed"], "preamp":['preamp',"preamp"], "loud":['loud'], "reverb":['reverb',"reverberation"], "equalizer not working":["sound does not change","apply equalizer"] };
  const hits=document.createElement('nav');hits.className='manual-search-hits';hits.setAttribute('aria-label',"Matching instructions");hits.hidden=true;panel.append(hits);
  let debounce;
  let filteredBySearch = false;
  function matches(text, query) {
    if (!query) return true;
    if (text.includes(query)) return true;
    const extra = aliases[query];
    if (extra?.some(term => text.includes(term))) return true;
    return query.split(/\s+/).every(term => {
      const variants=/^телевизор/.test(term)?["television",'tv']:/^эквалайзер/.test(term)?["equalizer",'eq']:/^наушник/.test(term)?["headphone"]:/^фотограф/.test(term)?["photo","picture","snapshot"]:[term];
      return variants.some(word=>text.includes(word));
    });
  }
  function filter(sync=true) {
    const query = normalize(search.value);
    let visible = 0;
    for (const item of lessons) {
      const chapter = item.closest('.chapter');
      const allowedDevice = device.value === 'all' || item.dataset.devices.split(' ').includes(device.value);
      const allowedTopic = topic.value === 'all' || chapter.dataset.topic === topic.value;
      const found = matches(index.get(item), query);
      item.hidden = !(allowedDevice && allowedTopic && found);
      if (!item.hidden) {
        visible++;
        if(query) item.open = true;
      }
    }
    for (const chapter of chapters) {
      const count = [...chapter.querySelectorAll('.lesson')].filter(item => !item.hidden).length;
      chapter.hidden = count === 0;
      const link = document.querySelector(`[data-toc="${chapter.id}"]`);
      if(link) link.hidden = count === 0;
    }
    document.querySelectorAll('[data-control-group]').forEach(g=>{g.hidden=![...g.querySelectorAll('.lesson')].some(l=>!l.hidden);});
    if(!query && filteredBySearch) lessons.forEach(item => { item.open = false; });
    filteredBySearch = Boolean(query);
    status.textContent = `${visible} of ${lessons.length} instructions${query ? ` · «${search.value.trim()}»` : ''}`;
    empty.hidden = visible !== 0;
    document.getElementById('clear-search').hidden = !search.value;
    hits.replaceChildren();hits.hidden=!query;
    if(query){
      const score=l=>{const title=normalize(l.querySelector('.lesson-title').textContent);return title.includes(query)?3:query.split(/\s+/).every(w=>title.includes(w))?2:1;};
      const found=lessons.filter(l=>!l.hidden).sort((a,b)=>score(b)-score(a));
      for(const l of found.slice(0,8)){const a=document.createElement('a');a.href='#'+l.id;a.textContent=l.querySelector('.lesson-title').textContent;hits.append(a);}
      if(found.length>8){const a=document.createElement('a');a.href='#book';a.textContent=`All results below (${found.length}) ↓`;hits.append(a);}
      if(!found.length){const hint=document.createElement('p');hint.textContent="Nothing found. Try a label from the player screen or clear the filters.";const clear=document.createElement('button');clear.type='button';clear.textContent="Clear search and filters";clear.addEventListener('click',()=>{reset();search.focus();});hits.append(hint,clear);}
    }
    if(sync){const u=new URL(location.href);for(const [key,val] of [['q',search.value.trim()],['device',device.value],['topic',topic.value]]){if(val&&val!=='all')u.searchParams.set(key,val);else u.searchParams.delete(key);}history.replaceState(history.state,'',u);}
  }
  function reset() {
    search.value = ''; device.value = 'all'; topic.value = 'all'; filter();
  }
  function revealHash() {
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    if(!id) return;
    const anchorAliases = {sostav:'your-shikardos'};
    const target = document.getElementById(anchorAliases[id] || id);
    if(!target) return;
    for(let p=target;p;p=p.parentElement){if(p.tagName==='DETAILS')p.open=true;}
    if(target.classList.contains('chapter') || target.classList.contains('lesson')) {
      if(target.hidden || target.closest('.chapter')?.hidden) reset();
      if(target.classList.contains('lesson')) target.open = true;
      requestAnimationFrame(() => target.scrollIntoView({block:'start'}));
    }
  }
  search.addEventListener('input',() => {clearTimeout(debounce); debounce = setTimeout(filter,100);});
  search.addEventListener('keydown',event => {if(event.key === 'Escape') { search.value = '';filter(); }});
  device.addEventListener('change',()=>filter()); topic.addEventListener('change',()=>filter());
  document.getElementById('clear-search').addEventListener('click',() => {search.value = '';filter();search.focus();});
  document.getElementById('reset-filters').addEventListener('click',reset);
  document.getElementById('empty-reset').addEventListener('click',reset);
  window.addEventListener('hashchange',revealHash);
  // Native anchors stay useful when a visitor repeats the current link.
  document.addEventListener('click',event => {
    const link = event.target.closest('a[href^="#"]');
    if(!link) return;
    const target = document.getElementById(link.getAttribute('href').slice(1));
    if(target){for(let p=target;p;p=p.parentElement){if(p.tagName==='DETAILS')p.open=true;}}
    if(target?.classList.contains('lesson')) {if(target.hidden || target.closest('.chapter').hidden) reset();target.open = true;}
  });
  if(window.matchMedia('(max-width:760px)').matches) document.getElementById('toc').open = false;
  if('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if(entry.isIntersecting) {
        document.querySelectorAll('[data-toc]').forEach(link => link.classList.toggle('active',link.dataset.toc === entry.target.id));
      }
    },{rootMargin:'-8% 0px -75% 0px',threshold:0});
    chapters.forEach(chapter => observer.observe(chapter));
  }
  function restore(){const u=new URL(location.href);search.value=u.searchParams.get('q')||'';for(const [key,select] of [['device',device],['topic',topic]]){const v=u.searchParams.get(key)||'all';select.value=[...select.options].some(o=>o.value===v)?v:'all';}filter(false);revealHash();}
  window.addEventListener('popstate',restore);
  panel.hidden = false; restore();
})();
