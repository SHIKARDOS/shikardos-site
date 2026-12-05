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
