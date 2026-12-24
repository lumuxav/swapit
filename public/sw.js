// Never cache a member page, private image, message or API response.
const cacheName = "swapit-offline-v2";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(cacheName);
      await cache.addAll(["/offline.html", "/swapit-192.png"]);
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    Promise.all([caches.delete("swapit-offline-v1"), self.clients.claim()]),
  ),
);
self.addEventListener("fetch", (event) => {
  if (
    event.request.mode === "navigate" &&
    event.request.method === "GET" &&
    new URL(event.request.url).origin === self.location.origin
  )
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/offline.html")),
    );
  if (
    event.request.method === "GET" &&
    event.request.url === self.location.origin + "/swapit-192.png"
  ) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match("/swapit-192.png")),
    );
  }
});
self.addEventListener("push", (event) =>
  event.waitUntil(
    self.registration.showNotification("SwapIt", {
      body: "You have a new alert. Open SwapIt for details.",
      icon: "/swapit-192.png",
      tag: "swapit",
    }),
  ),
);
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/alerts"));
});
