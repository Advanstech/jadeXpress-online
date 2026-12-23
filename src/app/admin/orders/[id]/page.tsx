"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, Banknote, Check, Copy, CreditCard, ExternalLink, Mail, MapPin, Package, Phone, Printer, ShoppingBag, Truck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/components/Link";
import { DeliveryDialog } from "@/components/admin/DeliveryDialog";
import { AdminBadge, AdminEmpty, AdminError, AdminPageHeader } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminOrder, useInvalidateAdmin } from "@/hooks/useAdmin";
import { useAdmin } from "@/context/AuthContext";
import { canViewAllTransactions } from "@/config/site";
import { api } from "@/lib/api";
import { formatDateTime, formatGHS } from "@/lib/format";
import { orderTimeline } from "@/lib/orders";
import type { OrderStatus } from "@/types";

const statuses: OrderStatus[] = ["pending", "processing", "shipped", "delivered", "cancelled"];

function paymentTone(status: string) {
  return status === "paid" ? "success" : status === "failed" ? "danger" : "warning";
}

function statusTone(status: string): "success" | "warning" | "danger" | "info" | "jade" | "neutral" {
  if (status === "delivered") return "success";
  if (status === "cancelled") return "danger";
  if (status === "shipped") return "info";
  if (status === "processing") return "jade";
  if (status === "delivery_update") return "neutral";
  return "warning";
}

function timelineLabel(status: string) {
  return status === "delivery_update" ? "Delivery update" : status.replaceAll("_", " ");
}

