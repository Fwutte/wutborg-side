/* Madplan – service worker
   App-shell caching: selve siden virker offline. Data (kald til dit
   API) sendes altid til netværket, så I ser den nyeste madplan.
   Bump CACHE-versionen når du ændrer skallen. */

const CACHE = "madplan-shell-v20";
const SHELL = [
  "/madplan/",
  "/madplan/index.html",
  "/madplan/auth.js",
  "/madplan/freezer-model.js?v=3",
  "/madplan/prepper-model.js?v=5",
  "/madplan/prepper.js?v=5",
  "/madplan/prepper.css?v=5",
  "/madplan/manifest.json",
  "/madplan/icon.svg",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith("madplan-shell-") && k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);

  // Delt data må aldrig komme fra app-shell-cachen.
  if (url.origin === self.location.origin && url.pathname.startsWith("/api/")) {
    e.respondWith(fetch(e.request));
    return;
  }

  if (e.request.method !== "GET") return;

  // Hent den aktuelle side ved opstart. Bevar en offline kopi uden private API-svar.
  if (e.request.mode === "navigate" && url.origin === self.location.origin &&
      ["/madplan/", "/madplan/index.html"].includes(url.pathname)) {
    e.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const response = await fetch(e.request, { cache: "no-cache" });
        if (response.ok && response.headers.get("content-type")?.includes("text/html")) {
          await cache.put("/madplan/", response.clone()).catch(() => {});
        }
        return response;
      } catch {
        return (await cache.match("/madplan/")) || Response.error();
      }
    })());
    return;
  }
  e.respondWith(caches.open(CACHE).then(async cache =>
    (await cache.match(e.request)) || fetch(e.request)
  ));
});
