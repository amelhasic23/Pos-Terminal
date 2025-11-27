(function(){
  'use strict';

  const DEFAULTS = {
    mobileMax: 768,
    tabletMax: 1024,
    lenovo: { min: 760, max: 920 }
  };

  function setMobileVH(){
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}`);
  }

  function debounce(fn, wait){
    let t;
    return function(...a){
      clearTimeout(t);
      t = setTimeout(()=>fn.apply(this,a), wait);
    };
  }

  function ensureFloatingCart(){
    let el = document.getElementById('floating-cart');
    if (el) return el;
    el = document.createElement('div');
    el.id = 'floating-cart';
    el.className = 'floating-cart';
    el.setAttribute('role','button');
    el.setAttribute('aria-label','Košarica');
    el.innerHTML = '<span class="count">0</span>';
    el.addEventListener('click', ()=>{
      document.dispatchEvent(new CustomEvent('floating-cart:open'));
    });
    document.body.appendChild(el);
    return el;
  }

  async function fetchServerConfig(){
    try{
      const res = await fetch('/client-config', {cache:'no-store'});
      if (!res.ok) return DEFAULTS;
      const json = await res.json();
      return Object.assign({}, DEFAULTS, json.breakpoints ? json : { breakpoints: DEFAULTS });
    }catch(e){
      return DEFAULTS;
    }
  }

  function applyBreakpointClasses(cfg){
    const w = window.innerWidth;
    const h = window.innerHeight;
    const bp = cfg.breakpoints || cfg;
    let name = 'desktop';
    if (w <= bp.mobileMax) name = 'mobile';
    else if (w > bp.mobileMax && w <= bp.tabletMax) name = 'tablet';
    document.body.classList.remove('mobile-device','tablet-device','desktop-device');
    document.body.classList.add(name+'-device');
    document.body.dataset.breakpoint = name;
    document.body.dataset.viewportWidth = String(w);
    document.body.dataset.viewportHeight = String(h);
    document.body.classList.toggle('landscape-mode', w>h);
    document.body.classList.toggle('portrait-mode', w<=h);
  }

  function enhanceTouch(cfg){
    if ('ontouchstart' in window || navigator.maxTouchPoints>0){
      document.body.classList.add('touch-device');
    } else {
      document.body.classList.remove('touch-device');
    }
  }

  async function init(){
    setMobileVH();
    ensureFloatingCart();
    const cfg = await fetchServerConfig();
    const canonical = cfg.breakpoints ? cfg : { breakpoints: cfg };
    applyBreakpointClasses(canonical);
    enhanceTouch(canonical);
    window.serverBreakpointConfig = canonical;
    const handler = debounce(()=>{
      setMobileVH();
      applyBreakpointClasses(canonical);
    }, 150);
    window.addEventListener('resize', handler);
    window.addEventListener('orientationchange', ()=> setTimeout(handler, 120));
    document.dispatchEvent(new CustomEvent('responsive:ready', {detail: canonical}));
  }

  if (document.readyState === 'complete' || document.readyState === 'interactive'){
    setTimeout(init, 0);
  } else {
    document.addEventListener('DOMContentLoaded', init);
  }

})();
