'use strict';
// Service Worker der Web-App: macht Sternenwacht offline spielbar und hält es aktuell.
//
// Ablauf: Das Spiel startet immer sofort aus dem Offline-Speicher. Gleichzeitig wird
// jede Datei im Hintergrund beim Server nachgeprüft. Hat sich etwas geändert, landet
// die neue Version im Speicher und ein Merker (__update__) wird gesetzt. Das Spiel
// zeigt dann im Hauptmenü "Update bereit" an; nach dem Neustart läuft die neue Version.
// Der Spielstand liegt getrennt im localStorage und bleibt bei Updates erhalten.

const CACHE = 'sternenwacht-v1'; // muss mit PWA_CACHE in js/data.js übereinstimmen
const FLAG = './__update__';

// Alles, was für den Offline-Start nötig ist (wird von tools/build.js geprüft).
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './js/data.js',
  './js/font.js',
  './js/sprites.js',
  './js/backdrop.js',
  './js/audio.js',
  './js/save.js',
  './js/input.js',
  './js/ui.js',
  './js/game.js',
  './js/modules.js',
  './js/screens.js',
  './js/dialog.js',
  './js/main.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) {
        if (key.startsWith('sternenwacht-') && key !== CACHE) await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  for (let i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
  return true;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const key = url.origin + url.pathname; // Suchparameter ignorieren

  const work = (async () => {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(key);
    const before = cached ? cached.clone() : null;
    const refresh = (async () => {
      try {
        const res = await fetch(key, { cache: 'no-cache' });
        if (!res.ok || res.redirected) return res;
        if (before) {
          const [a, b] = await Promise.all([before.arrayBuffer(), res.clone().arrayBuffer()]);
          if (!sameBytes(a, b)) await cache.put(FLAG, new Response(String(Date.now())));
        }
        await cache.put(key, res.clone());
        return res;
      } catch (err) {
        return null; // offline
      }
    })();
    return { cached, refresh };
  })();

  event.respondWith(
    work.then(async ({ cached, refresh }) => cached || (await refresh) || new Response('Offline', { status: 503, statusText: 'Offline' })),
  );
  event.waitUntil(work.then(({ refresh }) => refresh));
});
