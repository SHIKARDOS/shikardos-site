/* Presentation only: no audio, radio, media, visitor tracking or server calls. */
(() => {
  'use strict';
  const S=globalThis.SHIKARDOSSolar;if(!S)return;
  const root=document.documentElement;
  const LOCATION_KEY='shikardos-solar-place-v1',PREVIEW_KEY='shikardos-solar-preview-v1';
  const names={night:"Night",blue:"Blue hour",sunrise:"Dawn",sunset:"Sunset",morning:"Morning",evening:"Evening",day:"Day"};
  let place=S.PLACE,preview=null,previewUntil=0,state,events,eventsKey='',dialog,request=0,timer;
  const read=key=>{try{return JSON.parse(sessionStorage.getItem(key));}catch{return null;}};
  const save=(key,value)=>{try{if(value===null)sessionStorage.removeItem(key);else sessionStorage.setItem(key,JSON.stringify(value));}catch{/* Private browsing: still works for this page. */}};
  function restorePrefs() {
    place=S.PLACE;preview=null;previewUntil=0;
    const stored=read(LOCATION_KEY);
    if(S.validPlace(stored)&&stored.expires>Date.now()) {
      try {new Intl.DateTimeFormat('en',{timeZone:stored.timeZone}).format();place=stored;}catch{save(LOCATION_KEY,null);}
    }else save(LOCATION_KEY,null);
    const savedPreview=read(PREVIEW_KEY);
    if(savedPreview&&Number.isFinite(savedPreview.time)&&Math.abs(savedPreview.time-Date.now())<172800000&&savedPreview.expires>Date.now()){
      preview=savedPreview.time;previewUntil=savedPreview.expires;
    }else save(PREVIEW_KEY,null);
  }
  restorePrefs();
  let clockZone='',clockFormatter;
  function clock(t,rounded=false) {
    if(clockZone!==place.timeZone){clockZone=place.timeZone;clockFormatter=new Intl.DateTimeFormat("en-US",{timeZone:clockZone,hour:'2-digit',minute:'2-digit'});}
    return Number.isFinite(t)?clockFormatter.format(new Date(rounded?Math.round(t/60000)*60000:t)):'—';
  }
  const setText=(selector,text)=>document.querySelectorAll(selector).forEach(el=>{if(el.textContent!==text)el.textContent=text;});
  function updateEvents(time) {
    const key=S.localDateKey(time,place.timeZone)+'|'+place.lat+'|'+place.lon+'|'+place.timeZone;
    if(key!==eventsKey){events=S.solarEvents(key.split('|')[0],place);eventsKey=key;}
  }
  function paint() {
    if(place!==S.PLACE&&place.expires<=Date.now()){place=S.PLACE;save(LOCATION_KEY,null);eventsKey='';}
    if(preview!==null&&previewUntil<=Date.now()){preview=null;save(PREVIEW_KEY,null);}
    const time=preview??Date.now();state=S.lightAt(time,place);updateEvents(time);
    root.dataset.solar='on';root.dataset.solarPhase=state.phase;
    root.dataset.solarTone=state.lightText?'dark':'light';root.dataset.solarMode=preview===null?'live':'preview';
    const variable=(key,value)=>{if(root.style.getPropertyValue(key)!==value)root.style.setProperty(key,value);};
    for(const [key,value]of Object.entries(state.colors))variable('--sun-'+key,value);
    variable('--sun-edge',state.lightText?'#c0e4f02b':'#244e692e');
    variable('--sun-haze',S.mix(state.colors.bg,state.colors.glow,state.night?0:.24));
    root.style.colorScheme=state.lightText?'dark':'light';
    const theme=document.querySelector('meta[name="theme-color"]');if(theme)theme.content=state.colors.bg;
    const placeName=place===S.PLACE?S.PLACE.name:"Your location";
    setText('[data-solar-caption]',(preview===null?'':"Preview · ")+names[state.phase]+' · '+placeName);
    setText('[data-solar-phase-name]',names[state.phase]);setText('[data-solar-place]',placeName);
    setText('[data-solar-clock]',clock(time));
    setText('[data-solar-rise]',clock(events.sunrise,true));setText('[data-solar-set]',clock(events.sunset,true));
    setText('[data-solar-events]',events.polarDay?"The sun does not set":events.polarNight?"The sun does not rise":`Sunrise ${clock(events.sunrise,true)} · Sunset ${clock(events.sunset,true)}`);
    setText('[data-solar-day-note]',place===S.PLACE?"Arkhipo-Osipovka time · UTC+3":"Device time · "+place.timeZone);
    document.querySelectorAll('[data-solar-now]').forEach(el=>{el.hidden=preview===null;});
    if(dialog) {
      dialog.dataset.phase=state.phase;
      const min=Math.max(0,Math.min(1440,(time-events.start)/(events.end-events.start)*1440));
      const slider=dialog.querySelector('[data-solar-scrub]');slider.value=String(Math.round(min));slider.setAttribute('aria-valuetext',clock(time)+', '+names[state.phase]);
      const progress=(time-events.start)/(events.end-events.start);
      dialog.style.setProperty('--solar-x',String(progress*100)+'%');
      dialog.style.setProperty('--solar-y',String(80-Math.max(-12,state.elevation)/90*85)+'%');
      dialog.querySelector('[data-solar-mode]').textContent=preview===null?"Now, following the real sun":"Day preview. Press “Now” to return to the actual time.";
      for(const button of dialog.querySelectorAll('[data-solar-jump]')) {
        const t=jumpTime(button.dataset.solarJump);button.disabled=!Number.isFinite(t);
        button.setAttribute('aria-pressed',String(preview!==null&&Number.isFinite(t)&&Math.abs(time-t)<1000));
      }
      dialog.querySelector('[data-solar-default]').setAttribute('aria-pressed',String(place===S.PLACE));
      dialog.querySelector('[data-solar-locate]').setAttribute('aria-pressed',String(place!==S.PLACE));
      const polar=dialog.querySelector('[data-solar-polar]');polar.hidden=!events.polarDay&&!events.polarNight;
      polar.textContent=events.polarDay?"The sun does not set on this day.":events.polarNight?"The sun does not rise on this day.":'';
    }
  }
  function jumpTime(key) {
    if(key==='night')return events.start;
    if(key==='day')return events.noon;
    return events[key];
  }
  function live() {preview=null;previewUntil=0;save(PREVIEW_KEY,null);paint();}
  function view(time) {if(!Number.isFinite(time))return;preview=time;previewUntil=Date.now()+3600000;save(PREVIEW_KEY,{time,expires:previewUntil});paint();}
  function status(text){setText('[data-solar-status]',text);}
  function resetPlace() {
    request++;place=S.PLACE;save(LOCATION_KEY,null);eventsKey='';live();
    const btn=dialog?.querySelector('[data-solar-locate]');if(btn)btn.disabled=false;
    status("Lighting is following the sun in Arkhipo-Osipovka again.");
  }
  function locate() {
    // Only called by the visitor's explicit click. Never on page load or a timer.
    const id=++request,button=dialog.querySelector('[data-solar-locate]');
    if(!navigator.geolocation||!window.isSecureContext){status("Location is unavailable here. Using Arkhipo-Osipovka.");return;}
    button.disabled=true;status("Your browser will ask permission. Finding your location…");
    navigator.geolocation.getCurrentPosition(position=>{
      if(id!==request)return;button.disabled=false;
      const p={lat:Math.round(position.coords.latitude*100)/100,lon:Math.round(position.coords.longitude*100)/100};
      if(!S.validPlace(p)){resetPlace();status("Could not determine your location. Using Arkhipo-Osipovka.");return;}
      place={...p,name:"Your location",timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC',expires:Date.now()+86400000};
      save(LOCATION_KEY,place);eventsKey='';live();
      status("Done. Lighting is calculated for your location. Coordinates stay in this tab.");
    },error=>{
      if(id!==request)return;button.disabled=false;place=S.PLACE;save(LOCATION_KEY,null);eventsKey='';live();
      status(error.code===1?"Location permission was not granted. Using Arkhipo-Osipovka.":"Location is unavailable. Using Arkhipo-Osipovka; you can try again.");
    },{enableHighAccuracy:false,timeout:10000,maximumAge:3600000});
  }
  function mount() {
    const strip=document.querySelector('.solar-strip');if(!strip)return;
    dialog=document.createElement('dialog');dialog.className='solar-settings';dialog.setAttribute('aria-labelledby','solar-title');
    dialog.innerHTML=`<div class="solar-dialog-head"><span class="solar-kicker">SHIKARDOS LIVING LIGHT</span><button type="button" data-solar-close aria-label="Close lighting settings">✕</button></div>
      <h2 id="solar-title">In rhythm with the sun.</h2><p class="solar-intro">Dawn fills the site with light. Day brings out the colours. Deep blue returns at night.</p>
      <div class="solar-sky" aria-hidden="true"><i class="solar-orb"></i><i class="solar-horizon"></i><span>00:00</span><span>12:00</span><span>24:00</span></div>
      <div class="solar-reading"><div><strong data-solar-phase-name></strong><span data-solar-place></span></div><time data-solar-clock></time></div>
      <p class="solar-events"><span>Sunrise <b data-solar-rise></b></span><span>Sunset <b data-solar-set></b></span></p><p class="solar-zone" data-solar-day-note></p><p class="solar-polar" data-solar-polar hidden></p>
      <div class="solar-place-buttons"><button type="button" data-solar-default>Arkhipo-Osipovka</button><button type="button" data-solar-locate>Use sunlight at my location</button></div>
      <p class="solar-status" data-solar-status role="status"></p>
      <details class="solar-demo"><summary>Explore the changing light</summary><p>Move through the day — the entire page changes its lighting.</p>
      <label>Time of day<input type="range" min="0" max="1440" step="1" value="0" data-solar-scrub></label>
      <div class="solar-jumps"><button type="button" data-solar-jump="sunrise">Dawn</button><button type="button" data-solar-jump="day">Day</button><button type="button" data-solar-jump="sunset">Sunset</button><button type="button" data-solar-jump="night">Night</button></div>
      <button type="button" class="solar-live" data-solar-live>Now · the real sun</button><p data-solar-mode></p></details>
      <p class="solar-privacy">Location is requested only when you press the button, and requires browser permission. Calculations run here; coordinates are not sent to the SHIKARDOS server and are stored until this tab closes, for no more than one day.</p>
      <details class="solar-about"><summary>How solar lighting works</summary><p>Colour follows the Sun’s height above the horizon. Lighting changes faster near sunrise and sunset, and more slowly during the day. The transition is continuous, with no hourly steps.</p><p>The calculation assumes an unobstructed horizon at sea level. Mountains, clouds and weather can change the visible sunrise. For your location, times use your device’s time zone; lighting itself is calculated from the coordinates.</p></details>`;
    document.body.appendChild(dialog);
    strip.querySelector('[data-solar-open]').addEventListener('click',()=>{paint();dialog.showModal();});
    dialog.querySelector('[data-solar-close]').addEventListener('click',()=>dialog.close());
    dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});
    document.querySelectorAll('[data-solar-now]').forEach(el=>el.addEventListener('click',live));
    dialog.querySelector('[data-solar-live]').addEventListener('click',live);
    dialog.querySelector('[data-solar-default]').addEventListener('click',resetPlace);
    dialog.querySelector('[data-solar-locate]').addEventListener('click',locate);
    dialog.querySelector('[data-solar-scrub]').addEventListener('input',e=>view(events.start+Number(e.target.value)/1440*(events.end-events.start)));
    dialog.querySelectorAll('[data-solar-jump]').forEach(button=>button.addEventListener('click',()=>view(jumpTime(button.dataset.solarJump))));
    // The radio itself retains its original map, colour and controls. Only its common header follows the sun.
    paint();strip.hidden=false;
    const update=()=>{if(document.hidden)return;paint();};
    document.addEventListener('visibilitychange',update);
    window.addEventListener('pageshow',()=>{restorePrefs();update();});
    // One-second astronomical samples change by at most one RGB step at this latitude.
    // No render loop, stepped hourly themes or long first-paint transition.
    timer=setInterval(update,1000);
    window.addEventListener('pagehide',()=>clearInterval(timer));
    window.addEventListener('pageshow',e=>{if(e.persisted){clearInterval(timer);timer=setInterval(update,1000);}});
  }
  // Synchronous head script sets the first paint, before body content becomes visible.
  paint();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();
