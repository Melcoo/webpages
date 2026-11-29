(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const phone = window.matchMedia('(max-width: 700px)');
  let panel = 'read', getEvent, onStep, onPause, mapShown = false, lastMapEvent = null;
  function resizeMap() {
    const map = window.AtlasMap.map, event = getEvent?.();
    if (!map || !event) return;
    const follow = !mapShown || (lastMapEvent !== event.id && $('#autoFocus').checked);
    const center = follow ? event.region === 'Global' ? [23,12] : [event.lat,event.lon] : map.getCenter();
    map.invalidateSize({pan:false});
    map.setView(center,map.getZoom(),{animate:false});
    mapShown = true;
    lastMapEvent = event.id;
  }
  function selectPanel(next, scroll = true) {
    if (!['read', 'map', 'time', 'browse'].includes(next)) return;
    panel = next;
    document.body.dataset.mobilePanel = panel;
    document.querySelectorAll('[data-mobile-panel]').forEach(button => {
      const active = button.dataset.mobilePanel === panel;
      button.setAttribute('aria-pressed', String(active));
    });
    if (phone.matches && document.body.dataset.view === 'atlas') {
      onPause?.();
      if (panel === 'map') requestAnimationFrame(resizeMap);
      if (scroll) $('#mobileAtlasControls').scrollIntoView({block:'start', behavior:'instant'});
    }
  }
  function update(event, index, total) {
    if (!event || !$('#mobileDate')) return;
    $('#mobileDate').textContent = event.dateLabel;
    $('#mobileProgress').textContent = `${index + 1} / ${total}`;
    $('#mobileMapTitle').textContent = event.title;
    $('#mobileMapPlace').textContent = event.place;
    $('#mobilePrevious').disabled = $('#prevBtn').disabled;
    $('#mobileNext').disabled = $('#nextBtn').disabled;
  }
  function syncView(view) {
    document.querySelectorAll('.mobile-navigation [data-view]').forEach(button => {
      const active = button.dataset.view === view;
      if (active) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    });
    const more = ['sources','method'].includes(view);
    $('#mobileMenuButton')?.setAttribute('aria-current',more?'page':'false');
    closeMenu();
    if (view === 'atlas' && panel === 'map') requestAnimationFrame(resizeMap);
  }
  function closeMenu() {
    if (!$('#mobileMenu')) return;
    $('#mobileMenu').hidden = true;
    $('#mobileMenuButton').setAttribute('aria-expanded','false');
  }
  function init(options) {
    getEvent = options.current; onStep = options.step; onPause = options.pause;
    panel = window.AtlasLanguage?.snapshot?.mobilePanel || 'read';
    $('#atlasView .intro').insertAdjacentHTML('beforeend',"<p class=\"mobile-orientation\">One landmark at a time. Choose how to explore.</p>");
    $('#atlasView .intro').insertAdjacentHTML('afterend', `
      <div id="mobileAtlasControls" class="mobile-atlas-controls">
        <div class="mobile-event-navigation"><button id="mobilePrevious" aria-label="Previous event">←</button><div><strong id="mobileDate"></strong><span id="mobileProgress"></span></div><button id="mobileNext" aria-label="Next event">→</button></div>
        <div class="mobile-panel-switch" role="group" aria-label="Choose how to explore"><button data-mobile-panel="read" aria-pressed="true">Read</button><button data-mobile-panel="map" aria-pressed="false">Map</button><button data-mobile-panel="time" aria-pressed="false">Timeline</button><button data-mobile-panel="browse" aria-pressed="false">Browse</button></div>
      </div>`);
    $('#mapCanvas').closest('.map-side').insertAdjacentHTML('beforebegin', "<div class=\"mobile-map-summary\"><span id=\"mobileMapPlace\"></span><h2 id=\"mobileMapTitle\"></h2><button data-mobile-panel=\"read\" class=\"text-button\">Read this landmark →</button></div>");
    document.body.insertAdjacentHTML('beforeend', `
      <div id="mobileMenu" class="mobile-menu" hidden><div class="mobile-menu-heading"><strong>More options</strong><button id="mobileMenuClose" aria-label="Close menu">×</button></div><button data-view="sources">Source library <span>↗</span></button><button data-view="method">Methodology <span>↗</span></button><button id="mobileCollection">My collection <span>↗</span></button></div>
      <nav class="mobile-navigation" aria-label="Phone navigation"><button data-view="welcome"><span aria-hidden="true">⌂</span>Home</button><button data-view="atlas"><span aria-hidden="true">◎</span>Explore</button><button data-view="tours"><span aria-hidden="true">↗</span>Tours</button><button id="mobileMenuButton" aria-expanded="false" aria-controls="mobileMenu"><span aria-hidden="true">☰</span>More</button></nav>`);
    $('#mobilePrevious').addEventListener('click',()=>{onPause();onStep(-1);if(panel==='read')window.scrollTo({top:$('#mobileAtlasControls').offsetTop-70,behavior:'instant'});});
    $('#mobileNext').addEventListener('click',()=>{onPause();onStep(1);if(panel==='read')window.scrollTo({top:$('#mobileAtlasControls').offsetTop-70,behavior:'instant'});});
    document.addEventListener('click',event=>{
      const button = event.target.closest('[data-mobile-panel]');
      if (button) selectPanel(button.dataset.mobilePanel);
      if (!event.target.closest('#mobileMenu,#mobileMenuButton')) closeMenu();
    });
    $('#mobileMenuButton').addEventListener('click',()=>{const show=$('#mobileMenu').hidden;$('#mobileMenu').hidden=!show;$('#mobileMenuButton').setAttribute('aria-expanded',String(show));if(show)$('#mobileMenuClose').focus();});
    $('#mobileMenuClose').addEventListener('click',()=>{closeMenu();$('#mobileMenuButton').focus();});
    $('#mobileCollection').addEventListener('click',()=>{closeMenu();$('#collectionBtn').click();});
    document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!$('#mobileMenu').hidden){closeMenu();$('#mobileMenuButton').focus();}});
    phone.addEventListener('change',()=>{closeMenu();if(!phone.matches||panel==='map')requestAnimationFrame(resizeMap);});
    selectPanel(panel,false);
    update(getEvent(),Number($('#timeline').value),Number($('#timeline').max)+1);
    syncView(document.body.dataset.view);
  }
  window.AtlasMobile = {init,update,syncView,selectPanel,get panel(){return panel;}};
})();
