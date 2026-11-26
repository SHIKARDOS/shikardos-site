import {vulanPath,teachingWord} from './vulan-model.js?v=20261029-r4';
const root=document.querySelector('[data-vulan]');
if(root){
  const q=s=>root.querySelector(s),canvas=q('canvas'),flat=q('[data-vulan-flat]'),motionMedia=matchMedia('(prefers-reduced-motion: reduce)');
  let settings={file:'cd',dac:'full',depth:'file',level:100},model=vulanPath(settings),scene=null,selected=0,inspect=false,spread=.8,playing=!motionMedia.matches,light=new URLSearchParams(location.search).get('render')==='2d',disposed=false,generation=0,tour=0;
  const titles=['Ваша запись','Из файла — в PCM','Обработать или пропустить','VULAN → USB','Внешний ЦАП'];
  const descriptions=[()=>`${model.source.label}. Формат записи и режим выхода — разные вещи. Начнём с того, что содержится в файле.`,()=>settings.file==='mp3'?'Декодер получает PCM из MP3. Потери сжатия уже относятся к самой записи: выбор 32 бит их не возвращает.':'Декодер распаковывает FLAC в исходные PCM-отсчёты. Сжатие FLAC не меняет их значения.',()=>model.processing?`Уровень ${model.level}%. Значения отсчётов меняются. Верните 100%, чтобы исследовать путь без этой обработки.`:'Уровень 100%, остальные эффекты в этой модели выключены. Световая дорога обходит блок изменения уровня.',()=>`${model.output.bits} бит в ячейке ${model.output.bytes} байта; частота ${(model.rate/1000).toLocaleString('ru-RU')} кГц. ${model.explanation}`,()=>`ЦАП превращает цифровые отсчёты в аналоговый сигнал. В этой демонстрации выбран пример его возможностей; реальный тракт смотрите в «Пути сигнала» плеера.`];
  const put=(s,t)=>q(s).textContent=t;
  function select(i){selected=Math.max(0,Math.min(4,i));scene?.select(selected);root.dataset.selectedStage=String(selected);root.querySelectorAll('[data-stage]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.stage)===selected)));put('[data-vulan-title]',titles[selected]);put('[data-vulan-description]',descriptions[selected]());drawFlat();}
  function drawFlat(){
    flat.innerHTML=`<svg viewBox="0 0 720 520" role="group" aria-label="Пять этапов звукового тракта"><defs><linearGradient id="vulan-flat-metal"><stop stop-color="#263e4b"/><stop offset="1" stop-color="#101c25"/></linearGradient></defs><rect x="25" y="25" width="670" height="470" rx="30" fill="url(#vulan-flat-metal)" stroke="#697c86"/><path d="M140 140H360V260H580V390H360" fill="none" stroke="${model.processing?'#74dce4':'#ddc493'}" stroke-width="3"/>${[[140,140],[360,140],[580,260],[580,390],[360,390]].map(([x,y],i)=>`<g role="button" tabindex="0" data-flat-stage="${i}" aria-label="${titles[i]}" transform="translate(${x} ${y})"><path d="M-72 -46H65L78 -33V35L65 48H-72Z" fill="#0c1821" stroke="${i===selected?'#ddc493':'#728e9e'}" stroke-width="${i===selected?3:1}"/><path d="M-63 -${38+spread*18}H60" stroke="#74dce4" opacity=".65"/><text y="-8" text-anchor="middle" fill="#ddc493" font-size="16">0${i+1}</text><text y="20" text-anchor="middle" fill="#dbe9ef" font-size="15">${['ФАЙЛ','PCM','УРОВЕНЬ','USB','ЦАП'][i]}</text></g>`).join('')}</svg>`;
  }
  function update(){
    model=vulanPath(settings);scene?.setState(model);root.dataset.path=JSON.stringify(model);
    put('[data-vulan-status]',model.status);put('[data-vulan-explanation]',model.explanation);put('[data-vulan-format]',`${model.source.bits||'—'} → ${model.output.bits} бит`);put('[data-vulan-rate]',(model.rate/1000).toLocaleString('ru-RU')+' кГц');put('[data-vulan-level-value]',model.level+'%');
    root.dataset.preserved=String(model.retained);
    const word=model.source.bits?teachingWord(model.source.bits,model.output.bits,model.level):null;
    const row=(bits,source)=>Array.from({length:32},(_,i)=>{const offset=32-(bits?.length||0),at=i-offset,exists=at>=0;const padded=!source&&exists&&model.padding&&at>=model.source.bits;return `<span class="${!exists?'is-empty':padded?'is-padding':''}" aria-hidden="true">${exists?bits[at]:'·'}</span>`;}).join('');
    q('[data-word-in]').innerHTML=row(word?.input,true);q('[data-word-out]').innerHTML=row(word?.output,false);
    q('[data-word-in]').setAttribute('aria-label',word?'Учебный исходный отсчёт: '+word.input:'У MP3 нет исходной PCM-разрядности');q('[data-word-out]').setAttribute('aria-label',word?'Отсчёт после выбранных настроек: '+word.output:'Исходный PCM-эталон не задан');
    put('[data-word-caption]',!word?'Для MP3 сравнение исходных PCM-битов не задано. Выберите пример FLAC.':model.processing?'Учебный положительный отсчёт умножен на выбранный уровень. Его значение изменилось.':model.lost?'В выходном слове меньше разрядов. Младшая часть исходного слова отсекается.':model.padding?'Золотые нули — дополнение разрядности. Значащие биты записи сохранены.':'Учебный исходный и выходной отсчёты совпадают.');
    select(selected);
  }
  function setInspect(on){inspect=on&&!light;scene?.setInspect(inspect);q('[data-vulan-inspect]').setAttribute('aria-pressed',String(inspect));put('[data-vulan-inspect]',inspect?'Весь тракт':'Рассмотреть этап');root.dataset.inspection=String(inspect);}
  function syncRender(){root.classList.toggle('vulan-light',light);q('[data-vulan-inspect]').disabled=light;canvas.tabIndex=light?-1:0;canvas.setAttribute('aria-hidden',String(light));flat.setAttribute('aria-hidden',String(!light));put('[data-vulan-render]',light?'Объёмная сцена':'Лёгкая схема');put('[data-vulan-render-label]',light?'ЛЁГКАЯ СХЕМА':'ЖИВОЙ ТРАКТ');put('[data-vulan-play]',motionMedia.matches?'Движение уменьшено':playing?'Остановить свет':'Продолжить свет');q('[data-vulan-play]').setAttribute('aria-pressed',String(playing));q('[data-vulan-play]').disabled=light||motionMedia.matches;}
  async function start(){
    if(light||scene||disposed)return;const token=++generation;
    try{const {VulanScene}=await import('./vulan-scene.js?v=20261029-r4');if(disposed||token!==generation||light)return;
      scene=new VulanScene(canvas,{onSelect:i=>{stopTour();select(i);},onSpread:v=>{spread=v;q('[data-vulan-spread]').value=v*100;put('[data-vulan-spread-value]',Math.round(v*100)+'%');drawFlat();}});scene.setState(model);scene.setSpread(spread);scene.select(selected);scene.setInspect(inspect);scene.setPlaying(playing);root.classList.add('vulan-ready');
    }catch{light=true;scene?.dispose();scene=null;setInspect(false);syncRender();}
  }
  function stopTour(){clearInterval(tour);tour=0;put('[data-vulan-tour]','Проследить отсчёт');q('[data-vulan-tour]').setAttribute('aria-pressed','false');}
  root.querySelectorAll('[data-stage]').forEach(b=>b.addEventListener('click',()=>{stopTour();select(Number(b.dataset.stage));}));
  flat.addEventListener('click',e=>{const item=e.target.closest('[data-flat-stage]');if(item){stopTour();select(Number(item.dataset.flatStage));}});
  flat.addEventListener('keydown',e=>{const item=e.target.closest('[data-flat-stage]');if(item&&['Enter',' '].includes(e.key)){e.preventDefault();select(Number(item.dataset.flatStage));}});
  for(const [name,key] of [['file','file'],['dac','dac'],['depth','depth']])q(`[data-vulan-${name}]`).addEventListener('change',e=>{settings[key]=e.target.value;update();});
  q('[data-vulan-level]').addEventListener('input',e=>{settings.level=Number(e.target.value);update();});
  q('[data-vulan-spread]').addEventListener('input',e=>{spread=Number(e.target.value)/100;scene?.setSpread(spread);put('[data-vulan-spread-value]',Math.round(spread*100)+'%');drawFlat();});
  q('[data-vulan-inspect]').addEventListener('click',()=>setInspect(!inspect));
  q('[data-vulan-reset]').addEventListener('click',()=>{scene?.reset();setInspect(false);});
  q('[data-vulan-play]').addEventListener('click',()=>{playing=!playing;scene?.setPlaying(playing);syncRender();});
  q('[data-vulan-tour]').addEventListener('click',()=>{if(tour){stopTour();return;}select(0);put('[data-vulan-tour]','Остановить показ');q('[data-vulan-tour]').setAttribute('aria-pressed','true');tour=setInterval(()=>{if(document.hidden){stopTour();return;}if(selected===4){stopTour();return;}select(selected+1);},1500);});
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
