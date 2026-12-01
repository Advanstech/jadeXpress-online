/* JadeXpress storefront service worker.
 *
 * Goals, in order: never break a checkout, make repeat visits instant, and keep
 * a graceful "you're offline" shell.
 *
 *  - /api/* and anything cross-origin (the Railway API, the bank's pay page) is
 *    never touched. Payment status is polled live; a cached "paid" is worthless.
 *  - Navigations: network first, cache as the offline fallback.
 *  - /_next/static, images and fonts: cache first (they are content-hashed or
 *    immutable), with a bounded image cache so we do not fill the disk.
 *  - A new deploy bumps CACHE_VERSION; old caches are deleted on activate.
 */

const CACHE_VERSION = "2026-12-01.1";
const PREFIX = "jadexpress-store";
const SHELL = `${PREFIX}-shell-${CACHE_VERSION}`;
const PAGES = `${PREFIX}-pages-${CACHE_VERSION}`;
const ASSETS = `${PREFIX}-assets-${CACHE_VERSION}`;
const IMAGES = `${PREFIX}-images-${CACHE_VERSION}`;

const MAX_IMAGE_ENTRIES = 80;
const MAX_ASSET_ENTRIES = 200;

// Small, stable set: the offline shell must be available even on the very first
// visit (it is fetched at install time, long before anyone is offline).
const PRECACHE = [
  "/",
  "/offline",
  "/manifest.webmanifest",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/apple-touch-icon.png",
  "/favicon.ico",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      // allSettled: one 404 must not abort the whole install.
      .then((cache) => Promise.allSettled(PRECACHE.map((url) => cache.add(new Request(url, { cache: "reload" })))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([SHELL, PAGES, ASSETS, IMAGES]);
      const existing = await caches.keys();
      await Promise.all(existing.filter((key) => !keep.has(key)).map((key) => caches.delete(key)));
      // Navigation preload removes the SW start-up cost from every page load.
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.enable().catch(() => {});
      }
      await self.clients.claim();
    })(),
  );
});

/** Keep the newest `max` entries of a cache (Cache.keys() is insertion order). */
async function trim(cacheName, max) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= max) return;
  await Promise.all(keys.slice(0, keys.length - max).map((key) => cache.delete(key)));
}

function cacheable(response) {
  if (!response || response.status !== 200) return false;
  if (response.type !== "basic") return false; // opaque/redirect bodies are useless
  const cc = response.headers.get("cache-control") || "";
  return !/no-store/i.test(cc);
}

async function cacheFirst(request, cacheName, max) {
  const cached = await caches.match(request, { cacheName });
  if (cached) return cached;

  const response = await fetch(request);
  if (cacheable(response)) {
    const cache = await caches.open(cacheName);
    await cache.put(request, response.clone());
    if (max) void trim(cacheName, max);
  }
  return response;
}

async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (cacheable(response)) {
      const cache = await caches.open(cacheName);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const cached = await caches.match(request, { cacheName });
    if (cached) return cached;
    throw error;
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;

  // Only same-origin GETs. This alone keeps every API call (Railway) and every
  // bank pay page out of the cache.
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/")) return;
  if (request.headers.has("range")) return; // media / partial content

  // Router prefetches are cheap to redo, and caching them only evicts the pages
  // people actually visit. Let the browser fetch them straight from the server.
  if (request.headers.get("next-router-prefetch")) return;

  // The worker itself and the manifest always come from the network.
  if (url.pathname === "/sw.js" || url.pathname === "/manifest.webmanifest") return;

  // ── Document navigations ──────────────────────────────────────────────────
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const preloaded = await event.preloadResponse;
          const response = preloaded || (await fetch(request));
          if (cacheable(response)) {
            const cache = await caches.open(PAGES);
            await cache.put(request, response.clone());
            void trim(PAGES, 40);
          }
          return response;
        } catch {
          const cached = await caches.match(request, { cacheName: PAGES });
          if (cached) return cached;
          const shell = (await caches.match("/offline")) || (await caches.match("/"));
          if (shell) return shell;
          return new Response("You are offline and this page is not cached yet.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          });
        }
      })(),
    );
    return;
  }

  // ── Immutable build output ────────────────────────────────────────────────
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request, ASSETS, MAX_ASSET_ENTRIES));
    return;
  }

  // ── Images, icons, fonts ──────────────────────────────────────────────────
  if (/\.(?:png|jpe?g|webp|avif|svg|ico|gif|woff2?|ttf|otf)$/i.test(url.pathname)) {
    event.respondWith(cacheFirst(request, IMAGES, MAX_IMAGE_ENTRIES).catch(() => fetch(request)));
    return;
  }

  // ── Everything else (RSC payloads, JSON, etc.) ────────────────────────────
  event.respondWith(networkFirst(request, PAGES).catch(() => Response.error()));
});

self.addEventListener("message", (event) => {
  if (event.data === "SKIP_WAITING") self.skipWaiting();
});
