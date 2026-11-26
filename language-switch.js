/* Static language links work without JavaScript; preserve the current view too. */
(() => {
  function update(){document.querySelectorAll('[data-language]').forEach(link=>{
    const target=new URL(link.getAttribute('href'),location.href);
    target.search=location.search;target.hash=location.hash;link.href=target.href;
  });}
  update();addEventListener('hashchange',update);
  document.addEventListener('click',event=>{if(event.target.closest('[data-language]'))update();},true);
})();
