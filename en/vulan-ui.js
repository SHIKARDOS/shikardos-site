import {vulanPath,teachingWord} from './vulan-model.js?v=20261029-r4';
const root=document.querySelector('[data-vulan]');
if(root){
  const q=s=>root.querySelector(s),canvas=q('canvas'),flat=q('[data-vulan-flat]'),motionMedia=matchMedia('(prefers-reduced-motion: reduce)');
  let settings={file:'cd',dac:'full',depth:'file',level:100},model=vulanPath(settings),scene=null,selected=0,inspect=false,spread=.8,playing=!motionMedia.matches,light=new URLSearchParams(location.search).get('render')==='2d',disposed=false,generation=0,tour=0;
  const titles=["Your recording","From file to PCM","Process or bypass",'VULAN → USB',"External DAC"];
  const descriptions=[()=>`${model.source.label}. The recording format and output mode are different things. Let’s start with what the file contains.`,()=>settings.file==='mp3'?"The decoder produces PCM from MP3. Compression losses are already part of the recording: selecting 32 bits does not restore them.":"The decoder unpacks FLAC into the original PCM samples. FLAC compression does not change their values.",()=>model.processing?`Level ${model.level}%. Sample values change. Return to 100% to explore the path without this processing.`:"Level is 100%, with all other effects in this model disabled. The light path bypasses the level adjustment block.",()=>`${model.output.bits} bits in a slot of ${model.output.bytes} bytes; sample rate ${(model.rate/1000).toLocaleString("en-US")} kHz. ${model.explanation}`,()=>`The DAC converts digital samples into an analogue signal. This demo uses an example of its capabilities; check the player’s “Signal path” for your real setup.`];
  const put=(s,t)=>q(s).textContent=t;
  function select(i){selected=Math.max(0,Math.min(4,i));scene?.select(selected);root.dataset.selectedStage=String(selected);root.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.stage)===selected)));put('[data-vulan-title]',titles[selected]);put('[data-vulan-description]',descriptions[selected]());drawFlat();}
  function drawFlat(){
    flat.innerHTML=`<svg viewBox="0 0 720 520" role="group" aria-label="Five stages of the audio signal path"><defs><linearGradient id="vulan-flat-metal"><stop stop-color="#263e4b"/><stop offset="1" stop-color="#101c25"/></linearGradient></defs><rect x="25" y="25" width="670" height="470" rx="30" fill="url(#vulan-flat-metal)" stroke="#697c86"/><path d="M140 140H360V260H580V390H360" fill="none" stroke="${model.processing?'#74dce4':'#ddc493'}" stroke-width="3"/>${[[140,140],[360,140],[580,260],[580,390],[360,390]].map(([x,y],i)=>`<g role="button" tabindex="0" data-flat-stage="${i}" aria-label="${titles[i]}" transform="translate(${x} ${y})"><path d="M-72 -46H65L78 -33V35L65 48H-72Z" fill="#0c1821" stroke="${i===selected?'#ddc493':'#728e9e'}" stroke-width="${i===selected?3:1}"/><path d="M-63 -${38+spread*18}H60" stroke="#74dce4" opacity=".65"/><text y="-8" text-anchor="middle" fill="#ddc493" font-size="16">0${i+1}</text><text y="20" text-anchor="middle" fill="#dbe9ef" font-size="15">${["FILE",'PCM',"LEVEL",'USB',"DAC"][i]}</text></g>`).join('')}</svg>`;
  }
  function update(){
    model=vulanPath(settings);scene?.setState(model);root.dataset.path=JSON.stringify(model);
    put('[data-vulan-status]',model.status);put('[data-vulan-explanation]',model.explanation);put('[data-vulan-format]',`${model.source.bits||'—'} → ${model.output.bits} bits`);put('[data-vulan-rate]',(model.rate/1000).toLocaleString("en-US")+" kHz");put('[data-vulan-level-value]',model.level+'%');
    root.dataset.preserved=String(model.retained);
    const word=model.source.bits?teachingWord(model.source.bits,model.output.bits,model.level):null;
    const row=(bits,source)=>Array.from({length:32},(_,i)=>{const offset=32-(bits?.length||0),at=i-offset,exists=at>=0;const padded=!source&&exists&&model.padding&&at>=model.source.bits;return `<span class="${!exists?'is-empty':padded?'is-padding':''}" aria-hidden="true">${exists?bits[at]:'·'}</span>`;}).join('');
    q('[data-word-in]').innerHTML=row(word?.input,true);q('[data-word-out]').innerHTML=row(word?.output,false);
    q('[data-word-in]').setAttribute('aria-label',word?"Demo input sample: "+word.input:"MP3 has no original PCM bit depth");q('[data-word-out]').setAttribute('aria-label',word?"Sample after the selected settings: "+word.output:"No original PCM reference is defined");
    put('[data-word-caption]',!word?"No original PCM bits are defined for comparison in the MP3 example. Select the FLAC example.":model.processing?"The positive demo sample is multiplied by the selected level. Its value has changed.":model.lost?"The output word has fewer bits. The least significant part of the original word is truncated.":model.padding?"Gold zeros pad the bit depth. The recording’s significant bits are preserved.":"The demo input and output samples match.");
    select(selected);
  }
  function setInspect(on){inspect=on&&!light;scene?.setInspect(inspect);q('[data-vulan-inspect]').setAttribute('aria-pressed',String(inspect));put('[data-vulan-inspect]',inspect?"Whole signal path":"Inspect this stage");root.dataset.inspection=String(inspect);}
  function syncRender(){root.classList.toggle('vulan-light',light);q('[data-vulan-inspect]').disabled=light;canvas.tabIndex=light?-1:0;canvas.setAttribute('aria-hidden',String(light));flat.setAttribute('aria-hidden',String(!light));put('[data-vulan-render]',light?"3D scene":"Simple diagram");put('[data-vulan-render-label]',light?"SIMPLE DIAGRAM":"LIVE SIGNAL PATH");put('[data-vulan-play]',motionMedia.matches?"Reduced motion":playing?"Pause the light":"Resume the light");q('[data-vulan-play]').setAttribute('aria-pressed',String(playing));q('[data-vulan-play]').disabled=light||motionMedia.matches;}
  async function start(){
    if(light||scene||disposed)return;const token=++generation;
    try{const {VulanScene}=await import('./vulan-scene.js?v=20261029-r4');if(disposed||token!==generation||light)return;
      scene=new VulanScene(canvas,{onSelect:i=>{stopTour();select(i);},onSpread:v=>{spread=v;q('[data-vulan-spread]').value=v*100;put('[data-vulan-spread-value]',Math.round(v*100)+'%');drawFlat();}});scene.setState(model);scene.setSpread(spread);scene.select(selected);scene.setInspect(inspect);scene.setPlaying(playing);root.classList.add('vulan-ready');
    }catch{light=true;scene?.dispose();scene=null;setInspect(false);syncRender();}
  }
  function stopTour(){clearInterval(tour);tour=0;put('[data-vulan-tour]',"Follow a sample");q('[data-vulan-tour]').setAttribute('aria-pressed','false');}
  root.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>{stopTour();select(Number(b.dataset.stage));}));
  flat.addEventListener('click',e=>{const item=e.target.closest('[data-flat-stage]');if(item){stopTour();select(Number(item.dataset.flatStage));}});
  flat.addEventListener('keydown',e=>{const item=e.target.closest('[data-flat-stage]');if(item&&['Enter',' '].includes(e.key)){e.preventDefault();select(Number(item.dataset.flatStage));}});
  for(const [name,key] of [['file','file'],['dac','dac'],['depth','depth']])q(`[data-vulan-${name}]`).addEventListener('change',e=>{settings[key]=e.target.value;update();});
  q('[data-vulan-level]').addEventListener('input',e=>{settings.level=Number(e.target.value);update();});
  q('[data-vulan-spread]').addEventListener('input',e=>{spread=Number(e.target.value)/100;scene?.setSpread(spread);put('[data-vulan-spread-value]',Math.round(spread*100)+'%');drawFlat();});
  q('[data-vulan-inspect]').addEventListener('click',()=>setInspect(!inspect));
  q('[data-vulan-reset]').addEventListener('click',()=>{scene?.reset();setInspect(false);});
  q('[data-vulan-play]').addEventListener('click',()=>{playing=!playing;scene?.setPlaying(playing);syncRender();});
  q('[data-vulan-tour]').addEventListener('click',()=>{if(tour){stopTour();return;}select(0);put('[data-vulan-tour]',"Stop the demonstration");q('[data-vulan-tour]').setAttribute('aria-pressed','true');tour=setInterval(()=>{if(document.hidden){stopTour();return;}if(selected===4){stopTour();return;}select(selected+1);},1500);});
  q('[data-vulan-render]').addEventListener('click',()=>{generation++;scene?.dispose();scene=null;light=!light;root.classList.remove('vulan-ready');setInspect(false);syncRender();if(!light)start();});
  canvas.addEventListener('vulan-scene-error',()=>{light=true;generation++;scene?.dispose();scene=null;setInspect(false);syncRender();});
  canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home'].includes(e.key)){e.preventDefault();stopTour();select(e.key==='Home'?0:(selected+(e.key==='ArrowRight'?1:4))%5);}if(e.key==='Escape')setInspect(false);});
  root.addEventListener('keydown',e=>{if(e.key==='Escape')setInspect(false);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopTour();});
  window.addEventListener('pagehide',e=>{if(e.persisted)return;disposed=true;generation++;stopTour();scene?.dispose();});
  motionMedia.addEventListener('change',()=>{if(motionMedia.matches)playing=false;scene?.setPlaying(playing);syncRender();});
  update();syncRender();
  const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){observer.disconnect();start();}},{rootMargin:'150px'});observer.observe(canvas);
}
