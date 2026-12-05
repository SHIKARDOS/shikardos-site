(() => {
  document.documentElement.classList.add('js');
  const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('.site-nav');
  document.querySelectorAll('.nav-more-toggle').forEach(button=>button.addEventListener('click',()=>{const parent=button.closest('.nav-more'),open=!parent.classList.contains('is-open');parent.classList.toggle('is-open',open);button.setAttribute('aria-expanded',String(open));}));
  document.addEventListener('click',e=>{if(!e.target.closest('.nav-more'))document.querySelectorAll('.nav-more.is-open').forEach(parent=>{parent.classList.remove('is-open');parent.querySelector('.nav-more-toggle')?.setAttribute('aria-expanded','false');});});
  if(toggle&&nav){
    toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){toggle.setAttribute('aria-expanded','false');nav.classList.remove('is-open');document.querySelectorAll('.nav-more.is-open').forEach(parent=>{parent.classList.remove('is-open');parent.querySelector('.nav-more-toggle')?.setAttribute('aria-expanded','false');});}});
    nav.addEventListener('click',e=>{if(e.target.closest('a')){toggle.setAttribute('aria-expanded','false');nav.classList.remove('is-open');}});
  }
  let current=location.pathname.replace(/\/$/,'/index.html');
  const section={
    'project.html':'about.html','yuri.html':'about.html','eliar.html':'about.html','lab.html':'about.html',
    'editions.html':'build.html','scene-build.html':'build.html','features.html':'build.html','equalizer.html':'equalizers.html',
    'sound.html':'equalizers.html','technologies.html':'equalizers.html','gravity.html':'equalizers.html','crystal.html':'equalizers.html','vulan.html':'equalizers.html',
    'manual.html':'manual/index.html','manual-full.html':'manual/index.html','manual-orbital.html':'manual/index.html',
    'manual-tech.html':'manual/index.html','manual-tv.html':'manual/index.html','car-beta.html':'build.html',
    'shalash.html':'shalash.html','shalash':'shalash.html','team.html':'about.html','poetry.html':'about.html','member.html':'about.html','books.html':'about.html',
    'craft.html':'about.html','creativity.html':'about.html','grain.html':'about.html','music.html':'manual/index.html',
    'radio-engine.html':'about.html','radio-lab.html':'about.html','obnovlenie-1-2.html':'about.html','obnovlenie-1-2-2.html':'about.html'
  };
  const page=current.split('/').pop();
  if(current.includes('/manual/')){
    const root=current.slice(0,current.lastIndexOf('/manual/')+1);
    current=root+(/^(graphic|parametric|orbital)-equalizer\.html$/.test(page)?'equalizers.html':'manual/index.html');
  }else if(section[page])current=current.slice(0,current.lastIndexOf('/')+1)+section[page];
  document.querySelectorAll('.site-nav a').forEach(a=>{if(new URL(a.href).pathname===current)a.setAttribute('aria-current','page');});
})();

// Счётчики «Уникальных посетителей» и «Скачиваний плеера» — те же, что в прежнем site.js: числа хранит
// api/site-numbers.php (он же засчитывает посещение), скачивания засчитывает download.php (слово Юрия 30.10.2026).
(() => {
  const src=(document.currentScript&&document.currentScript.src)||location.origin+'/';
  // Там, где ещё подключён прежний site.js, счётчик показывает он сам.
  if([...document.scripts].some(s=>/(^|\/)site\.js(\?|$)/.test(s.getAttribute('src')||'')))return;
  const footer=document.querySelector('.site-footer .footer-inner')||document.querySelector('.site-footer')||document.querySelector('footer');
  if(!footer||document.querySelector('.site-stats'))return;
  const en=(document.documentElement.lang||'ru').startsWith('en');
  const fmt=x=>Number.isFinite(Number(x))?Number(x).toLocaleString(en?'en-US':'ru-RU'):'—';
  const box=document.createElement('div');
  box.className='site-stats';
  box.setAttribute('aria-label',en?'Site statistics':'Статистика сайта');
  box.style.cssText='display:flex;flex-wrap:wrap;gap:.4rem 1.4rem;margin-top:1rem;font-size:.8rem;opacity:.72;letter-spacing:.02em';
  box.innerHTML='<span class="site-stat">'+(en?'Unique visitors':'Уникальных посетителей')+' <strong data-stat-visitors>—</strong></span>'+
    '<span class="site-stat">'+(en?'Player downloads':'Скачиваний плеера')+' <strong data-stat-downloads>—</strong></span>';
  footer.appendChild(box);
  fetch(new URL('api/site-numbers.php',src),{cache:'no-store',credentials:'same-origin'})
    .then(r=>{if(!r.ok)throw new Error('HTTP '+r.status);return r.json();})
    .then(n=>{box.querySelector('[data-stat-visitors]').textContent=fmt(n.uniqueVisitors);box.querySelector('[data-stat-downloads]').textContent=fmt(n.downloads);})
    .catch(()=>{box.hidden=true;});
})();
