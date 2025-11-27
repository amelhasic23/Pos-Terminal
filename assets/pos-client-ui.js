// POS client UI and realtime socket integration (moved from inline HTML)
(function(){
  // Guard: only run in a browser environment
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    // Not a browser (e.g., someone tried `node assets/pos-client-ui.js`) - no-op
    // Avoid throwing ReferenceError for missing globals like `Config`.
    return;
  }

  try {
    // Resolve Config safely (support both `Config` and `CONFIG` and window-config)
    const ConfigGlobal = (typeof Config !== 'undefined') ? Config : (window.CONFIG || window.config || null);
    const proxyBase = (ConfigGlobal && ConfigGlobal.PROXY_URL) || (window.loyverseBIS && window.loyverseBIS.proxyUrl) || `${location.protocol}//${location.host}`;
    const socketUrl = proxyBase.replace(/\/$/, '');
    if (window.io) {
      const socket = window.__pos_socket = window.io(socketUrl, { transports: ['websocket', 'polling'], reconnectionAttempts: 5 });

      socket.on('connect', () => {
        console.log('✅ POS Socket connected', socket.id);
        socket.emit('pos:hello', { time: Date.now(), client: 'pos-ui' });
      });

      socket.on('connected', (data) => console.log('SW socket connected reply:', data));

      socket.on('pos:barcode', (data) => {
        console.log('📶 Barcode event via socket:', data);
        // Optionally auto-add to cart
        if (data && data.sku) {
          try { addToCart(data.sku, data.name || 'Scanned item', parseFloat(data.price) || 0); } catch(e) { /* ignore */ }
        }
      });

      socket.on('inventory:update', (payload) => {
        console.log('📤 Inventory update:', payload);
        // Refresh inventory view if opened
        try { loadInventoryOnly(); } catch (e) { /* ignore */ }
      });

      // Handle incoming UI state to apply on this client
      socket.on('pos:apply_state', (state) => {
        try {
          console.log('🔁 Applying synced state from remote device', state);
          if (!state) return;

          // Replace client state carefully
          if (state.cart) cart = state.cart;
          if (state.cartHistory) cartHistory = state.cartHistory;
          if (state.allProducts) allProducts = state.allProducts;
          if (typeof state.proxyActive === 'boolean') proxyActive = state.proxyActive;

          // Re-render UI
          updateCartCount();
          renderCartItems();
          renderHistory();
          renderProducts(allProducts);
          updateStats();

          showNotification('🔁 Primenjeno stanje sa drugog uređaja', 'success');
        } catch (err) {
          console.warn('Failed to apply synced state', err);
          showNotification('❌ Neuspelo primenjivanje stanja', 'error');
        }
      });

      // When asked, send current state to the requester
      socket.on('pos:request_state', ({ requesterId } = {}) => {
        try {
          const state = { cart, cartHistory, allProducts, proxyActive };
          // Client cannot address peers directly; send to server for routing
          socket.emit('pos:apply_state', { requesterId, state });
        } catch (err) {
          console.warn('Failed to send current state', err);
        }
      });

      socket.on('disconnect', (reason) => console.warn('Socket disconnected:', reason));

      // UI: BUTTONS DISABLED - These are now in the floating menu
      try {
        // Share button - HIDDEN (moved to floating menu)
        const shareBtn = document.createElement('button');
        shareBtn.className = 'btn btn-ghost';
        shareBtn.style.position = 'fixed';
        shareBtn.style.right = '-9999px';
        shareBtn.style.top = '-9999px';
        shareBtn.style.zIndex = -1;
        shareBtn.style.display = 'none';
        shareBtn.style.visibility = 'hidden';
        shareBtn.style.opacity = '0';
        shareBtn.style.pointerEvents = 'none';
        shareBtn.textContent = '🔁 Share view';
        shareBtn.title = 'Share current POS view with other devices';
        shareBtn.onclick = function() {
          try {
            const state = { cart, cartHistory, allProducts, proxyActive };
            socket.emit('pos:sync_state', { state }, (res) => {
              if (res && res.success) showNotification('🔁 Stanje podeljeno sa drugim uređajima', 'success');
              else showNotification('❌ Neuspelo deljenje stanja', 'error');
            });
          } catch (e) { console.warn(e); showNotification('❌ Greška pri deljenju stanja', 'error'); }
        };
        document.body.appendChild(shareBtn);

        // Request button - HIDDEN (moved to floating menu)
        const requestBtn = document.createElement('button');
        requestBtn.className = 'btn btn-ghost';
        requestBtn.style.position = 'fixed';
        requestBtn.style.right = '-9999px';
        requestBtn.style.top = '-9999px';
        requestBtn.style.zIndex = -1;
        requestBtn.style.display = 'none';
        requestBtn.style.visibility = 'hidden';
        requestBtn.style.opacity = '0';
        requestBtn.style.pointerEvents = 'none';
        requestBtn.textContent = '🔄 Request view';
        requestBtn.title = 'Request the current POS view from other devices';
        requestBtn.onclick = function() {
          try {
            if (!socket || !socket.id) {
              showNotification('⚠️ Socket not connected', 'warning');
              return;
            }
            socket.emit('pos:request_sync', { requesterId: socket.id }, (ack) => {
              showNotification('🔄 Request sent - waiting for response', 'info');
            });
          } catch (e) { console.warn(e); showNotification('❌ Greška pri slanju zahteva', 'error'); }
        };
        document.body.appendChild(requestBtn);

        // Connect / Join room button - HIDDEN (moved to floating menu)
        const connectBtn = document.createElement('button');
        connectBtn.className = 'btn btn-accent';
        connectBtn.style.position = 'fixed';
        connectBtn.style.right = '-9999px';
        connectBtn.style.top = '-9999px';
        connectBtn.style.zIndex = -1;
        connectBtn.style.display = 'none';
        connectBtn.style.visibility = 'hidden';
        connectBtn.style.opacity = '0';
        connectBtn.style.pointerEvents = 'none';
        connectBtn.textContent = '🔌 Connect';
        connectBtn.title = 'Join a room to sync with other devices';
        connectBtn.onclick = function() {
          try {
            if (!socket) { showNotification('⚠️ Socket not available', 'warning'); return; }
            const room = prompt('Enter room name to join (e.g. terminal-123):', localStorage.getItem('posRoom') || '');
            if (!room) return;
            localStorage.setItem('posRoom', room);
            socket.emit('pos:join', { room });
            showNotification('🔌 Pridruživanje sobi: ' + room, 'info');
          } catch (e) { console.warn(e); showNotification('❌ Greška pri spajanju', 'error'); }
        };
        document.body.appendChild(connectBtn);

        // Client list panel - DISABLED (clients shown in floating menu instead)
        const clientsPanel = document.createElement('div');
        clientsPanel.id = 'pos-clients-panel';
        clientsPanel.style.position = 'fixed';
        clientsPanel.style.left = '-9999px'; // Move off-screen
        clientsPanel.style.top = '-9999px';
        clientsPanel.style.zIndex = -1;
        clientsPanel.style.maxWidth = '360px';
        clientsPanel.style.background = 'linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0.01))';
        clientsPanel.style.border = '1px solid rgba(255,255,255,0.06)';
        clientsPanel.style.padding = '10px';
        clientsPanel.style.borderRadius = '10px';
        clientsPanel.style.backdropFilter = 'blur(6px)';
        clientsPanel.style.color = '#e6eef8';
        clientsPanel.style.fontSize = '13px';
        clientsPanel.style.display = 'none';
        clientsPanel.style.visibility = 'hidden';
        clientsPanel.style.opacity = '0';
        clientsPanel.style.pointerEvents = 'none';

        const clientsTitle = document.createElement('div');
        clientsTitle.style.fontWeight = '800';
        clientsTitle.style.marginBottom = '8px';
        clientsTitle.textContent = 'Connected devices';
        clientsPanel.appendChild(clientsTitle);

        const clientsList = document.createElement('div');
        clientsList.id = 'pos-clients-list';
        clientsList.style.display = 'flex';
        clientsList.style.flexDirection = 'column';
        clientsList.style.gap = '8px';
        clientsPanel.appendChild(clientsList);

        // Toggle visibility when clicking title
        clientsTitle.style.cursor = 'pointer';
        clientsTitle.onclick = () => {
          clientsList.style.display = clientsList.style.display === 'none' ? 'flex' : 'none';
        };

        document.body.appendChild(clientsPanel);

      // Small realtime status badge (shows whether server realtime is running)
      const statusBadge = document.createElement('div');
      statusBadge.id = 'pos-socket-status';
      statusBadge.style.fontSize = '12px';
      statusBadge.style.padding = '6px 8px';
      statusBadge.style.borderRadius = '8px';
      statusBadge.style.background = 'rgba(255,255,255,0.04)';
      statusBadge.style.color = '#cfe8ff';
      statusBadge.style.border = '1px solid rgba(255,255,255,0.04)';
      statusBadge.style.marginTop = '6px';
      statusBadge.style.textAlign = 'center';
      statusBadge.textContent = 'Realtime: unknown';
      clientsPanel.appendChild(statusBadge);

        // Helpers
        function fmtTs(ts) {
          if (!ts) return '-';
          try {
            const d = new Date(ts);
            return d.toLocaleString();
          } catch (e) { return String(ts); }
        }

        function renderClients(list) {
          try {
            clientsList.innerHTML = '';
            // Always hide this panel - clients are shown in floating menu instead
            clientsPanel.style.display = 'none';
            if (!list || Object.keys(list).length === 0) {
              clientsList.innerHTML = '<div class="small">No connected devices</div>';
              return;
            }
            // Keep panel hidden - clients are in floating menu
            clientsPanel.style.display = 'none';
            const items = Object.entries(list);
            items.forEach(([id, meta]) => {
              const row = document.createElement('div');
              row.style.display = 'flex';
              row.style.justifyContent = 'space-between';
              row.style.alignItems = 'center';
              row.style.gap = '8px';

              const left = document.createElement('div');
              left.style.display = 'flex';
              left.style.flexDirection = 'column';
              left.style.gap = '2px';
              const idLine = document.createElement('div');
              idLine.textContent = (meta.name || id);
              idLine.style.fontWeight = '700';
              idLine.style.fontSize = '13px';
              const roomsLine = document.createElement('div');
              roomsLine.textContent = (meta.rooms && meta.rooms.length) ? 'Rooms: ' + meta.rooms.join(', ') : 'Rooms: -';
              roomsLine.style.fontSize = '11px';
              roomsLine.style.color = 'var(--muted)';
              left.appendChild(idLine);
              left.appendChild(roomsLine);

              const right = document.createElement('div');
              right.style.textAlign = 'right';
              right.style.fontSize = '11px';
              right.style.color = 'var(--muted)';
              right.innerHTML = '<div>LastShared: ' + fmtTs(meta.lastShared) + '</div><div>LastApplied: ' + fmtTs(meta.lastApplied) + '</div>';

              row.appendChild(left);
              row.appendChild(right);
              clientsList.appendChild(row);
            });
          } catch (e) { console.warn('renderClients error', e); }
        }

        // Listen for clients list from server
        socket.on('pos:clients', (clients) => renderClients(clients));

        // Listen for server realtime status
        socket.on('pos:server_status', (info) => {
          try {
            const ts = info && info.time ? new Date(info.time).toLocaleTimeString() : new Date().toLocaleTimeString();
            statusBadge.textContent = 'Realtime: running (' + ts + ')';
            statusBadge.style.background = 'linear-gradient(90deg, rgba(34,197,94,0.12), rgba(34,197,94,0.06))';
            statusBadge.style.border = '1px solid rgba(34,197,94,0.25)';
          } catch (e) { /* ignore */ }
        });

        // Request an initial clients list when connected
        if (socket && socket.connected) socket.emit('pos:query_clients');
      } catch (e) { /* ignore UI injection errors */ }
    } else {
      console.info('Socket.io client not loaded; realtime features disabled');
    }
  } catch (err) {
    console.warn('Failed to init POS socket:', err.message);
  }
})();
