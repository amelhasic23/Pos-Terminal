// DOM Event Attachments (CSP-compliant)
// Replaces inline onclick/onmouseenter handlers in loyverse-interface.html
// All functions referenced are assumed to be globally defined elsewhere.

document.addEventListener('DOMContentLoaded', () => {
  const bind = (id, handler) => {
    const el = document.getElementById(id);
    if (el && typeof handler === 'function') {
      el.addEventListener('click', e => handler(el, e));
    }
  };
  bind('posShareBtn', () => typeof posShareView === 'function' && posShareView());
  bind('posRequestBtn', () => typeof posRequestView === 'function' && posRequestView());
  bind('posConnectBtn', () => typeof posConnect === 'function' && posConnect());
  bind('serverReloadBtn', () => window.location.reload());
  bind('serverStartBrowserBtn', () => typeof startServerWithBrowser === 'function' && startServerWithBrowser());
  bind('serverInstructionsBtn', () => typeof showServerInstructions === 'function' && showServerInstructions());
  bind('checkProxyBtn', btn => typeof checkProxyManual === 'function' && checkProxyManual(btn));
  bind('connectServerBtn', btn => typeof connectToServer === 'function' && connectToServer(btn));
  bind('shutdownServerBtn', btn => typeof shutdownServer === 'function' && shutdownServer(btn));
  bind('openServerLauncherBtn', () => typeof openServerLauncher === 'function' && openServerLauncher());
  bind('startViaNodeBtn', () => typeof startViaNodeCommand === 'function' && startViaNodeCommand());
  bind('syncInventoryBtn', () => typeof syncInventoryWithBIS === 'function' && syncInventoryWithBIS());
  bind('systemStatusBtn', () => typeof getSystemStatus === 'function' && getSystemStatus().then(s => typeof showNotification==='function' && showNotification(s.overall, s.overall === 'fully_operational' ? 'success' : 'warning')));
  bind('testApiBtn', () => typeof testRealLoyverseAPI === 'function' && testRealLoyverseAPI());
  bind('perfStatsBtn', () => { if (window.performance_monitor) { console.log('Performance:', window.performance_monitor.getStats()); if (typeof showNotification==='function') showNotification('Check console for stats', 'info'); }});
  bind('testInventoryBtn', () => typeof testInventoryUpdate === 'function' && testInventoryUpdate());
  bind('inventoryInfoBtn', () => typeof showInventoryDetails === 'function' && showInventoryDetails());
  bind('clearSearchBtn', () => typeof clearSearch === 'function' && clearSearch());
  ['food','drink'].forEach(type => {
    const btn = document.querySelector(`.filter-btn[data-type="${type}"]`);
    if (btn && typeof toggleFilter === 'function') btn.addEventListener('click', () => toggleFilter(type));
  });
  const socketStatusEl = document.getElementById('pos-socket-status');
  if (socketStatusEl) {
    socketStatusEl.addEventListener('mouseenter', () => socketStatusEl.style.opacity='1');
    socketStatusEl.addEventListener('mouseleave', () => socketStatusEl.style.opacity='0.7');
    if (typeof retrySocketConnection === 'function') socketStatusEl.addEventListener('click', () => retrySocketConnection());
  }
  const realtimeControls = document.getElementById('pos-realtime-controls');
  if (realtimeControls) {
    realtimeControls.addEventListener('mouseenter', () => realtimeControls.style.opacity='1');
    realtimeControls.addEventListener('mouseleave', () => realtimeControls.style.opacity='0.8');
  }
  const quickModal = document.getElementById('quickViewModal');
  if (quickModal) {
    quickModal.addEventListener('click', e => { if (e.target.id === 'quickViewModal') quickModal.style.display='none'; });
  }
  // Delegation for dynamic elements using data-action
  document.body.addEventListener('click', e => {
    const tgt = e.target.closest('[data-action]');
    if (!tgt) return;
    const action = tgt.getAttribute('data-action');
    const sku = tgt.getAttribute('data-sku');
    const payload = tgt.getAttribute('data-payload');
    const name = tgt.getAttribute('data-name');
    const price = parseFloat(tgt.getAttribute('data-price'));
    try {
      switch(action) {
        case 'toggleFilter': if (typeof toggleFilter==='function') toggleFilter(tgt.getAttribute('data-type')); break;
        case 'clearAllFilters': if (typeof clearAllFilters==='function') clearAllFilters(); break;
        case 'refreshProducts': if (typeof refreshProducts==='function') refreshProducts(); break;
        case 'loadInventoryOnly': if (typeof loadInventoryOnly==='function') loadInventoryOnly(); break;
        case 'loadProducts': if (typeof loadProducts==='function') loadProducts(); break;
        case 'openCart': if (typeof openCart==='function') openCart(); break;
        case 'addSample': if (typeof addSample==='function') addSample(); break;
        case 'closeCartModal': if (typeof closeCartModal==='function') closeCartModal(); break;
        case 'clearCart': if (typeof clearCart==='function') clearCart(); break;
        case 'completeTransaction': if (typeof completeTransaction==='function') completeTransaction(); break;
        case 'decreaseQuantity': if (typeof decreaseQuantity==='function') decreaseQuantity(sku); break;
        case 'increaseQuantity': if (typeof increaseQuantity==='function') increaseQuantity(sku); break;
        case 'removeFromCart': if (typeof removeFromCart==='function') removeFromCart(sku); break;
        case 'filterByCategory': if (typeof filterByCategory==='function') filterByCategory(payload); break;
        case 'openQuickView': if (typeof openQuickView==='function') openQuickView(payload); break;
        case 'addToCart': if (typeof addToCart==='function') addToCart(sku, name, price); break;
        case 'closeQuickViewModal': {
          const qm = document.getElementById('quickViewModal'); if (qm) qm.style.display='none';
          const secondary = tgt.getAttribute('data-secondary');
          if (secondary && typeof window[secondary]==='function') window[secondary]();
          break;
        }
      }
    } catch(err) { console.warn('Delegated action error', action, err); }
  });
});
