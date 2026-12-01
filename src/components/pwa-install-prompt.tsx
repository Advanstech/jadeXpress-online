"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "jx-store-install-dismissed-at";
// A dismissed prompt comes back after two weeks — never on every page view.
const DISMISS_MS = 14 * 24 * 60 * 60 * 1000;

// Money and admin screens get no sales pitch competing with the task.
const HIDDEN_PREFIXES = ["/admin", "/checkout", "/cart", "/account", "/offline"];

export function PwaInstallPrompt() {
  const pathname = usePathname() ?? "/";
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;

    // Chrome only fires beforeinstallprompt outside standalone mode.
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (standalone) return;

    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) ?? 0);
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_MS) return;
    } catch {
      // Storage blocked (private mode) — still fine to offer once per page view.
    }

    const onPrompt = (event: Event) => {
      event.preventDefault(); // keep Chrome's mini-infobar out of the way
      setDeferred(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setDeferred(null);
      try {
        localStorage.setItem(DISMISS_KEY, String(Date.now()));
      } catch {
        /* ignore */
      }
    };

    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (!deferred) return null;
  if (HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
    return null;
  }

  const install = async () => {
    const prompt = deferred;
    setDeferred(null);
    try {
      await prompt.prompt();
      const { outcome } = await prompt.userChoice;
      if (outcome === "accepted") return;
    } catch {
      // Prompt already consumed or blocked — nothing to recover.
    }
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  };

  const dismiss = () => {
    setDeferred(null);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {
      /* ignore */
    }
  };

  return (
    <aside
      aria-label="Install the JadeXpress app"
      className="fixed inset-x-3 bottom-3 z-[90] animate-in fade-in slide-in-from-bottom-3 sm:inset-x-auto sm:left-4 sm:bottom-4 sm:w-80"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="rounded-2xl border border-border bg-card/95 p-3 shadow-elegant backdrop-blur">
        <div className="flex items-start gap-3">
          <img
            src="/icons/icon-192.png"
            alt=""
            width={40}
            height={40}
            className="size-10 shrink-0 rounded-xl"
          />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold leading-tight text-foreground">
              Install JadeXpress
            </p>
            <p className="mt-0.5 text-xs leading-snug text-muted-foreground">
              One tap from your home screen, and pages you&rsquo;ve opened still
              load without a connection.
            </p>
          </div>
          <button
            type="button"
            onClick={dismiss}
            aria-label="Not now"
            className="-mr-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={install}
            className="inline-flex h-9 flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            <Download className="size-4" aria-hidden />
            Install
          </button>
          <button
            type="button"
            onClick={dismiss}
            className="h-9 rounded-xl px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            Not now
          </button>
        </div>
      </div>
    </aside>
  );
}
