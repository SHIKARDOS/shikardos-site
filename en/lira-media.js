const players=new Set();
const filmURL=new URL("/assets/video/lira-build-92c26aaa.mp4",import.meta.url).href;
const posterURL=new URL("/assets/lira-official.png",import.meta.url).href;
const clock=s=>{const n=Math.max(0,Math.floor(Number(s)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');};

// A recorded introduction, started only by the visitor's invitation. One media
// element serves both the native view and the 3D texture, so voices never double.
export function mountLiraMedia(root,{mount,toolsParent,before=null,onFrame=()=>{}}){
  const video=document.createElement('video');video.className='lira-film';video.preload='none';video.playsInline=true;video.controls=true;video.poster=posterURL;video.hidden=true;video.setAttribute('aria-label',"Lira — “Build your SHIKARDOS” video introduction");
  const marker=document.createComment('lira-film-home');mount.append(video,marker);
  const tools=document.createElement('div');tools.className='lira-film-tools';tools.innerHTML="<p class=\"lira-film-status\" role=\"status\">Press the button to start the video introduction.</p><div class=\"lira-film-buttons\"><button type=\"button\" data-film-play disabled>Continue</button><button type=\"button\" data-film-repeat disabled>Restart</button><button type=\"button\" data-film-sound disabled aria-pressed=\"false\">Mute</button><button type=\"button\" data-film-large disabled>Expand ↗</button></div><output class=\"lira-film-time\">0:00 / 1:34</output>";
  if(before)toolsParent.insertBefore(tools,before);else toolsParent.append(tools);
  const q=s=>tools.querySelector(s),dialog=document.createElement('dialog');dialog.className='lira-film-dialog';dialog.innerHTML="<div class=\"lira-film-dialog-head\"><strong>Lira · Build your SHIKARDOS</strong><button type=\"button\" aria-label=\"Close Lira’s expanded view\">Close ×</button></div><div class=\"lira-film-dialog-body\"></div><p>Video introduction. Lira’s voice and intelligence in the player are still in development.</p>";root.append(dialog);
  let invited=false,generation=0,frame=0,raf=0,disposed=false,message='';const cleanups=[];
  function listen(target,event,fn){target.addEventListener(event,fn);cleanups.push(()=>target.removeEventListener(event,fn));}
  function sync(){
    const ready=video.readyState>=2&&video.videoWidth>0;video.hidden=!(invited&&(ready||dialog.open));mount.classList.toggle('lira-film-visible',invited&&ready);tools.classList.toggle('is-invited',invited);
    root.dataset.liraVideoState=!invited?'idle':video.error?'error':video.ended?'ended':!video.paused?'playing':video.readyState<2&&video.currentSrc?'loading':'paused';
    q('.lira-film-status').textContent=!invited?"Press the button to start the video introduction.":message||(video.error?"The video could not open. Press “Restart” to try again.":video.ended?"The video has ended. You can watch it again.":!video.paused?"Lira · video introduction":video.readyState<2?"Preparing the video introduction…":"Video paused.");
    q('[data-film-play]').textContent=video.ended?"Replay":video.paused?"Continue":"Pause";q('[data-film-sound]').textContent=video.muted?"Unmute":"Mute";q('[data-film-sound]').setAttribute('aria-pressed',String(video.muted));
    tools.querySelectorAll('button').forEach(b=>b.disabled=!invited);q('.lira-film-time').textContent=clock(video.currentTime)+' / '+clock(Math.ceil(Number.isFinite(video.duration)?video.duration:93.971));if(!dialog.open)onFrame();
  }
  function stopFrames(){if(frame&&video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(frame);frame=0;cancelAnimationFrame(raf);raf=0;}
  function watch(){
    if(disposed||!invited||video.paused||video.ended||frame||raf)return;
    if(video.requestVideoFrameCallback)frame=video.requestVideoFrameCallback(()=>{frame=0;if(!dialog.open)onFrame();watch();});
    else raf=requestAnimationFrame(()=>{raf=0;if(!dialog.open)onFrame();watch();});
  }
  function pause(){generation++;video.pause();stopFrames();sync();}
  function play(restart=false){
    if(!invited||disposed)return;for(const other of players)if(other!==api)other.pause();message='';
    if(!video.getAttribute('src')||video.error){video.src=filmURL;video.load();}
    if(restart||video.ended)try{video.currentTime=0;}catch{}
    const token=++generation;
    video.play().then(()=>{if(token!==generation||!invited){video.pause();return;}watch();sync();}).catch(error=>{if(token!==generation||!invited)return;message=error.name==='NotAllowedError'?"Your browser is waiting for you to press “Continue”.":"The video has not started yet. Press “Restart” to try again.";sync();});sync();
  }
  function show(on){
    if(invited===on)return;invited=on;message='';
    if(on)play(true);
    else{pause();if(dialog.open)dialog.close();video.removeAttribute('src');video.load();sync();}
  }
  const api={video,show,pause,repeat:()=>play(true),dispose(){if(disposed)return;show(false);disposed=true;stopFrames();players.delete(api);cleanups.forEach(fn=>fn());video.remove();tools.remove();dialog.remove();}};players.add(api);
  listen(q('[data-film-play]'),'click',()=>video.paused||video.ended?play(video.ended):pause());listen(q('[data-film-repeat]'),'click',()=>play(true));listen(q('[data-film-sound]'),'click',()=>{video.muted=!video.muted;sync();});
  listen(q('[data-film-large]'),'click',()=>{if(!invited)return;dialog.querySelector('.lira-film-dialog-body').append(video);dialog.showModal();sync();});
  listen(dialog.querySelector('button'),'click',()=>dialog.close());listen(dialog,'click',e=>{if(e.target===dialog)dialog.close();});listen(dialog,'close',()=>{mount.insertBefore(video,marker);sync();});
  for(const event of ['loadeddata','loadedmetadata','timeupdate','pause','ended','volumechange','error','waiting'])listen(video,event,()=>{if(video.paused||video.ended)stopFrames();sync();});
  listen(video,'playing',()=>{if(!invited){video.pause();return;}message='';watch();sync();});
  listen(document,'visibilitychange',()=>{if(document.hidden&&!video.paused)pause();});listen(window,'pagehide',e=>{pause();if(!e.persisted)api.dispose();});
  sync();return api;
}
