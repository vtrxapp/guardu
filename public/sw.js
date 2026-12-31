// A small, deliberately limited service worker. It does not cache or
// serve app pages or data offline (that would show stale estate data,
// which is worse than no data). Its only job is: if a page can't be
// opened because there's no internet, or it's too slow to answer, show
// offline.html instead of the browser's own error or an endless wait.
//
// Change the number whenever offline.html or its font changes, so phones
// that already have the old copy fetch the new one.
const CACHE_NAME = "vaultex-offline-v4";
const OFFLINE_URL = "/offline.html";
const FONT_URL = "/brand/onest.woff2";

// How long a page may take to start answering before we call it slow.
const SLOW_MS = 8000;

// "Try again" on the offline page asks for more time, so a slow connection
// that does work still gets there in the end. It's used up by the next page
// that opens (being sent on to another address isn't a page yet).
const PATIENCE_MS = 60000;
let patientUntil = 0;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll([OFFLINE_URL, FONT_URL].map((url) => new Request(url, { cache: "reload" })))),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "vaultex-patient") patientUntil = Date.now() + PATIENCE_MS;
});

// Giving up on these could do harm or lose work that's nearly done: a form
// being sent, a sign-in link that only works once, and the log download.
function mayGiveUp(request) {
  const { pathname } = new URL(request.url);
  return request.method === "GET" && !pathname.startsWith("/auth/") && !pathname.endsWith("/export");
}

async function offlinePage(reason) {
  const cache = await caches.open(CACHE_NAME);
  const page = await cache.match(OFFLINE_URL);
  if (!page) return Response.error();
  const html = (await page.text()).replace('data-reason="offline"', `data-reason="${reason}"`);
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

function openPage(request) {
  const page = fetch(request).catch(() => offlinePage("offline"));
  if (!mayGiveUp(request)) return page;
  if (Date.now() < patientUntil) {
    return page.then((response) => {
      if (response.type !== "opaqueredirect") patientUntil = 0;
      return response;
    });
  }

  let timer;
  const tooSlow = new Promise((resolve) => {
    timer = setTimeout(() => resolve(offlinePage("slow")), SLOW_MS);
  });
  return Promise.race([page.finally(() => clearTimeout(timer)), tooSlow]);
}

self.addEventListener("fetch", (event) => {
  if (event.request.mode === "navigate") {
    event.respondWith(openPage(event.request));
  } else if (new URL(event.request.url).pathname === FONT_URL) {
    event.respondWith(caches.match(FONT_URL).then((font) => font || fetch(event.request)));
  }
});

// A visitor was let in or turned away - shows a system notification even
// if the app isn't open. The payload is plain JSON sent from the server
// (see src/lib/push.ts), not anything push services define themselves.
self.addEventListener("push", (event) => {
  let payload = { title: "Vaultex", body: "", url: "/resident" };
  try {
    payload = { ...payload, ...event.data.json() };
  } catch {
    // Ignore a malformed or missing payload; the fallback above still shows something.
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: "/icons/icon-192.png",
        badge: "/icons/badge-96.png",
        data: { url: payload.url },
      }),
      // Tell any open tab to refresh its data right away, so a resident
      // already looking at the app sees the pass's new status instantly
      // instead of only finding out when they next navigate.
      self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
        for (const client of clients) client.postMessage({ type: "vaultex-push" });
      }),
    ]),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/resident";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if (client.url.includes(url) && "focus" in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(url);
      }
    }),
  );
});
