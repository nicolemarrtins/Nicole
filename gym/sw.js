/* Las Tres — caché offline. Sube VERSION cuando cambien los archivos. */
const VERSION = "lastres-v3";
const SHELL = ["./", "index.html", "manifest.webmanifest", "css/gym.css", "js/data.js", "js/figures.js", "js/firebase-config.js", "js/app.js", "icons/icon.svg", "icons/icon-192.png", "icons/apple-touch-icon.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf("lastres-") === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const font = url.hostname.indexOf("fonts.g") === 0 || (url.hostname === "www.gstatic.com" && url.pathname.indexOf("/firebasejs/") === 0);
  if (url.origin !== location.origin && !font) return;
  e.respondWith(caches.open(VERSION).then(function (c) {
    return c.match(req, { ignoreSearch: true }).then(function (hit) {
      const net = fetch(req).then(function (res) { if (res.ok || res.type === "opaque") c.put(req, res.clone()); return res; }).catch(function () { return hit || c.match("index.html"); });
      return hit || net;
    });
  }));
});
