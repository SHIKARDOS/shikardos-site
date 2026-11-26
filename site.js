(() => {
  document.documentElement.classList.add('js');
  const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('.site-nav');
  if(toggle&&nav){
    toggle.addEventListener('click',()=>{const open=toggle.getAttribute('aria-expanded')!=='true';toggle.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){toggle.setAttribute('aria-expanded','false');nav.classList.remove('is-open');}});
    nav.addEventListener('click',e=>{if(e.target.closest('a')){toggle.setAttribute('aria-expanded','false');nav.classList.remove('is-open');}});
  }
  let current=location.pathname.replace(/\/$/,'/index.html');
  const section={
    'about.html':'project.html','yuri.html':'project.html','eliar.html':'project.html','lab.html':'project.html',
    'editions.html':'build.html','scene-build.html':'build.html','features.html':'build.html','equalizer.html':'orbital.html',
    'technologies.html':'orbital.html','crystal.html':'orbital.html','vulan.html':'manual/index.html',
    'manual.html':'manual/index.html','manual-full.html':'manual/index.html','manual-orbital.html':'manual/index.html',
    'manual-tech.html':'manual/index.html','manual-tv.html':'manual/index.html','car-beta.html':'build.html',
    'team.html':'project.html','poetry.html':'project.html','member.html':'project.html','books.html':'project.html',
    'craft.html':'project.html','creativity.html':'project.html','grain.html':'project.html','music.html':'manual/index.html',
    'radio-engine.html':'project.html','radio-lab.html':'project.html','obnovlenie-1-2.html':'project.html','obnovlenie-1-2-2.html':'project.html'
  };
  const page=current.split('/').pop();
  if(section[page])current=current.slice(0,current.lastIndexOf('/')+1)+section[page];
  document.querySelectorAll('.site-nav a').forEach(a=>{if(new URL(a.href).pathname===current)a.setAttribute('aria-current','page');});
})();
