'use strict';
(() => {
  const tabList = document.querySelector('[data-edition-tabs]');
  if (tabList) {
    const tabs = [...tabList.querySelectorAll('[data-edition-tab]')];
    const panels = [...document.querySelectorAll('[data-edition-panel]')];
    const select = (tab, changeHash = true) => {
      tabs.forEach(item => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
      });
      panels.forEach(panel => { panel.hidden = panel.id !== tab.getAttribute('aria-controls'); });
      if (changeHash) history.replaceState(null, '', '#' + tab.getAttribute('aria-controls'));
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', event => { event.preventDefault(); select(tab); });
      tab.addEventListener('keydown', event => {
        let next;
        if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next !== undefined) { event.preventDefault(); select(tabs[next]); tabs[next].focus(); }
      });
    });
    const targetHash = () => {
      const value = location.hash.slice(1);
      const aliases = ['phone', 'tablet', 'car', 'tv', 'pult', 'windows'];
      return aliases.includes(value) ? '#edition-' + value : location.hash;
    };
    const fromHash = tabs.find(tab => '#' + tab.getAttribute('aria-controls') === targetHash());
    select(fromHash || tabs[0], false);
    window.addEventListener('hashchange', () => {
      const tab = tabs.find(item => '#' + item.getAttribute('aria-controls') === targetHash());
      if (tab) select(tab, false);
    });
  }
  document.querySelectorAll('[data-copy-hash]').forEach(button => {
    button.addEventListener('click', async () => {
      const code = document.getElementById(button.getAttribute('data-copy-hash'));
      if (!code) return;
      try {
        if (!navigator.clipboard || !window.isSecureContext) throw new Error('Clipboard unavailable');
        await navigator.clipboard.writeText(code.textContent.trim());
        button.textContent = 'Скопировано';
      } catch (_) {
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = 'Выделено — скопируйте текст';
      }
    });
  });
  const dialog = document.getElementById('ep-screen-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-screen-preview]').forEach(link => {
      link.addEventListener('click', event => {
        event.preventDefault();
        const image = dialog.querySelector('img');
        image.src = link.href;
        image.alt = link.getAttribute('data-screen-description') || 'Экран SHIKARDOS';
        dialog.querySelector('[data-dialog-caption]').textContent = image.alt;
        dialog.showModal();
      });
    });
    dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  }
})();
