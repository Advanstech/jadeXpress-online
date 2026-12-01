"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { PackageSearch, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/motion/Reveal";
import { OrderView } from "@/components/order/OrderView";
import { OrderExplainer } from "@/components/order/OrderExplainer";
import { ApiError } from "@/lib/api";
import { trackOrder, type TrackedOrder } from "@/lib/orders";

// Written by checkout and by the success page — the last order on this device.
const LAST_ORDER_KEY = "jadexpress_last_order";

export default function TrackOrder() {
  const [orderNumber, setOrderNumber] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [searched, setSearched] = useState(false);
  const booted = useRef(false);

  const lookup = useCallback(async (orderNo: string, mail: string) => {
    setLoading(true);
    setSearched(true);
    try {
      const result = await trackOrder(orderNo, mail);
      setOrder(result);
      if (!result) toast.error("No order found for those details.");
    } catch (err) {
      setOrder(null);
      // An outage is not "wrong details" — say which it is, otherwise a customer
      // holding a correct order number keeps retyping it.
      toast.error(
        err instanceof ApiError && err.message
          ? err.message
          : "Could not look up your order. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  // Deep links arrive from the confirmation email, the checkout success page and
  // the account page as ?order=JX-…&email=…; open the status straight away
  // instead of asking the customer to type what we already know. Arriving from
  // the menu with no params, we only prefill the last order on this device and
  // leave the search alone — they may be tracking someone else's order.
  useEffect(() => {
    if (booted.current) return;
    booted.current = true;

    const params = new URLSearchParams(window.location.search);
    const presetOrder = (params.get("order") ?? params.get("orderNumber") ?? "").trim();
    const presetEmail = (params.get("email") ?? "").trim();
    if (presetOrder && presetEmail) {
      setOrderNumber(presetOrder);
      setEmail(presetEmail);
      void lookup(presetOrder, presetEmail);
      return;
    }

    try {
      const raw = sessionStorage.getItem(LAST_ORDER_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as { orderNumber?: string; email?: string };
      if (parsed.orderNumber) setOrderNumber(parsed.orderNumber);
      if (parsed.email) setEmail(parsed.email);
    } catch {
      /* storage blocked or unreadable — the form still works by hand */
    }
  }, [lookup]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderNumber.trim() || !email.trim()) {
      toast.error("Enter both your order number and email.");
      return;
    }
    void lookup(orderNumber, email);
  };

  return (
    <div className="bg-background">
      <section className="bg-primary text-primary-foreground">
        <div className="container py-14 md:py-20">
          <span className="eyebrow">Track order</span>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Where's my order?
          </h1>
          <p className="mt-3 max-w-xl text-primary-foreground/80">
            Enter your order number and the email you used at checkout to see
            live delivery status.
          </p>
        </div>
      </section>

      <section className="container py-12">
        <div className="grid gap-10 lg:grid-cols-[420px_1fr]">
          <Reveal>
            <form
              onSubmit={submit}
              className="rounded-lg border border-border bg-card p-6 shadow-soft"
              noValidate
            >
              <div className="space-y-4">
                <div>
                  <Label htmlFor="track-order-number" className="mb-1.5 block text-sm font-medium">
                    Order number
                  </Label>
                  <Input
                    id="track-order-number"
                    value={orderNumber}
                    onChange={(e) => setOrderNumber(e.target.value)}
                    placeholder="e.g. JX-261130-1429"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                </div>
                <div>
                  <Label htmlFor="track-email" className="mb-1.5 block text-sm font-medium">
                    Email
                  </Label>
                  <Input
                    id="track-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    autoComplete="email"
                    inputMode="email"
                  />
                </div>
                <Button type="submit" className="w-full shadow-gold" disabled={loading}>
                  <Search className="mr-2 size-4" />
                  {loading ? "Searching…" : "Track order"}
                </Button>
                <p className="text-xs text-muted-foreground">
                  Both must match the order — the number is on your confirmation
                  email, and it starts with <span className="font-medium">JX-</span>.
                </p>
              </div>
            </form>
          </Reveal>

          <div>
            {loading ? (
              <Skeleton className="h-96 w-full rounded-lg" />
            ) : order ? (
              <div className="space-y-4">
                <OrderExplainer orderNumber={order.orderNumber} email={order.email} />
                <Reveal>
                  <OrderView {...order} />
                </Reveal>
              </div>
            ) : searched ? (
              <div className="flex flex-col items-center gap-4 rounded-lg border border-dashed border-border bg-secondary/40 py-16 text-center">
                <PackageSearch className="size-10 text-muted-foreground" />
                <div>
                  <p className="font-display text-lg font-semibold text-foreground">
                    Order not found
                  </p>
                  <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                    Double-check your order number and the email used at
                    checkout. If you just placed it, give it a moment and try
                    again.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-secondary-foreground/20 bg-secondary/30 px-6 py-20 text-center text-sm text-muted-foreground">
                Your order status will appear here.
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
