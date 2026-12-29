const CACHE = "fa-listas-v1";
const ASSETS = [
  "./",
  "index.html",
  "app.css",
  "pwa.css",
  "pwa.js",
  "manifest.webmanifest",
  "lib/filters.js",
  "lib/gist.js",
  "lib/platforms.js",
  "lib/sort.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/platforms/filmin.jpg",
  "icons/platforms/hbo-max.jpg",
  "icons/platforms/movistar.jpg",
  "icons/platforms/netflix.jpg",
  "icons/platforms/prime-video.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

// La cáscara de la app sale de la caché (red como respaldo); la API de GitHub y los pósters, siempre de la red.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "GET" || url.origin !== location.origin) return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)));
});
