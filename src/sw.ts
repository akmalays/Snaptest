// @ts-nocheck
// Service Worker for Snaptest PWA
// Handles: Workbox precaching + Push notifications + Notification click
// Built with injectManifest strategy via vite-plugin-pwa

import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';

declare let self: ServiceWorkerGlobalScope;

cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

// ─── Push Notification Handler ────────────────────────────────
self.addEventListener('push', (event) => {
  if (!event.data) return;

  let data: { title: string; body: string; type?: string; url?: string };
  try {
    data = event.data.json();
  } catch {
    data = { title: 'Snaptest', body: event.data.text() };
  }

  const iconMap: Record<string, string> = {
    test_active:    '/icons/icon-192x192.png',
    test_inactive:  '/icons/icon-192x192.png',
    graded:         '/icons/icon-192x192.png',
    new_submission: '/icons/icon-192x192.png',
  };

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: iconMap[data.type ?? ''] ?? '/icons/icon-192x192.png',
      badge: '/icons/icon-72x72.png',
      tag: data.type ?? 'snaptest',
      renotify: true,
      data: { url: data.url ?? '/' },
    })
  );
});

// ─── Notification Click Handler ───────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === url && 'focus' in client) return client.focus();
      }
      if (self.clients.openWindow) return self.clients.openWindow(url);
    })
  );
});
