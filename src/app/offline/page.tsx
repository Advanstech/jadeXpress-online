import type { Metadata } from "next";
import Link from "next/link";
import { Leaf, PackageSearch, Phone, ShoppingBag, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SITE } from "@/config/site";
import { OfflineRetry } from "./retry-button";

export const metadata: Metadata = {
  title: "You're offline",
  description: "JadeXpress is offline for a moment — reconnect to keep shopping.",
  robots: { index: false, follow: false },
};

// The service worker precaches this route, so it must stay static and cheap.
export const dynamic = "force-static";

const quickLinks = [
  { href: "/shop", label: "Continue shopping", icon: ShoppingBag },
  { href: "/track-order", label: "Track an order", icon: PackageSearch },
];

export default function OfflinePage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-background px-5 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-elegant">
        <Leaf className="size-7" aria-hidden />
      </span>

      <p className="mt-8 inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium uppercase tracking-[0.18em] text-muted-foreground">
        <WifiOff className="size-3.5" aria-hidden />
        No connection
      </p>

      <h1 className="mt-4 font-display text-3xl font-semibold text-foreground sm:text-4xl">
        You&rsquo;re offline
      </h1>
      <p className="mt-3 max-w-md text-balance text-muted-foreground">
        Stock, prices and checkout need a live connection. Pages you already
        opened still work — reconnect and we&rsquo;ll pick up where you left off.
      </p>

      <div className="mt-7 flex w-full max-w-sm flex-col gap-3 sm:flex-row sm:justify-center">
        <OfflineRetry />
        <Button asChild variant="outline" className="rounded-xl">
          <Link href="/">Back to home</Link>
        </Button>
      </div>

      <ul className="mt-10 w-full max-w-sm space-y-2 text-left">
        {quickLinks.map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex items-center gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-accent"
            >
              <Icon className="size-4 text-primary" aria-hidden />
              {label}
              <span className="ml-auto text-xs text-muted-foreground">
                cached
              </span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="mt-8 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
        Need us now?
        <a
          href={`tel:${SITE.phone.replace(/\s+/g, "")}`}
          className="inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline"
        >
          <Phone className="size-3.5" aria-hidden />
          {SITE.phone}
        </a>
      </p>
    </main>
  );
}
