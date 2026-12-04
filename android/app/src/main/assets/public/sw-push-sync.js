// Custom Service Worker extensions for PUZZLE BUS:
// - Offline experience & network request fallback
// - Push Notifications & Notification Click routing
// - Background Sync API for offline score/ad queue recovery

const OFFLINE_CACHE = 'puzzle-bus-offline-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(OFFLINE_CACHE).then((cache) =>
      cache.addAll(['/', '/index.html', '/manifest.webmanifest', '/pwa-192x192.png']).catch(() => undefined)
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

// Intercept navigation requests when completely offline and serve cached shell
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match('/index.html');
        if (cached) return cached;
        const rootCached = await caches.match('/');
        if (rootCached) return rootCached;
        return new Response(
          '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>PUZZLE BUS - Offline</title></head><body style="font-family:sans-serif;text-align:center;padding:40px"><h2>PUZZLE BUS sedang Offline</h2><p>Periksa koneksi internet Anda lalu muat ulang halaman.</p></body></html>',
          { headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      })
    );
  }
});

// Push Notifications API
self.addEventListener('push', (event) => {
  let payload = {
    title: 'PUZZLE BUS',
    body: 'Armada bus siap meluncur! Lanjutkan level kotamu sekarang.',
    url: '/',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = { ...payload, ...parsed };
    } catch {
      payload.body = event.data.text() || payload.body;
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/pwa-192x192.png',
      badge: '/pwa-192x192.png',
      data: { url: payload.url || '/' },
    })
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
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

// Background Sync API
self.addEventListener('sync', (event) => {
  if (event.tag === 'puzzle-bus-sync-queue') {
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then((clients) => {
        clients.forEach((client) => {
          client.postMessage({ type: 'BACKGROUND_SYNC_TRIGGERED', tag: event.tag });
        });
      })
    );
  }
});
