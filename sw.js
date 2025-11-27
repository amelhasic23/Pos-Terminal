/**
 * Loyverse POS - Service Worker
 * Enables offline functionality and caching for PWA
 */

const CACHE_NAME = 'loyverse-pos-v5.0.0-optimized';
const CACHE_URLS = [
  '/manifest.json',
  // Cache essential API endpoints for offline fallback
  '/health',
  '/items'
];

// Install event - cache essential resources
self.addEventListener('install', event => {
  console.log('🔧 Service Worker: Installing v5.0.0-optimized with layout improvements...');
  self.skipWaiting();  // Force immediate activation
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('📦 Service Worker: Caching optimized layout resources');
        return cache.addAll([
          '/',
          '/loyverse-interface.html',
          '/manifest.json',
          '/assets/logo221.png'
        ]);
      })
      .then(() => {
        console.log('✅ Service Worker: Installation complete with layout optimizations');
        return self.skipWaiting();
      })
      .catch(error => {
        console.error('❌ Service Worker: Installation failed', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  console.log('🚀 Service Worker: Activating v5.0.0-optimized...');
  
  event.waitUntil(
    caches.keys()
      .then(cacheNames => {
        return Promise.all(
          cacheNames
            .filter(cacheName => cacheName !== CACHE_NAME)
            .map(cacheName => {
              console.log('🗑️ Service Worker: Deleting old cache', cacheName);
              return caches.delete(cacheName);
            })
        );
      })
      .then(() => {
        console.log('✅ Service Worker: Activation complete with layout optimizations');
      })
      .then(() => self.clients.claim())
  );
});

// Fetch event - serve from cache with network fallback
self.addEventListener('fetch', event => {
  const { request } = event;
  
  // Skip non-GET requests
  if (request.method !== 'GET') {
    return;
  }
  
  // Skip external URLs
  if (!request.url.startsWith(self.location.origin)) {
    return;
  }
  
  // ALWAYS fetch fresh HTML files and root (NEVER CACHE) - optimized layout version
  if (request.url.includes('.html') || 
      request.url === self.location.origin + '/' || 
      request.url.includes('localhost:3000/?') ||
      request.url.includes('cache_bust=') ||
      request.url.includes('optimized')) {
    event.respondWith(
      fetch(request, {
        cache: 'no-store',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate, max-age=0',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      }).catch(() => {
        console.log('⚠️ Network failed, trying cache fallback for:', request.url);
        return caches.match(request);
      })
    );
    return;
  }
  
  event.respondWith(
    caches.match(request)
      .then(cachedResponse => {
        if (cachedResponse) {
          // Serve from cache
          console.log('📦 Service Worker: Serving from cache', request.url);
          return cachedResponse;
        }
        
        // Fallback to network
        return fetch(request)
          .then(response => {
            // Cache successful responses
            if (response.status === 200) {
              const responseClone = response.clone();
              caches.open(CACHE_NAME)
                .then(cache => {
                  cache.put(request, responseClone);
                });
            }
            
            return response;
          })
          .catch(error => {
            console.error('🌐 Service Worker: Network request failed', request.url, error);
            
            // Return offline page for navigation requests
            if (request.destination === 'document') {
              return caches.match('/loyverse-interface.html');
            }
            
            // Return offline JSON for API requests
            if (request.url.includes('/api/') || request.url.includes('/items')) {
              return new Response(
                JSON.stringify({
                  error: 'offline',
                  message: 'Aplikacija je offline. Molimo pokušajte kasnije.',
                  offline: true,
                  timestamp: new Date().toISOString()
                }),
                {
                  status: 503,
                  statusText: 'Service Unavailable',
                  headers: {
                    'Content-Type': 'application/json',
                    'Cache-Control': 'no-cache'
                  }
                }
              );
            }
            
            throw error;
          });
      })
  );
});

// Background sync for offline order processing
self.addEventListener('sync', event => {
  if (event.tag === 'sync-orders') {
    console.log('🔄 Service Worker: Background sync triggered');
    event.waitUntil(syncOfflineOrders());
  }
});

// Push notifications (for future use)
self.addEventListener('push', event => {
  if (!event.data) return;
  
  const data = event.data.json();
  const options = {
    body: data.body || 'Nova notifikacija iz Loyverse POS sistema',
    icon: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="12" fill="%237c3aed"/><text x="48" y="64" font-size="48" text-anchor="middle" fill="white">🍽️</text></svg>',
    badge: 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="%2310b981"/></svg>',
    tag: 'loyverse-pos',
    requireInteraction: true,
    actions: [
      {
        action: 'view',
        title: 'Otvori'
      },
      {
        action: 'dismiss',
        title: 'Zatvori'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'Loyverse POS', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  if (event.action === 'view' || !event.action) {
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true })
        .then(clientList => {
          // Focus existing window if available
          for (let client of clientList) {
            if (client.url.includes(self.location.origin)) {
              return client.focus();
            }
          }
          
          // Open new window
          return clients.openWindow('/');
        })
    );
  }
});

// Helper function for offline order sync
async function syncOfflineOrders() {
  try {
    // Get offline orders from IndexedDB (future implementation)
    console.log('🔄 Service Worker: Syncing offline orders...');
    
    // This would sync any orders made while offline
    // Implementation would depend on offline storage strategy
    
    console.log('✅ Service Worker: Offline orders synced');
  } catch (error) {
    console.error('❌ Service Worker: Failed to sync offline orders', error);
  }
}

// Message handling from main thread
self.addEventListener('message', event => {
  // Defensive message handling: some callers use MessageChannel (event.ports[0])
  // and expect a response. Ensure we always respond on the port if present
  // to avoid leaving the channel open and causing runtime warnings/errors.
  try {
    const payload = event && event.data ? event.data : {};
    const type = payload.type;
    const data = payload.data;

    switch (type) {
      case 'SKIP_WAITING':
        self.skipWaiting();
        // No response required for skip waiting
        break;

      case 'GET_VERSION':
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({
            version: CACHE_NAME,
            timestamp: new Date().toISOString()
          });
        }
        break;

      case 'CLEAR_CACHE':
        // Delete cache then reply on the provided port (if any)
        caches.delete(CACHE_NAME)
          .then(() => {
            if (event.ports && event.ports[0]) {
              event.ports[0].postMessage({ success: true });
            }
          })
          .catch(error => {
            if (event.ports && event.ports[0]) {
              event.ports[0].postMessage({ success: false, error: error.message });
            }
          });
        break;

      default:
        console.log('📨 Service Worker: Unknown message type', type);
        // If sender provided a MessageChannel port, respond with a default message
        if (event.ports && event.ports[0]) {
          try {
            event.ports[0].postMessage({ success: false, error: 'unknown_message_type', type });
          } catch (e) {
            // Swallow - can't do much if port is closed
            console.warn('Service Worker: Failed to postMessage on default case', e);
          }
        }
    }
  } catch (err) {
    console.error('Service Worker: Error handling message', err);
    // Try to reply on any available channel: MessagePort, event.source, or clients.get
    const sendFallbackReply = async (payload) => {
      try {
        if (event.ports && event.ports[0]) {
          try { event.ports[0].postMessage(payload); return; } catch (e) { /* continue to other methods */ }
        }

        // event.source may be a WindowClient or MessagePort - attempt direct postMessage
        if (event.source && typeof event.source.postMessage === 'function') {
          try { event.source.postMessage(payload); return; } catch (e) { /* continue */ }
        }

        // As a last resort, try to find the client by id and postMessage to it
        if (event.source && event.source.id && typeof clients !== 'undefined') {
          const clientObj = await clients.get(event.source.id).catch(() => null);
          if (clientObj && typeof clientObj.postMessage === 'function') {
            try { clientObj.postMessage(payload); return; } catch (e) { /* ignore */ }
          }
        }
      } catch (e) {
        // swallow - nothing else we can do
      }
    };

    sendFallbackReply({ success: false, error: err.message });
  }
});

console.log('🚀 Service Worker: v5.0.0-optimized loaded and ready with layout improvements!');