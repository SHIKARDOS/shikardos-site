(() => {
  'use strict';
  const poles = {
    body: {name:'BODY',ru:'Тело',model:'telo',color:'#F0353F',x:150,y:20,
      description:'Нижняя основа звучания. BODY управляет усилением или ослаблением области 100 Гц — одной из составляющих тела звука.',
      meaning:'Усиление полосы, а не высоту ноты. Положение точки одновременно влияет и на другие стороны Орбиты.'},
    density: {name:'DENSITY',ru:'Плотность',model:'plotnost',color:'#FFD60A',x:246,y:79,
      description:'Два связанных участка — 250 и 630 Гц. DENSITY управляет насыщенностью нижней середины, усиливая или ослабляя обе области вместе.',
      meaning:'Две полосы ведёт одна сторона. Её вклад рассчитан вместе с вкладом остальных сторон Орбиты.'},
    voice: {name:'VOICE',ru:'Голос',model:'golos',color:'#2FD15A',x:210,y:146,
      description:'Область 3 кГц. VOICE меняет присутствие и выразительность середины: это настройка звука, а не выделение вокальной дорожки.',
      meaning:'Сторона работает с частотной областью всего сигнала. Она не отделяет голос от инструментов.'},
    width: {name:'WIDTH',ru:'Ширина сцены',model:'prostor',color:'#2F6BFF',x:90,y:146,
      description:'От более собранного звучания к более широкой сцене. WIDTH управляет стереошириной — отдельным параметром, а не полосой частот.',
      meaning:'Меняется пространственное соотношение каналов. Положение в цветном ряду не означает высоту звука.'},
    air: {name:'AIR',ru:'Воздух',model:'vozduh',color:'#B25CFF',x:54,y:79,
      description:'Верхняя полка от 6 кГц. AIR усиливает или смягчает верхнюю часть звучания в сочетании с остальными сторонами.',
      meaning:'Это полка для верхних частот. Сила изменения зависит от точки и общей модели взаимосвязей.'},
  };
  const notes = {
    c:{ru:'до',pitch:'C4',shade:'#181818',degree:1}, body:{ru:'до♯',pitch:'C♯4'},
    d:{ru:'ре',pitch:'D4',shade:'#3b3b3b',degree:2}, density:{ru:'ре♯',pitch:'D♯4'},
    e:{ru:'ми',pitch:'E4',shade:'#606060',degree:3}, f:{ru:'фа',pitch:'F4',shade:'#858585',degree:4},
    voice:{ru:'фа♯',pitch:'F♯4'}, g:{ru:'соль',pitch:'G4',shade:'#acacac',degree:5},
    width:{ru:'соль♯',pitch:'G♯4'}, a:{ru:'ля',pitch:'A4',shade:'#d2d2d2',degree:6},
    air:{ru:'ля♯',pitch:'A♯4'}, b:{ru:'си',pitch:'B4',shade:'#f2f2f2',degree:7},
  };
  const poleIds = Object.keys(poles);
  const frequencyFor = midi => 440 * 2 ** ((midi - 69) / 12);
  const formatFrequency = value => value.toLocaleString('ru-RU',{minimumFractionDigits:2,maximumFractionDigits:2});
  const formatRho = value => `${value < 0 ? '−' : '+'}${Math.abs(value).toFixed(3).replace('.',',')}`;
  const modelReady = import('./orbital-math.js?v=20261029-r4').then(module => module.getKinship).catch(() => null);

  document.querySelectorAll('[data-seven-five]').forEach(root => {
    if (root.dataset.sfReady) return;
    root.dataset.sfReady = 'true';
    const q = selector => root.querySelector(selector);
    const buttons = [...root.querySelectorAll('[data-sf-select]')];
    const stage = q('.sf-stage'), instrument = q('.sf-instrument'), audioButton = q('[data-sf-audio]');
    if (!buttons.length || !stage || !instrument) return;
    const setText = (selector,value) => {const element=q(selector);if(element)element.textContent=value;};
    let selectedId='body',getKinship=null,audioContext=null,voice=null,soundEnabled=false,audioTicket=0;
    const pressTimers = new Map();

    function release(button,delay=0) {
      clearTimeout(pressTimers.get(button));
      if (delay) pressTimers.set(button,setTimeout(() => {
        button.classList.remove('is-down');pressTimers.delete(button);
      },delay));
      else {button.classList.remove('is-down');pressTimers.delete(button);}
    }
    function press(button,duration=0) {
      clearTimeout(pressTimers.get(button));button.classList.add('is-down');
      if(duration)release(button,duration);
    }
    const releaseAll = () => buttons.forEach(button => release(button));

    function stopVoice(immediate=false) {
      if(!voice || !audioContext)return;
      const previous=voice;voice=null;
      const now=audioContext.currentTime;
      try {
        previous.gain.gain.cancelScheduledValues(now);
        previous.gain.gain.setValueAtTime(immediate?0:Math.min(.05,Math.max(0,previous.gain.gain.value)),now);
        if(!immediate)previous.gain.gain.linearRampToValueAtTime(0,now+.015);
        previous.oscillator.stop(immediate?now:now+.02);
      } catch { /* A short note may already have ended. */ }
    }
    function silence(message='По желанию — тихие ноты первой октавы. Сейчас без звука.') {
      audioTicket++;soundEnabled=false;stopVoice(true);
      if(audioContext && audioContext.state==='running')audioContext.suspend().catch(() => {});
      if(audioButton){audioButton.disabled=false;audioButton.setAttribute('aria-pressed','false');}
      setText('[data-sf-audio-label]','Включить звук клавиш');
      setText('[data-sf-audio-status]',message);
    }
    function playNote(button) {
      if(!soundEnabled || !audioContext || audioContext.state!=='running' || document.hidden)return;
      stopVoice();
      // One voice; wait for its predecessor's release. Peak gain is at most .05.
      const start=audioContext.currentTime+.025;
      const oscillator=audioContext.createOscillator(),gain=audioContext.createGain();
      oscillator.type='sine';oscillator.frequency.value=frequencyFor(Number(button.dataset.sfMidi));
      gain.gain.setValueAtTime(0,start);
      gain.gain.linearRampToValueAtTime(.05,start+.025);
      gain.gain.exponentialRampToValueAtTime(.018,start+.17);
      gain.gain.exponentialRampToValueAtTime(.0001,start+.7);
      gain.gain.linearRampToValueAtTime(0,start+.78);
      oscillator.connect(gain);gain.connect(audioContext.destination);
      const current={oscillator,gain};voice=current;
      oscillator.onended=() => {oscillator.disconnect();gain.disconnect();if(voice===current)voice=null;};
      oscillator.start(start);oscillator.stop(start+.8);
    }
    if(audioButton)audioButton.addEventListener('click',async () => {
      if(soundEnabled){silence();return;}
      const Audio=window.AudioContext || window.webkitAudioContext;
      if(!Audio){setText('[data-sf-audio-status]','Этот браузер не поддерживает звук клавиш. Вся схема доступна без него.');return;}
      const ticket=++audioTicket;audioButton.disabled=true;
      try {
        // Creating an audio context requires this explicit opt-in button.
        if(!audioContext || audioContext.state==='closed')audioContext=new Audio();
        await audioContext.resume();
        if(ticket!==audioTicket || document.hidden){audioContext.suspend().catch(() => {});return;}
        soundEnabled=audioContext.state==='running';
        audioButton.setAttribute('aria-pressed',String(soundEnabled));
        setText('[data-sf-audio-label]',soundEnabled?'Выключить звук клавиш':'Включить звук клавиш');
        setText('[data-sf-audio-status]',soundEnabled
          ?'Звук включён. Нажмите клавишу: это её нота, отдельно от настройки эквалайзера.'
          :'Звук пока не включился. Можно попробовать ещё раз.');
      } catch {silence('Звук пока недоступен. Схема и все пояснения продолжают работать.');}
      finally {audioButton.disabled=false;}
    });

    function drawRelations(id) {
      const pole=poles[id],layer=q('[data-sf-map-lines]');
      if(layer){
        layer.replaceChildren();
        poleIds.forEach((left,i) => poleIds.slice(i+1).forEach(right => {
          const a=poles[left],b=poles[right],path=document.createElementNS('http://www.w3.org/2000/svg','path');
          path.setAttribute('d',`M${a.x} ${a.y}L${b.x} ${b.y}`);
          if(left===id || right===id)path.classList.add('is-active');
          layer.append(path);
        }));
      }
      root.querySelectorAll('[data-sf-map-node]').forEach(node => node.classList.toggle('is-selected',node.dataset.sfMapNode===id));
      root.querySelectorAll('[data-sf-pole]').forEach(button => {
        const key=button.dataset.sfPole;
        button.classList.toggle('is-selected',key===id);button.setAttribute('aria-pressed',String(key===id));
        const value=pole && getKinship?formatRho(getKinship('sound',pole.model,poles[key].model)):pole?'…':'—';
        setText(`[data-sf-rho="${key}"]`,value);
        button.setAttribute('aria-label',pole && getKinship
          ?`${poles[key].name}, коэффициент связи с ${pole.name}: ${value}`:`Выбрать цветную сторону ${poles[key].name}`);
      });
      setText('[data-sf-relation-title]',pole?`Связи ${pole.name} в ORBITAL`:'Пять цветных сторон ORBITAL');
      setText('[data-sf-relation-note]',pole
        ?getKinship?'Коэффициенты общей модели. Они описывают связи сторон, а не музыкальные интервалы.'
          :'Пять сторон связаны общей моделью Орбиты. Выберите цветную клавишу, чтобы узнать её роль.'
        :'Серый ряд показывает ступени света. Связи звуковых параметров открываются на пяти цветных клавишах.');
    }
    function select(id,{focus=false,sound=false,movement=false}={}) {
      const note=notes[id],button=buttons.find(item => item.dataset.sfSelect===id);
      if(!note || !button)return;
      selectedId=id;const pole=poles[id];
      instrument.style.setProperty('--sf-color',pole?pole.color:note.shade);
      instrument.style.setProperty('--sf-glow',pole?pole.color:'#c4cbd0');
      buttons.forEach(item => {
        const active=item===button;item.classList.toggle('is-selected',active);
        item.setAttribute('aria-pressed',String(active));item.tabIndex=active?0:-1;
      });
      setText('[data-sf-number]',`${String(buttons.indexOf(button)+1).padStart(2,'0')} / 12`);
      setText('[data-sf-kind]',pole?`ЦВЕТНАЯ КЛАВИША · ${note.ru.toUpperCase()}`:`ДЛИННАЯ КЛАВИША · ${note.degree} ИЗ СЕМИ`);
      setText('[data-sf-name]',pole?pole.name:note.ru.toUpperCase());
      setText('[data-sf-russian]',pole?pole.ru:'Ступень света');
      setText('[data-sf-description]',pole?pole.description
        :`«${note.ru[0].toUpperCase()+note.ru.slice(1)}» — ${note.degree}-я длинная клавиша в ряду из семи. Вместе они образуют непрерывный переход от чёрного к белому. Пять коротких цветных клавиш расположены перед ними, на местах диезов.`);
      setText('[data-sf-meaning]',pole?pole.meaning
        :'Здесь читается устройство авторской схемы: семь ступеней света и пять цветных сторон. Серые клавиши не обозначают семь эффектов плеера.');
      setText('[data-sf-pitch]',`Музыкальная клавиша: ${note.ru} · ${note.pitch} · ${formatFrequency(frequencyFor(Number(button.dataset.sfMidi)))} Гц.`);
      drawRelations(id);
      if(focus)button.focus({preventScroll:true});
      if(movement)press(button,170);
      if(sound)playNote(button);
    }
    buttons.forEach((button,index) => {
      button.addEventListener('click',() => select(button.dataset.sfSelect,{sound:true,movement:true}));
      button.addEventListener('pointerdown',event => {if(event.button===0)press(button);});
      button.addEventListener('pointerup',() => release(button,110));
      button.addEventListener('pointercancel',() => release(button));
      button.addEventListener('pointerleave',() => release(button,80));
      button.addEventListener('blur',() => release(button));
      button.addEventListener('keyup',event => {if(event.key===' ' || event.key==='Enter')release(button,80);});
      button.addEventListener('keydown',event => {
        if(event.key===' ' || event.key==='Enter'){
          if(event.repeat)event.preventDefault();else press(button);return;
        }
        let next;
        if(event.key==='ArrowRight' || event.key==='ArrowDown')next=(index+1)%buttons.length;
        if(event.key==='ArrowLeft' || event.key==='ArrowUp')next=(index-1+buttons.length)%buttons.length;
        if(event.key==='Home')next=0;if(event.key==='End')next=buttons.length-1;
        if(next!==undefined){event.preventDefault();select(buttons[next].dataset.sfSelect,{focus:true,sound:!event.repeat,movement:true});}
      });
    });
    root.querySelectorAll('[data-sf-pole]').forEach(button => button.addEventListener('click',() => select(button.dataset.sfPole,{movement:true})));
    function setView(view) {
      stage.classList.toggle('is-top',view==='top');
      root.querySelectorAll('[data-sf-view]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.sfView===view)));
    }
    root.querySelectorAll('[data-sf-view]').forEach(button => button.addEventListener('click',() => setView(button.dataset.sfView)));
    q('[data-sf-reset]')?.addEventListener('click',() => {releaseAll();silence();setView('volume');select('body');});
    q('[data-sf-tools]')?.removeAttribute('hidden');q('[data-sf-sound]')?.removeAttribute('hidden');
    document.addEventListener('visibilitychange',() => {
      if(document.hidden){releaseAll();silence('Звук остановлен. Чтобы играть снова, включите его кнопкой.');}
    });
    window.addEventListener('blur',() => {releaseAll();stopVoice();});
    window.addEventListener('pagehide',event => {
      releaseAll();silence();if(!event.persisted && audioContext)audioContext.close().catch(() => {});
    });
    select('body');modelReady.then(model => {getKinship=model;drawRelations(selectedId);});
  });
})();
