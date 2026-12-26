// Lets the app open instantly and be installable. Bump the version when you change files.
const V = "sh-5", SHELL = ["/", "/play", "/css/site.css", "/js/site.js", "/css/base.css", "/css/phone.css", "/js/phone.js", "/js/avatar.js", "/js/net.js", "/js/install.js", "/js/ver.js", "/vendor/jsQR.js", "/icons/icon-192.png", "/fonts/bowlby-one-latin-400-normal.woff2", "/fonts/familjen-grotesk-latin-500-normal.woff2", "/fonts/familjen-grotesk-latin-700-normal.woff2", "/fonts/kalam-latin-700-normal.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== V).map((x) => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin || /^\/(api|ws|app\.webmanifest|tv)/.test(u.pathname)) return;
  const page = e.request.mode === "navigate" ? u.pathname : e.request; // Network first, so updates arrive straight away; cache when offline.
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const c = r.clone(); caches.open(V).then((k) => k.put(page, c)); } return r; }).catch(() => caches.match(page).then((r) => r || Response.error())));
});
