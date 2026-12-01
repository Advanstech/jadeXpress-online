"use client";

import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Reload is the only reliable recovery from a lost connection, but it is the
 * one control that needs JavaScript — everything else on /offline is static.
 */
export function OfflineRetry() {
  return (
    <Button
      className="rounded-xl shadow-gold"
      onClick={() => window.location.reload()}
    >
      <RefreshCw className="size-4" aria-hidden />
      Try again
    </Button>
  );
}
