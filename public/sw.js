const CACHE_NAME = 'paulistano-pwa-cache-v3';
const APP_SHELL_ASSETS = [
  '/manifest.json',
  '/icon-192.svg',
  '/icon-512.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL_ASSETS))
      .catch(() => undefined)
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((oldKey) => caches.delete(oldKey))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept or serve stale cache on localhost development server or external APIs/CDNs
  if (
    url.hostname === 'localhost' ||
    url.hostname === '127.0.0.1' ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('firebase') ||
    url.hostname.includes('unsplash.com') ||
    url.pathname.startsWith('/_next/')
  ) {
    return;
  }

  // Navigation requests in production: Network-First with Offline Fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          const cloned = networkResponse.clone();
          caches
            .open(CACHE_NAME)
            .then((cache) => cache.put(request, cloned))
            .catch(() => undefined);
          return networkResponse;
        })
        .catch(() =>
          caches.match(request).then((cached) => cached || caches.match('/'))
        )
    );
  }
});

// Web Push API listener for server-sent push events
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Pizzaria e Sorveteria Paulistano',
    body: 'O status do seu pedido foi atualizado! Toque para acompanhar.',
    icon: '/icon-192.svg',
    badge: '/icon-192.svg',
    tag: 'order-status-update',
    url: '/?source=push-tracking',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        ...payload,
        ...parsed,
      };
    } catch {
      const text = event.data.text();
      if (text) {
        payload.body = text;
      }
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon || '/icon-192.svg',
      badge: payload.badge || '/icon-192.svg',
      tag: payload.tag || 'order-status-update',
      data: {
        url: payload.url || '/?source=push-tracking',
      },
    })
  );
});

// Client-to-ServiceWorker bridge for real-time Firestore KDS status updates
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'SHOW_ORDER_NOTIFICATION' || !data.payload) {
    return;
  }

  const { title, body, icon, badge, tag, data: notificationData } = data.payload;
  event.waitUntil(
    self.registration.showNotification(
      title || 'Pizzaria e Sorveteria Paulistano',
      {
        body: body || 'Status do pedido atualizado.',
        icon: icon || '/icon-192.svg',
        badge: badge || '/icon-192.svg',
        tag: tag || 'order-status-update',
        data: notificationData || { url: '/?source=push-tracking' },
      }
    )
  );
});

// Notification click handler to focus or open the order tracking view
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && event.notification.data.url) ||
    '/?source=push-tracking';

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((clientList) => {
        for (const client of clientList) {
          if ('focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
