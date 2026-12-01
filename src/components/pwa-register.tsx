"use client";

import { useEffect } from "react";
import { toast } from "sonner";

/**
 * Registers the storefront service worker (`public/sw.js`).
 *
 * Deliberately quiet: it never blocks rendering, never throws into the app, and
 * never reloads the page on its own — a customer mid-checkout is worth more than
 * a fresh bundle. A new deploy shows a toast with a Refresh action instead, and
 * a genuine ChunkLoadError (stale chunk after a deploy) still self-heals once.
 */
export function PwaRegister() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    // A production build opened on localhost leaves a worker behind that serves
    // stale /_next/static chunks in dev — clear it out.
    if (process.env.NODE_ENV !== "production") {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        if (registrations.length === 0) return;
        Promise.all(registrations.map((reg) => reg.unregister())).then(() => {
          if (!("caches" in window)) return;
          caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))));
        });
      });
      return;
    }

    // First install also fires controllerchange (null → controller); that one
    // must not be announced as an update.
    let hadController = Boolean(navigator.serviceWorker.controller);

    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Installability is best-effort — never let it affect the store.
      });
    };
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    // Browsers only look for a new worker on navigation; check when the tab
    // comes back into focus so a returning visitor is never stuck on a deploy.
    const checkForUpdate = () => {
      if (document.visibilityState !== "visible") return;
      navigator.serviceWorker
        .getRegistration("/sw.js")
        .then((reg) => reg?.update().catch(() => {}))
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", checkForUpdate);
    window.addEventListener("focus", checkForUpdate);

    const onControllerChange = () => {
      if (!hadController) {
        hadController = true;
        return;
      }
      toast("JadeXpress has been updated", {
        id: "pwa-update",
        description: "Refresh to load the newest version.",
        action: { label: "Refresh", onClick: () => window.location.reload() },
        duration: 15_000,
      });
    };
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    // After a deploy an already-loaded page can reference chunks that no longer
    // exist, which crashes navigation. Reload once; the new worker serves the
    // fresh chunks. The timestamp guard allows one retry per minute, not a loop.
    const isChunkError = (value: unknown) => {
      const name = (value as { name?: string } | null)?.name;
      const text =
        name === "ChunkLoadError" ? name : `${(value as { message?: string } | null)?.message ?? value ?? ""}`;
      return /chunkloaderror|loading chunk|failed to fetch dynamically imported module|dynamically imported module/i.test(
        text,
      );
    };
    const recoverFromChunkError = () => {
      try {
        const last = Number(sessionStorage.getItem("jx-chunk-reload") ?? 0);
        if (Date.now() - last < 60_000) return;
        sessionStorage.setItem("jx-chunk-reload", String(Date.now()));
      } catch {
        // Private mode — fall through and reload once without the guard.
      }
      window.location.reload();
    };
    const onError = (event: ErrorEvent) => {
      if (isChunkError(event.error ?? event.message)) recoverFromChunkError();
    };
    const onRejection = (event: PromiseRejectionEvent) => {
      if (isChunkError(event.reason)) recoverFromChunkError();
    };
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    return () => {
      document.removeEventListener("visibilitychange", checkForUpdate);
      window.removeEventListener("focus", checkForUpdate);
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
    };
  }, []);

  return null;
}
