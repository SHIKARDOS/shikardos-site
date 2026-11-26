import {LIRA_INTRO} from './lira-intro-config.js?v=20261030-seam4';
const root=document.querySelector('[data-lira-arrival]');
if(root){
  const video=root.querySelector('video'),canvas=root.querySelector('[data-lira-projector]'),call=root.querySelector('[data-lira-call]'),repeat=root.querySelector('[data-lira-repeat]'),seek=root.querySelector('[data-lira-seek]'),status=root.querySelector('[data-lira-phase]'),time=root.querySelector('[data-lira-time]'),large=root.querySelector('[data-lira-large]');
  let film=new URL(LIRA_INTRO.film,import.meta.url).href;
  let scene,invited=false,desired=false,token=0,lastSecond=-1,disposed=false;
  const clock=s=>`${Math.floor((s||0)/60)}:${String(Math.floor((s||0)%60)).padStart(2,'0')}`;
  function syncTime(t,p){
    root.dataset.liraArrivalProgress=p.toFixed(3);
    const d=Number.isFinite(video.duration)?video.duration:LIRA_INTRO.duration;
    if(Math.floor(t)!==lastSecond||video.ended){time.textContent=`${clock(video.ended?Math.round(d):t)} / ${clock(Math.round(d))}`;lastSecond=Math.floor(t);}
    seek.max=String(d);if(!seek.matches(':active'))seek.value=String(t);seek.disabled=!invited||!Number.isFinite(video.duration);
  }
  function sync(){
    root.dataset.liraVideoState=!invited?'idle':video.error?'error':video.ended?'ended':video.paused?'paused':'playing';
    call.textContent=!invited?'Позвать Лиру':video.error?'Повторить':video.ended?'Посмотреть ещё раз':desired?'Пауза':'Продолжить';
    repeat.disabled=!invited;large.disabled=!scene&&!root.classList.contains('projection-fallback');
    status.textContent=!invited?'По вашему приглашению':video.error?'Видео не открылось. Попробуйте ещё раз.':video.ended?'Знакомство можно посмотреть ещё раз':video.paused&&!desired?'Видео на паузе':video.currentTime<LIRA_INTRO.arrivalSeconds?'Лира появляется из света':'Лира знакомится с вами';
    syncTime(video.currentTime,Number(root.dataset.liraArrivalProgress)||0);
    scene?.setPlaying(desired&&!video.paused&&!video.ended);scene?.refresh();
  }
  function pause(){++token;desired=false;video.pause();sync();}
  function play(restart=false){
    invited=true;desired=true;root.classList.add('lira-invited');
    if(!video.getAttribute('src')||video.error){video.src=film;video.load();}
    if(restart||video.ended)video.currentTime=0;
    scene?.invite();const attempt=++token;
    video.play().then(()=>{if(disposed||!desired){video.pause();return;}if(attempt!==token)return;sync();}).catch(()=>{if(attempt!==token)return;desired=false;sync();status.textContent='Нажмите «Продолжить», чтобы запустить видео.';});sync();
  }
  document.addEventListener('lira:film-open',()=>{if(desired)pause();});
  call.addEventListener('click',()=>!invited||!desired||video.ended||video.error?play(video.ended):pause());
  repeat.addEventListener('click',()=>play(true));
  seek.addEventListener('input',()=>{if(Number.isFinite(video.duration)){video.currentTime=Number(seek.value);scene?.refresh();}});
  for(const event of ['loadeddata','loadedmetadata','seeked','timeupdate','error'])video.addEventListener(event,sync);
  video.addEventListener('playing',()=>{desired=true;sync();});
  for(const event of ['pause','ended'])video.addEventListener(event,()=>{desired=false;sync();});
  large.addEventListener('click',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await root.requestFullscreen();}catch{status.textContent='Развёрнутый просмотр недоступен.';}});
  document.addEventListener('fullscreenchange',()=>{large.textContent=document.fullscreenElement?'Свернуть ↙':'Крупнее ↗';});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&desired)pause();});
  window.addEventListener('pagehide',e=>{pause();if(e.persisted)return;disposed=true;scene?.dispose();video.removeAttribute('src');video.load();});
  import('./lira-scene.js?v=20261030-seam4').then(({createLiraProjection})=>{if(disposed)return;scene=createLiraProjection(canvas,video,syncTime);root.dataset.liraRenderer='projection';call.disabled=false;large.disabled=false;sync();}).catch(()=>{root.dataset.liraRenderer='native';root.classList.add('projection-fallback');film=new URL(LIRA_INTRO.fallback,import.meta.url).href;video.controls=true;call.disabled=false;large.disabled=false;sync();});
}
