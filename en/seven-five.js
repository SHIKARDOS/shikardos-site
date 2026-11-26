(() => {
  'use strict';
  const poles = {
    body: {name:'BODY',ru:"Body",model:'telo',color:'#F0353F',x:150,y:20,
      description:"The low-frequency foundation of sound. BODY boosts or cuts the area around 100 Hz, one component of the sound's body.",
      meaning:"Band gain, not note pitch. The point's position simultaneously affects other sides of the Orbit."},
    density: {name:'DENSITY',ru:"Density",model:'plotnost',color:'#FFD60A',x:246,y:79,
      description:"Two linked regions: 250 and 630 Hz. DENSITY controls the fullness of the low mids, boosting or cutting both regions together.",
      meaning:"One side controls two bands. Its contribution is calculated together with those of the other sides of the Orbit."},
    voice: {name:'VOICE',ru:"Voice",model:'golos',color:'#2FD15A',x:210,y:146,
      description:"The 3 kHz region. VOICE changes the presence and expression of the midrange: it is a sound adjustment, not vocal-track isolation.",
      meaning:"This side affects a frequency region of the entire signal. It does not separate vocals from instruments."},
    width: {name:'WIDTH',ru:"Soundstage width",model:'prostor',color:'#2F6BFF',x:90,y:146,
      description:"From a more focused sound to a wider soundstage. WIDTH controls stereo width, a separate parameter rather than a frequency band.",
      meaning:"The spatial relationship between channels changes. Position in the row of colours does not represent pitch."},
    air: {name:'AIR',ru:"Air",model:'vozduh',color:'#B25CFF',x:54,y:79,
      description:"A high shelf from 6 kHz. AIR boosts or softens the upper part of the sound in combination with the other sides.",
      meaning:"This is a shelf for high frequencies. The amount of change depends on the point and the overall model of relationships."},
  };
  const notes = {
    c:{ru:"C",pitch:'C4',shade:'#181818',degree:1}, body:{ru:"C♯",pitch:'C♯4'},
    d:{ru:"D",pitch:'D4',shade:'#3b3b3b',degree:2}, density:{ru:"D♯",pitch:'D♯4'},
    e:{ru:"E",pitch:'E4',shade:'#606060',degree:3}, f:{ru:"F",pitch:'F4',shade:'#858585',degree:4},
    voice:{ru:"F♯",pitch:'F♯4'}, g:{ru:"G",pitch:'G4',shade:'#acacac',degree:5},
    width:{ru:"G♯",pitch:'G♯4'}, a:{ru:"A",pitch:'A4',shade:'#d2d2d2',degree:6},
    air:{ru:"A♯",pitch:'A♯4'}, b:{ru:"B",pitch:'B4',shade:'#f2f2f2',degree:7},
  };
  const poleIds = Object.keys(poles);
  const frequencyFor = midi => 440 * 2 ** ((midi - 69) / 12);
  const formatFrequency = value => value.toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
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
    function silence(message="Optional quiet notes in the middle octave. Sound is currently off.") {
      audioTicket++;soundEnabled=false;stopVoice(true);
      if(audioContext && audioContext.state==='running')audioContext.suspend().catch(() => {});
      if(audioButton){audioButton.disabled=false;audioButton.setAttribute('aria-pressed','false');}
      setText('[data-sf-audio-label]',"Enable key sounds");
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
      if(!Audio){setText('[data-sf-audio-status]',"This browser does not support key sounds. The complete diagram works without them.");return;}
      const ticket=++audioTicket;audioButton.disabled=true;
      try {
        // Creating an audio context requires this explicit opt-in button.
        if(!audioContext || audioContext.state==='closed')audioContext=new Audio();
        await audioContext.resume();
        if(ticket!==audioTicket || document.hidden){audioContext.suspend().catch(() => {});return;}
        soundEnabled=audioContext.state==='running';
        audioButton.setAttribute('aria-pressed',String(soundEnabled));
        setText('[data-sf-audio-label]',soundEnabled?"Disable key sounds":"Enable key sounds");
        setText('[data-sf-audio-status]',soundEnabled
          ?"Sound enabled. Press a key to hear its note, independently of the equalizer setting."
          :"Sound has not started yet. You can try again.");
      } catch {silence("Sound is currently unavailable. The diagram and all explanations still work.");}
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
          ?`${poles[key].name}, relationship coefficient with ${pole.name}: ${value}`:`Choose a coloured dimension ${poles[key].name}`);
      });
      setText('[data-sf-relation-title]',pole?`Relationships of ${pole.name} in ORBITAL`:"ORBITAL’s five coloured dimensions");
      setText('[data-sf-relation-note]',pole
        ?getKinship?"Coefficients of the shared model. These describe relationships between dimensions, not musical intervals."
          :"The five dimensions are linked by the shared Orbit model. Select a coloured key to learn its role."
        :"The grey row shows lightness steps. The five coloured keys reveal the audio parameter relationships.");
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
      setText('[data-sf-kind]',pole?`COLOURED KEY · ${note.ru.toUpperCase()}`:`LONG KEY · ${note.degree} OF SEVEN`);
      setText('[data-sf-name]',pole?pole.name:note.ru.toUpperCase());
      setText('[data-sf-russian]',pole?pole.ru:"Lightness step");
      setText('[data-sf-description]',pole?pole.description
        :`«${note.ru[0].toUpperCase()+note.ru.slice(1)}» — ${note.degree}in the row of seven long keys. Together they form a continuous transition from black to white. Five short coloured keys sit in front, in the positions of the sharps.`);
      setText('[data-sf-meaning]',pole?pole.meaning
        :"This explains the original diagram: seven lightness steps and five coloured dimensions. The grey keys do not represent seven player effects.");
      setText('[data-sf-pitch]',`Musical key: ${note.ru} · ${note.pitch} · ${formatFrequency(frequencyFor(Number(button.dataset.sfMidi)))} Hz.`);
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
      if(document.hidden){releaseAll();silence("Sound stopped. To play again, enable it with the button.");}
    });
    window.addEventListener('blur',() => {releaseAll();stopVoice();});
    window.addEventListener('pagehide',event => {
      releaseAll();silence();if(!event.persisted && audioContext)audioContext.close().catch(() => {});
    });
    select('body');modelReady.then(model => {getKinship=model;drawRelations(selectedId);});
  });
})();
