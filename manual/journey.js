(() => {
  'use strict';
  const root = document.getElementById('manual-paths');
  if (!root) return;
  const paths = [...root.querySelectorAll('[data-journey-path]')];
  const choices = [...root.querySelectorAll('[data-journey-choice]')];
  const valid = new Set(paths.map(path => path.dataset.journeyPath));
  const status = document.getElementById('journey-selection');
  const key = 'shikardos.manual.path.v1';
  const names = {phone:'Телефон', tablet:'Планшет', tv:'TV и приставка', car:'Магнитола', windows:'Windows'};

  function readSaved() {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function locationPath() {
    const hashPath = location.hash.startsWith('#path-') ? location.hash.slice(6) : '';
    if (valid.has(hashPath)) return hashPath;
    return new URL(location.href).searchParams.get('path');
  }
  function select(path, {remember = false} = {}) {
    if (!valid.has(path)) path = 'phone';
    for (const panel of paths) {
      const selected = panel.dataset.journeyPath === path;
      panel.hidden = !selected;
      if (selected) panel.open = true;
    }
    for (const choice of choices) {
      if (choice.dataset.journeyChoice === path) choice.setAttribute('aria-current', 'true');
      else choice.removeAttribute('aria-current');
    }
    status.textContent = `Ваш маршрут: ${names[path]}. Выберите действие или откройте инструкции для этого устройства.`;
    if (remember) {
      try { localStorage.setItem(key, path); } catch { /* Navigation also works without storage. */ }
    }
    return path;
  }

  root.addEventListener('click', event => {
    const choice = event.target.closest('[data-journey-choice]');
    if (!choice || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const path = choice.dataset.journeyChoice;
    if (!valid.has(path)) return;
    event.preventDefault();
    select(path, {remember:true});
    const next = new URL(location.href);
    next.searchParams.set('path', path);
    next.hash = `path-${path}`;
    try { history.pushState({...history.state, manualJourneyPath:path}, '', next); } catch { /* Keep the visible route usable on local file previews. */ }
    const panel = paths.find(item => item.dataset.journeyPath === path);
    panel.querySelector('summary').focus({preventScroll:true});
    panel.scrollIntoView({block:'nearest', behavior:'auto'});
  });

  // This explicit action narrows the book. Merely choosing a route does not
  // discard a search or make an existing incoming lesson link inaccessible.
  root.addEventListener('click', event => {
    const link = event.target.closest('[data-journey-filter]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const device = document.getElementById('device');
    const search = document.getElementById('manual-search');
    const topic = document.getElementById('topic');
    if (!device || !valid.has(link.dataset.journeyFilter)) return;
    device.value = link.dataset.journeyFilter;
    if (search) search.value = '';
    if (topic) topic.value = 'all';
    device.dispatchEvent(new Event('change', {bubbles:true}));
    // The normal #book link remains responsible for navigation.
  });

  function restoreFromLocation() {
    const candidate = locationPath();
    const historic = history.state?.manualJourneyPath;
    return select(valid.has(candidate) ? candidate : valid.has(historic) ? historic : readSaved());
  }
  window.addEventListener('popstate', restoreFromLocation);
  window.addEventListener('hashchange', () => {
    const path = locationPath();
    if (valid.has(path)) {
      select(path);
      // A link outside the chooser may target a currently hidden route.
      if (location.hash === `#path-${path}`) {
        requestAnimationFrame(() => document.getElementById(`path-${path}`).scrollIntoView({block:'start'}));
      }
    }
  });
  const initial = restoreFromLocation();
  // Remember the initial route in this history entry, so Back restores it
  // even after a later choice has changed the locally remembered preference.
  try { history.replaceState({...history.state, manualJourneyPath:initial}, ''); } catch { /* Optional. */ }
  root.classList.add('journey-enhanced');
})();
