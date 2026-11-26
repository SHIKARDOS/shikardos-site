// Recorded films, opened by invitation. No microphone, chat or background media.
const filmsURL=new URL('data/lira-films.json',import.meta.url);
filmsURL.searchParams.set('v','20261030-films2');
let catalogPromise,dialog,video,returnFocus,playGeneration=0;
const absolute=path=>new URL(path,import.meta.url).href;
const clock=value=>{const seconds=Math.round(value);return `${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,'0')}`;};
function setMessage(text){dialog.querySelector('[data-cinema-status]').textContent=text;}
function close(){if(dialog?.open)dialog.close();}
function build(){
  dialog=document.createElement('dialog');dialog.className='lira-cinema';dialog.setAttribute('aria-labelledby','lira-cinema-title');
  dialog.innerHTML=`<div class="lira-cinema-shell"><header><span>LIRA EXPLAINS</span><button type="button" data-cinema-close aria-label="Close Lira’s story">Close ×</button></header><div class="lira-cinema-body"><div class="lira-cinema-stage"><video playsinline controls preload="none" aria-label="Lira’s video story"></video><div class="lira-cinema-origin" aria-hidden="true"></div></div><aside><span class="eyebrow" data-cinema-kind></span><h2 id="lira-cinema-title"></h2><p data-cinema-description></p><p class="lira-cinema-note">An original video introducing Lira’s character and ideas. The video does not listen to you or control the player.</p><a class="button" data-cinema-follow></a><button type="button" class="lira-cinema-restart" data-cinema-restart>Watch from the start ↺</button><p role="status" data-cinema-status></p></aside></div></div>`;
  document.body.append(dialog);video=dialog.querySelector('video');
  dialog.querySelector('[data-cinema-close]').addEventListener('click',close);
  dialog.addEventListener('click',e=>{if(e.target===dialog)close();});
  dialog.addEventListener('close',()=>{++playGeneration;video.pause();video.removeAttribute('src');video.load();document.body.classList.remove('lira-cinema-open');document.dispatchEvent(new CustomEvent('lira:film-close'));returnFocus?.focus({preventScroll:true});});
  dialog.querySelector('[data-cinema-restart]').addEventListener('click',()=>{video.currentTime=0;play();});
  dialog.querySelector('[data-cinema-follow]').addEventListener('click',e=>{
    const link=e.currentTarget,view=link.dataset.eqView;
    if(new URL(link.href).pathname===location.pathname&&!location.pathname.endsWith('/equalizer.html')){e.preventDefault();close();document.querySelector(new URL(link.href).hash||'#main')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});return;}
    if(view&&location.pathname.endsWith('/equalizer.html')){
      const control=document.querySelector(`[data-eq-view="${view}"]`);
      if(control){e.preventDefault();close();control.click();document.querySelector('#eq-lab')?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});control.focus({preventScroll:true});}
    }
  });
  video.addEventListener('playing',()=>setMessage("Lira is speaking. Pause and volume controls are below the video."));
  video.addEventListener('pause',()=>{if(dialog.open&&!video.ended)setMessage("Paused. You can continue from here.");});
  video.addEventListener('ended',()=>setMessage("The story has ended. Watch it again or continue exploring the site."));
  video.addEventListener('error',()=>setMessage("The video could not open. Try again or use the file link on the card."));
  document.addEventListener('visibilitychange',()=>{if(document.hidden)video.pause();});
  window.addEventListener('pagehide',()=>{video.pause();if(dialog.open)close();});
}
function play(){
  const attempt=++playGeneration;
  video.play().then(()=>{if(attempt!==playGeneration)return;if(!dialog.open)video.pause();}).catch(()=>{if(attempt===playGeneration)setMessage("Press ▶ on the video to continue with sound.");});
}
async function openFilm(button){
  if(button.disabled)return;
  button.disabled=true;const previous=button.textContent;button.textContent="Preparing the story…";
  try{
    catalogPromise??=fetch(filmsURL,{cache:'no-cache'}).then(r=>{if(!r.ok)throw Error('catalog');return r.json();}).catch(e=>{catalogPromise=null;throw e;});
    const catalog=await catalogPromise,film=catalog.films.find(f=>f.id===button.dataset.liraFilm);if(!film)throw Error('film');
    if(!dialog)build();
    document.dispatchEvent(new CustomEvent('lira:film-open'));video.pause();returnFocus=button;
    dialog.querySelector('h2').textContent=film.title;dialog.querySelector('[data-cinema-kind]').textContent=`${film.kind} · ${clock(film.duration)}`;
    dialog.querySelector('[data-cinema-description]').textContent=film.description;
    const link=dialog.querySelector('[data-cinema-follow]');link.textContent=film.followLabel;link.href=absolute(film.follow);link.dataset.eqView=film.eqView||'';
    dialog.style.setProperty('--cinema-art',`url("${absolute(film.poster)}")`);
    dialog.style.setProperty('--cinema-colour',film.colour);
    video.poster=absolute(film.poster);video.src=absolute(film.web);video.load();setMessage("Starting the story…");
    if(!dialog.open)dialog.showModal();document.body.classList.add('lira-cinema-open');play();
  }catch{
    let message=button.parentElement.querySelector('[data-film-error]');
    if(!message){message=document.createElement('p');message.dataset.filmError='';message.setAttribute('role','status');button.after(message);}
    message.textContent="The story has not opened yet. Try again or use “Open video”.";
  }finally{button.disabled=false;button.textContent=previous;}
}
document.querySelectorAll('[data-lira-film]').forEach(button=>button.addEventListener('click',()=>openFilm(button)));
