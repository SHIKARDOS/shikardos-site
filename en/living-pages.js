/* Independent, state-driven scenes. The underlying pages remain complete without JS. */
(() => {
  'use strict';
  const find = (root, selector) => root.querySelector(selector);
  const all = (root, selector) => [...root.querySelectorAll(selector)];
  const text = (root, selector, value) => { const node = find(root, selector); if (node) node.textContent = value; };
  const press = (buttons, selected) => buttons.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));
  const clean = value => (value || '').replace(/\s+/g, ' ').trim();
  function arrowGroup(container, selector) {
    container.addEventListener('keydown', event => {
      const button = event.target.closest(selector);
      if (!button || !container.contains(button)) return;
      const buttons = all(container, selector).filter(item => !item.hidden && !item.disabled);
      const index = buttons.indexOf(button);
      let next;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % buttons.length;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + buttons.length) % buttons.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = buttons.length - 1;
      if (next !== undefined) { event.preventDefault(); buttons[next].focus(); buttons[next].click(); }
    });
  }

  function editions() {
    const scene = document.getElementById('lp-edition-scene');
    const tabList = document.querySelector('[data-edition-tabs]');
    if (!scene || !tabList || scene.hasAttribute('data-edition-instrument')) return;
    const object = find(scene, '[data-lp-device]');
    const stage = find(scene, '.lp-device-stage');
    const image = find(scene, '[data-lp-device-image]');
    const link = find(scene, '[data-lp-device-link]');
    const scheme = find(scene, '[data-lp-device-scheme]');
    const angle = find(scene, '[data-lp-angle]');
    let current = '';
    function update() {
      const tab = find(tabList, '[aria-selected="true"]');
      const panel = tab && document.getElementById(tab.getAttribute('aria-controls'));
      if (!panel || panel.id === current) return;
      current = panel.id;
      const kind = panel.id.replace('edition-', '');
      const source = find(panel, '.ep-showcase img');
      const caption = find(panel, '.ep-showcase figcaption') || find(panel, '.ep-figure-note');
      object.dataset.form = kind;
      image.hidden = !source;
      link.hidden = !source;
      scheme.hidden = Boolean(source);
      if (source) {
        image.src = source.getAttribute('src');
        image.alt = source.alt;
        link.href = source.getAttribute('src');
        link.setAttribute('aria-label', "Open the original screen: " + source.alt);
      } else {
        text(scene, '[data-lp-scheme-name]', kind === 'windows' ? 'WINDOWS' : "TABLET");
        text(scene, '[data-lp-scheme-detail]', kind === 'windows' ? "SEPARATE RELEASE / 64 BIT" : "PORTRAIT · LANDSCAPE");
      }
      text(scene, '[data-lp-device-name]', clean(tab.textContent));
      text(scene, '[data-lp-device-caption]', caption ? clean(caption.textContent).replace(" · click to explore", '') : '');
      text(scene, '[data-lp-device-status]', clean(find(panel, '.ep-badge')?.textContent));
      const remote = kind === 'pult';
      stage.classList.toggle('lp-remote-active', remote);
      find(scene, '[data-lp-remote-tv]').hidden = !remote;
      find(scene, '[data-lp-remote-controls]').hidden = !remote;
      find(scene, '[data-lp-angle-control]').hidden = remote;
      text(scene, '[data-lp-remote-result]', "Waiting for your action");
      find(scene, '[data-lp-remote-mark]').style.transform = '';
      angle.value = '-13';
      stage.style.setProperty('--lp-angle', '-13deg');
    }
    angle.addEventListener('input', () => stage.style.setProperty('--lp-angle', angle.value + 'deg'));
    find(scene, '[data-lp-front]').addEventListener('click', () => { angle.value = '0'; stage.style.setProperty('--lp-angle', '0deg'); });
    link.addEventListener('click', event => {
      const dialog = document.getElementById('ep-screen-dialog');
      if (!dialog || typeof dialog.showModal !== 'function') return;
      event.preventDefault();
      const fullImage = find(dialog, 'img');
      fullImage.src = image.src;
      fullImage.alt = image.alt;
      text(dialog, '[data-dialog-caption]', image.alt);
      dialog.showModal();
    });
    all(scene, '[data-lp-remote-command]').forEach(button => {
      button.addEventListener('click', () => {
        const command = button.dataset.lpRemoteCommand;
        const transforms = {left:'translateX(-15px)',right:'translateX(15px)',ok:'scale(1.2)',back:''};
        const labels = {left:"Focus: left",right:"Focus: right",ok:"Command: select",back:"Command: back"};
        find(scene, '[data-lp-remote-mark]').style.transform = transforms[command];
        text(scene, '[data-lp-remote-result]', labels[command]);
        press(all(scene, '[data-lp-remote-command]'), button);
      });
    });
    new MutationObserver(update).observe(tabList, {subtree:true,attributes:true,attributeFilter:['aria-selected']});
    update();
    scene.hidden = false;
    document.body.classList.add('lp-editions-ready');
  }

  function manual() {
    const scene = document.getElementById('lp-start-scene');
    if (!scene) return;
    const steps = [
      {title:"Choose a release.",copy:"Start with the stable version. The beta offers more recent changes for testing.",link:'#install',label:"Installation and choosing a release →"},
      {title:"Find your screen.",copy:"In Settings → Edition, choose your device’s Edition. You can try the first two options here.",link:'#choose-edition',label:"How to choose an Edition →"},
      {title:"Keep what you need.",copy:"Music, camera and the equalizer you need. You can restore a hidden section; an equalizer needs an audio source.",link:'#your-shikardos',label:"Build your SHIKARDOS →"},
      {title:"Start with your own folder.",copy:"Add a small folder of your own music. Choose a familiar recording — and you have taken the first step.",link:'#add-music',label:"Add a folder and play a song →"}
    ];
    const state = {step:0,branch:'stable',edition:'phone',music:true,camera:false,orbital:true,folder:false};
    const phone = find(scene, '[data-lp-start-phone]');
    const content = find(scene, '[data-lp-start-content]');
    const actions = find(scene, '[data-lp-start-actions]');
    const stepButtons = all(scene, '[data-lp-step]');
    function row(value) { const div = document.createElement('div'); div.className = 'lp-phone-row'; div.textContent = value; content.append(div); }
    function heading(symbol, title, subtitle) {
      content.replaceChildren();
      for (const [className, value] of [['lp-phone-symbol',symbol],['lp-phone-title',title],['lp-phone-subtitle',subtitle]]) {
        const element = document.createElement('div'); element.className = className; element.textContent = value; content.append(element);
      }
    }
    function render() {
      const step = steps[state.step];
      phone.dataset.startStep = String(state.step);
      press(stepButtons, stepButtons[state.step]);
      text(scene, '[data-lp-start-title]', step.title);
      text(scene, '[data-lp-start-copy]', step.copy);
      const guide = find(scene, '[data-lp-start-link]'); guide.href = step.link; guide.textContent = step.label;
      text(scene, '[data-lp-start-count]', "STEP " + (state.step + 1) + ' / 4');
      text(scene, '[data-lp-next-step]', state.step === 3 ? "Restart ↺" : "Next step →");
      let status = '';
      if (state.step === 0) {
        heading('↓', state.branch === 'stable' ? "Stable release" : "Beta channel", "ANDROID / CHOOSE A RELEASE");
        actions.innerHTML = "<button type=\"button\" class=\"lp-button\" data-lp-branch=\"stable\">Stable</button><button type=\"button\" class=\"lp-button\" data-lp-branch=\"beta\">Beta</button>";
        press(all(actions, '[data-lp-branch]'), find(actions, '[data-lp-branch="' + state.branch + '"]'));
        status = state.branch === 'stable' ? "The usual choice for getting started." : "New features are still being tested.";
      } else if (state.step === 1) {
        heading(state.edition === 'phone' ? '▯' : '▭', state.edition === 'phone' ? "Phone" : "Tablet", "SETTINGS → EDITION");
        actions.innerHTML = "<button type=\"button\" class=\"lp-button\" data-lp-start-edition=\"phone\">Phone</button><button type=\"button\" class=\"lp-button\" data-lp-start-edition=\"tablet\">Tablet</button>";
        press(all(actions, '[data-lp-start-edition]'), find(actions, '[data-lp-start-edition="' + state.edition + '"]'));
        status = "One Android player. Selected Edition: " + (state.edition === 'phone' ? "phone." : "tablet.");
      } else if (state.step === 2) {
        heading('', "Your setup", "SECTION LAYOUT");
        if (state.music) row("Music");
        if (state.camera) row("Camera");
        if (state.music && state.orbital) row('ORBITAL');
        actions.innerHTML = "<label><input type=\"checkbox\" data-lp-module=\"music\">Music</label><label><input type=\"checkbox\" data-lp-module=\"camera\">Camera</label><label><input type=\"checkbox\" data-lp-module=\"orbital\">ORBITAL</label>";
        all(actions, '[data-lp-module]').forEach(input => { input.checked = state[input.dataset.lpModule]; input.disabled = input.dataset.lpModule === 'orbital' && !state.music; });
        status = state.music ? "The selected sections appear on the demo screen." : "This setup has only the camera. EQ needs an audio source.";
      } else if (!state.music) {
        heading('◉', "Camera", "MUSIC IS HIDDEN IN YOUR SETUP");
        actions.innerHTML = "<button type=\"button\" class=\"lp-button\" data-lp-enable-music>Add Music back to your setup</button>";
        status = "To open your folder, first restore the Music section.";
      } else {
        heading(state.folder ? '♪' : '＋', state.folder ? "My folder" : "Your music", state.folder ? "EXAMPLE FILE LIST" : "START WITH ONE FOLDER");
        if (state.folder) { row("My recording 01"); row("My recording 02"); }
        actions.innerHTML = '<button type="button" class="lp-button" data-lp-folder>' + (state.folder ? "Return to the empty screen" : "Show an example folder") + '</button>';
        status = state.folder ? "The folder is open. In the app, select your own recording." : "You choose the folder. This example shows the next step.";
      }
      text(scene, '[data-lp-start-status]', status);
    }
    stepButtons.forEach(button => button.addEventListener('click', () => { state.step = Number(button.dataset.lpStep); render(); }));
    scene.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      if (button.hasAttribute('data-lp-branch')) { state.branch = button.dataset.lpBranch; render(); find(actions, '[data-lp-branch="' + state.branch + '"]')?.focus({preventScroll:true}); }
      if (button.hasAttribute('data-lp-start-edition')) { state.edition = button.dataset.lpStartEdition; render(); find(actions, '[data-lp-start-edition="' + state.edition + '"]')?.focus({preventScroll:true}); }
      if (button.hasAttribute('data-lp-folder')) { state.folder = !state.folder; render(); find(actions, '[data-lp-folder]')?.focus({preventScroll:true}); }
      if (button.hasAttribute('data-lp-enable-music')) { state.music = true; render(); find(actions, '[data-lp-folder]')?.focus({preventScroll:true}); }
      if (button.hasAttribute('data-lp-next-step')) { state.step = (state.step + 1) % 4; render(); }
    });
    actions.addEventListener('change', event => {
      const input = event.target.closest('[data-lp-module]');
      if (!input) return;
      const name = input.dataset.lpModule;
      state[name] = input.checked;
      if (!state.music && !state.camera) { state[name] = true; input.checked = true; }
      // Preserve focus while updating the visible schema and dependencies.
      const restore = name;
      render();
      find(actions, '[data-lp-module="' + restore + '"]')?.focus({preventScroll:true});
    });
    arrowGroup(find(scene, '.lp-route'), '[data-lp-step]');
    render();
    scene.hidden = false;
  }

  function downloads() {
    const scene = document.getElementById('lp-release-scene');
    if (!scene) return;
    const cards = [document.querySelector('.ep-release-grid .ep-release'),document.getElementById('beta'),document.querySelector('#windows .ep-release')];
    if (cards.some(card => !card)) return;
    const buttons = all(scene, '[data-lp-release]');
    const labels = ["ANDROID / STABLE","ANDROID / BETA","WINDOWS / BETA"];
    cards.forEach((card,index) => { if (!card.id) card.id = 'lp-release-' + index; card.classList.add('lp-release-focus'); });
    function select(index) {
      const card = cards[index];
      const version = clean(find(card, '.ep-version')?.childNodes[0]?.textContent);
      const build = clean(find(card, '.ep-version .ep-inline-note')?.textContent).replace(/^\/\s*/, '');
      const metadata = all(card, '.ep-meta span').map(item => clean(item.textContent));
      press(buttons, buttons[index]);
      cards.forEach(item => item.classList.toggle('lp-current-release', item === card));
      text(scene, '[data-lp-release-name]', labels[index]);
      text(scene, '[data-lp-release-version]', version);
      text(scene, '[data-lp-release-build]', build.toUpperCase());
      text(scene, '[data-lp-release-platform]', metadata[1] || '');
      text(scene, '[data-lp-release-date]', metadata[0] || '');
      text(scene, '[data-lp-release-summary]', version + ' · ' + build + ' · ' + (metadata[0] || ''));
      text(scene, '[data-lp-release-detail]', clean(find(card, ':scope > p:not(.ep-version)')?.textContent));
      const target = find(scene, '[data-lp-release-target]');
      target.href = '#' + card.id;
      target.textContent = "Go to the selected download →";
      const download = find(scene, '[data-lp-release-download]');
      const source = find(card, 'a.button');
      if (source) { download.href = source.href; download.textContent = source.textContent; }
    }
    buttons.forEach((button,index) => button.addEventListener('click', () => select(index)));
    const spread = find(scene, '[data-lp-release-spread]');
    spread.addEventListener('click', () => {
      const open = spread.getAttribute('aria-pressed') !== 'true';
      spread.setAttribute('aria-pressed', String(open));
      spread.textContent = open ? "Collapse details" : "Expand details";
      find(scene, '.lp-release-stage').classList.toggle('is-open', open);
    });
    arrowGroup(find(scene, '.lp-release-tabs'), '[data-lp-release]');
    const initial = location.hash === '#windows' ? 2 : location.hash === '#beta' ? 1 : 0;
    select(initial);
    scene.hidden = false;
  }

  function project() {
    const scene = document.getElementById('lp-project-scene');
    if (!scene) return;
    const steps = [
      {title:"Idea.",copy:"An instrument becomes your own when it helps you listen, see and choose. That is the starting point of SHIKARDOS.",note:"Yuri’s creative direction.",label:"A word from the founder ↗",href:'about.html'},
      {title:"The model.",copy:"In ORBITAL, one movement connects several parameters. Open the model to explore how direction and distance change the mix of its sides.",note:"An interactive model for controlling sound and image.",label:"Explore ORBITAL →",href:'orbital.html'},
      {title:"Testing.",copy:"The laboratory brings together the project’s measurement materials. The question, test method and result help you understand your audio chain.",note:"Entry to the existing laboratory section.",label:"Go to the laboratory ↗",href:'lab.html'},
      {title:"The release.",copy:"Each version has its own number, date and change list. Stable Android, the test branch and Windows are shown separately.",note:clean(document.querySelector('#milestones h3')?.textContent),label:"Versions and downloads →",href:'download.html'}
    ];
    const buttons = all(scene, '[data-lp-process]');
    function select(index) {
      const data = steps[index];
      press(buttons, buttons[index]);
      text(scene, '[data-lp-process-title]', data.title);
      text(scene, '[data-lp-process-copy]', data.copy);
      text(scene, '[data-lp-process-note]', data.note);
      const link = find(scene, '[data-lp-process-link]'); link.href = data.href; link.textContent = data.label;
    }
    buttons.forEach((button,index) => button.addEventListener('click', () => select(index)));
    arrowGroup(find(scene, '.lp-process-stage'), '[data-lp-process]');
    select(0);
    scene.hidden = false;
  }

  function materials() {
    const scene = document.getElementById('lp-material-scene');
    if (!scene) return;
    const entries = [
      {title:"Our own design.",copy:"The 3D ORBITAL enclosure, diagrams and visual design were created for SHIKARDOS. Their geometry and interactive states explain how it works.",label:"About graphics and interface ↓",href:'#lp-license-graphics',note:"An artistic representation for the website, not a physical device."},
      {title:"The 3D foundation.",copy:"Three.js 0.186.1 helps build the 3D scene. The library uses the MIT licence; its copyright notice is preserved.",label:"Read the Three.js licence →",href:"/vendor/THREE-LICENSE.txt",note:"The licence is included in the website files."},
      {title:"Our own materials.",copy:"Interface screenshots come from the project’s materials. Actual screens, prepared illustrations and diagrams are labelled separately; original files are preserved.",label:"Image sources ↓",href:'#lp-license-graphics',note:"Users add their own music, videos, photos and sources to the player."}
    ];
    const buttons = all(scene, '[data-lp-material]');
    const planes = all(scene, '.lp-material-plane');
    function select(index) {
      const data = entries[index];
      press(buttons, buttons[index]);
      planes.forEach((plane,i) => plane.classList.toggle('is-active', i === index));
      text(scene, '[data-lp-material-title]', data.title);
      text(scene, '[data-lp-material-copy]', data.copy);
      text(scene, '[data-lp-material-note]', data.note);
      const link = find(scene, '[data-lp-material-link]'); link.href = data.href; link.textContent = data.label;
    }
    buttons.forEach((button,index) => button.addEventListener('click', () => select(index)));
    arrowGroup(find(scene, '.lp-material-choices'), '[data-lp-material]');
    select(0);
    scene.hidden = false;
  }
  editions(); manual(); downloads(); project(); materials();
})();
