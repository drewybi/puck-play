/* Puck Play — offline shell. HTML is network-first so a refresh picks up edits. */
const CACHE = "puck-play-v4";
const PRECACHE = [
  "./",
  "./index.html",
  "./play-creator.html",
  "./play-library.html",
  "./line-rotations.html",
  "./practice-planner.html",
  "./css/style.css",
  "./js/rink.js",
  "./js/auth.js",
  "./js/plays.js",
  "./js/library.js",
  "./js/creator.js",
  "./js/rotation.js",
  "./js/planner.js",
  "./assets/crest.svg",
  "./assets/watermark-skater.jpg",
  "./assets/favicon.png",
  "./assets/apple-touch-icon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/fonts/barlow-condensed-700.woff2",
  "./assets/fonts/barlow-condensed-800.woff2",
  "./manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  event.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || (req.mode === "navigate" ? caches.match("./index.html") : Promise.reject())))
  );
});
