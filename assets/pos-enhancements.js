// POS Enhancement Scripts - CSP Compliant
// =======================================

// Socket.IO Loading with fallbacks
function loadSocketIOFromCDN() {
  console.warn('Local Socket.IO failed, trying CDN...');
  const script = document.createElement('script');
  script.src = 'https://cdn.socket.io/4.8.0/socket.io.min.js';
  script.crossOrigin = 'anonymous';
  script.onload = () => {
    console.log('Socket.IO loaded from CDN');
    // Initialize socket after loading
    setTimeout(initializeSockets, 500);
  };
  script.onerror = () => {
    console.error('CDN also failed, trying alternative...');
    const script2 = document.createElement('script');
    script2.src = 'https://cdnjs.cloudflare.com/ajax/libs/socket.io/4.8.0/socket.io.js';
    script2.onload = () => {
      console.log('Socket.IO loaded from alternative CDN');
      setTimeout(initializeSockets, 500);
    };
    script2.onerror = () => {
      console.error('All Socket.IO CDNs failed');
      document.getElementById('pos-socket-status').textContent = '❌ Socket.IO failed to load';
      updateSocketStatus('no-socket');
    };
    document.head.appendChild(script2);
  };
  document.head.appendChild(script);
}

// Mobile viewport height fix
function setVHProperty() {
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty('--vh', `${vh}px`);
}

// Enhanced touch performance
function initializeTouchHandling() {
  let isTouch = false;
  document.addEventListener('touchstart', () => {
    isTouch = true;
    document.body.classList.add('touch-device');
  }, { passive: true });

  // Prevent zoom on inputs on iOS
  document.addEventListener('touchstart', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.type !== 'range') {
      e.target.style.fontSize = '16px';
    }
  }, { passive: true });
}

// Optimize scrolling performance
function optimizeScrolling() {
  if ('scrollBehavior' in document.documentElement.style) {
    document.documentElement.style.scrollBehavior = 'smooth';
  }
}

// Preload critical resources
function preloadCriticalResources() {
  const preloadLink = document.createElement('link');
  preloadLink.rel = 'prefetch';
  preloadLink.href = '/loyverse/items';
  document.head.appendChild(preloadLink);
}

// Initialize all enhancements
function initializeEnhancements() {
  // Set initial viewport height
  setVHProperty();
  
  // Update on resize and orientation change
  window.addEventListener('resize', setVHProperty);
  window.addEventListener('orientationchange', () => {
    setTimeout(setVHProperty, 100);
  });

  // Initialize touch handling
  initializeTouchHandling();
  
  // Optimize scrolling
  optimizeScrolling();
  
  // Preload resources
  preloadCriticalResources();
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeEnhancements);
} else {
  initializeEnhancements();
}

// Initialize Socket.IO check
setTimeout(() => {
  if (typeof initializeSockets === 'function') {
    console.log('Socket.IO available, initializing...');
    initializeSockets();
  } else {
    console.log('Socket.IO not available yet, waiting...');
    // Check again in 2 seconds
    setTimeout(() => {
      if (typeof initializeSockets === 'function') {
        initializeSockets();
      }
    }, 2000);
  }
}, 1000);