export default function AdminOrderDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id;
  const { data: order, isLoading, isError, refetch } = useAdminOrder(id);
  const { role } = useAdmin();
  const canViewAll = canViewAllTransactions(role);
  const invalidate = useInvalidateAdmin();
  const [deliveryOpen, setDeliveryOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [copied, setCopied] = useState(false);

  const recordCash = async () => {
    if (!order || collecting) return;
    setCollecting(true);
    try {
      await api.post(`storefront/orders/${order.id}/collect-cash`);
      toast.success(`Cash recorded for ${order.orderNumber}.`);
      await Promise.all([refetch(), invalidate()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't record the cash payment.");
    } finally {
      setCollecting(false);
    }
  };

  const updateStatus = async (status: OrderStatus) => {
    if (!order || status === order.status) return;
    setUpdating(true);
    try {
      // No generic note: the API writes the delivery-aware line (e.g. "Handed
      // to Speedaf Express for delivery") from the saved courier block.
      await api.put(`storefront/orders/${order.id}/status`, { status });
      toast.success(`${order.orderNumber} marked ${status}.`);
      await Promise.all([refetch(), invalidate()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update this order.");
    } finally {
      setUpdating(false);
    }
  };

  const copyTrackingLink = async () => {
    if (!order) return;
    const url = `${window.location.origin}/track-order?order=${encodeURIComponent(order.orderNumber)}&email=${encodeURIComponent(order.email)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
      toast.success("Customer tracking link copied.");
    } catch {
      toast.error("Couldn't copy the tracking link.");
    }
  };

  if (isLoading) {
    return <div className="space-y-5"><Skeleton className="h-28 rounded-2xl" /><div className="grid gap-5 lg:grid-cols-3"><Skeleton className="h-96 rounded-2xl lg:col-span-2" /><Skeleton className="h-96 rounded-2xl" /></div></div>;
  }

  if (isError || !order) {
    return <div className="space-y-5"><AdminPageHeader title="Order workspace" /><AdminError message="This order could not be loaded. It may have been removed, or your session may have expired." onRetry={() => void refetch()} /><Link to="/admin/orders" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline"><ArrowLeft className="size-4" />Back to orders</Link></div>;
  }

  const address = order.shippingAddress;
  const courier = address.courier;
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  // Canonical order: from when the order was created to the latest delivery
  // status, matching the customer's status timeline.
  const timeline = orderTimeline(order.timeline, order.createdAt);

  return (
    <div className="space-y-6 pb-10">
      <Link to="/admin/orders" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"><ArrowLeft className="size-4" />All transactions</Link>
      <AdminPageHeader
        eyebrow="Sales · Order workspace"
        title={order.orderNumber}
        description={`Placed ${formatDateTime(order.createdAt)} · ${units} ${units === 1 ? "unit" : "units"} · ${address.deliveryBranch || "Online fulfilment"}`}
        actions={
          <>
            <AdminBadge tone={paymentTone(order.paymentStatus)}>{order.paymentStatus}</AdminBadge>
            <AdminBadge tone={statusTone(order.status)}>{order.status}</AdminBadge>
            <Button variant="outline" size="sm" onClick={() => window.print()}><Printer className="mr-2 size-4" />Print</Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
              <div><h2 className="font-display text-lg font-semibold">Items purchased</h2><p className="text-xs text-muted-foreground">{order.items.length} lines · {units} units</p></div>
              <Package className="size-5 text-primary" />
            </div>
            {order.items.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">No line items were recorded on this order.</p>
            ) : (
              <ul className="divide-y divide-border/60">
                {order.items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-4 sm:px-5">
                    <div className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/60 bg-white p-1.5">
                      {item.image ? <img src={item.image} alt="" className="size-full object-contain" /> : <Package className="size-5 text-muted-foreground/50" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium leading-snug text-foreground">{item.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{formatGHS(item.price)} × {item.quantity}</p>
                      {item.productId && <Link to={`/admin/products/${item.productId}`} className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">View product<ExternalLink className="size-3" /></Link>}
                    </div>
                    <p className="shrink-0 font-display text-sm font-semibold text-foreground">{formatGHS(item.price * item.quantity)}</p>
                  </li>
                ))}
              </ul>
            )}
            <dl className="ml-auto w-full max-w-sm space-y-2 border-t border-border/60 px-5 py-4 text-sm">
              <div className="flex justify-between text-muted-foreground"><dt>Subtotal</dt><dd>{formatGHS(order.subtotal)}</dd></div>
              <div className="flex justify-between text-muted-foreground"><dt>Delivery</dt><dd>{order.shippingFee === 0 ? "Free" : formatGHS(order.shippingFee)}</dd></div>
              <div className="flex justify-between border-t border-border/60 pt-3 font-display text-lg font-semibold text-foreground"><dt>Total</dt><dd>{formatGHS(order.total)}</dd></div>
            </dl>
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2"><Truck className="size-5 text-primary" /><h2 className="font-display text-lg font-semibold">Fulfilment timeline</h2></div>
            {timeline.length === 0 ? <p className="mt-4 text-sm text-muted-foreground">No timeline events yet.</p> : (
              <ol className="mt-5 space-y-0">
                {timeline.map((event, index) => (
                  <li key={`${event.createdAt}-${index}`} className="relative flex gap-3 pb-5 last:pb-0">
                    {index < timeline.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-border" />}
                    <span className="relative mt-1.5 size-[15px] shrink-0 rounded-full border-4 border-card bg-primary" />
                    <div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><AdminBadge tone={statusTone(event.status)}>{timelineLabel(event.status)}</AdminBadge><time className="text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</time></div><p className="mt-1.5 text-sm leading-relaxed text-foreground">{event.note}</p></div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-primary/20 bg-primary p-5 text-primary-foreground shadow-gold">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary-foreground/70">Next action</p>
            <h2 className="mt-1 font-display text-xl font-semibold">Move this order forward</h2>
            <div className="mt-4 space-y-3">
              {canViewAll ? (
                <>
                  <Select value={order.status} disabled={updating} onValueChange={(value) => void updateStatus(value as OrderStatus)}>
                    <SelectTrigger className="w-full border-white/25 bg-white text-foreground"><SelectValue /></SelectTrigger>
                    <SelectContent>{statuses.map((status) => <SelectItem key={status} value={status} className="capitalize">{status}</SelectItem>)}</SelectContent>
                  </Select>
                  <Button variant="secondary" className="w-full bg-white/15 text-white hover:bg-white/25" onClick={() => setDeliveryOpen(true)}><Truck className="mr-2 size-4" />Courier & tracking</Button>
                  {order.paymentMethod === "cash" && order.paymentStatus !== "paid" && order.status !== "cancelled" && (
                    <Button variant="secondary" className="w-full bg-white/15 text-white hover:bg-white/25" disabled={collecting} onClick={() => void recordCash()}>
                      <Banknote className="mr-2 size-4" />{collecting ? "Recording cash…" : "Cash received"}
                    </Button>
                  )}
                </>
              ) : (
                <p className="rounded-xl border border-white/20 bg-white/10 px-3 py-2 text-xs leading-relaxed text-white/80">
                  Only supervisors and managers can change fulfilment status or courier details.
                </p>
              )}
              <Button variant="secondary" className="w-full bg-white/15 text-white hover:bg-white/25" onClick={() => void copyTrackingLink()}>{copied ? <Check className="mr-2 size-4" /> : <Copy className="mr-2 size-4" />}{copied ? "Link copied" : "Copy customer link"}</Button>
            </div>
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2"><CreditCard className="size-5 text-primary" /><h2 className="font-display text-lg font-semibold">Payment</h2></div>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3"><dt className="text-muted-foreground">Status</dt><dd><AdminBadge tone={paymentTone(order.paymentStatus)}>{order.paymentStatus}</AdminBadge></dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Method</dt><dd className="text-right font-medium capitalize">{order.paymentMethod === "cash" ? "Cash on delivery" : order.paymentMethod?.replaceAll("_", " ") || "Not recorded"}</dd></div>
              <div className="flex justify-between gap-3"><dt className="text-muted-foreground">Gateway</dt><dd className="text-right font-medium capitalize">{order.paymentGateway || "—"}</dd></div>
              <div><dt className="text-muted-foreground">Reference</dt><dd className="mt-1 break-all rounded-lg bg-secondary/50 px-3 py-2 font-mono text-xs">{order.paymentReference || "No payment reference yet"}</dd></div>
            </dl>
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2"><UserRound className="size-5 text-primary" /><h2 className="font-display text-lg font-semibold">Customer</h2></div>
            <p className="mt-4 font-medium text-foreground">{address.recipientName || "Customer"}</p>
            <div className="mt-3 space-y-2 text-sm text-muted-foreground">
              <a href={`mailto:${order.email}`} className="flex items-start gap-2 break-all hover:text-primary"><Mail className="mt-0.5 size-4 shrink-0" />{order.email}</a>
              {address.phone && <a href={`tel:${address.phone}`} className="flex items-center gap-2 hover:text-primary"><Phone className="size-4 shrink-0" />{address.phone}</a>}
            </div>
            {order.customerId && <Link to={`/admin/customers/${order.customerId}`} className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">Open customer 360<ExternalLink className="size-3.5" /></Link>}
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft">
            <div className="flex items-center gap-2"><MapPin className="size-5 text-primary" /><h2 className="font-display text-lg font-semibold">Delivery</h2></div>
            <address className="mt-4 text-sm not-italic leading-relaxed text-muted-foreground">{[address.street, address.city, address.region, address.country].filter(Boolean).join(", ") || "No delivery address recorded."}{address.digitalAddress && <><br /><span className="font-medium text-foreground">GhanaPost GPS:</span> {address.digitalAddress}</>}</address>
            {courier && <div className="mt-4 rounded-xl border border-dashed border-primary/25 bg-primary/5 p-3 text-sm"><p className="font-medium text-foreground">{courier.provider || "Courier not assigned"}</p>{courier.service && <p className="text-muted-foreground">{courier.service}</p>}{courier.trackingNumber && <p className="mt-1 font-mono text-xs text-primary">#{courier.trackingNumber}</p>}{courier.eta && <p className="mt-1 text-xs text-muted-foreground">Expected: {courier.eta}</p>}</div>}
          </section>
        </aside>
      </div>

      {deliveryOpen && canViewAll && <DeliveryDialog order={order} onOpenChange={setDeliveryOpen} onSaved={() => { void refetch(); invalidate(); }} />}
    </div>
  );
}
