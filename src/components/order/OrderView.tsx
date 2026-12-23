import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { formatDate, formatDateTime, formatGHS } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  orderTimeline,
  type TrackedOrderItem,
  type TrackedTimelineEvent,
} from "@/lib/orders";

interface OrderViewProps {
  orderNumber: string;
  email?: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string | null;
  subtotal: number;
  shippingFee: number;
  total: number;
  currency: string;
  createdAt: string;
  items: TrackedOrderItem[];
  timeline: TrackedTimelineEvent[];
  shippingAddress: {
    recipientName: string;
    phone: string;
    email?: string;
    country: string;
    region: string;
    city: string;
    street: string;
    digitalAddress?: string | null;
    deliveryBranch?: string | null;
    courier?: {
      provider?: string;
      service?: string;
      eta?: string;
      trackingNumber?: string;
      dispatchedAt?: string;
      deliveredAt?: string;
    } | null;
  };
}

const statusStyles: Record<string, string> = {
  pending: "bg-accent text-accent-foreground",
  processing: "bg-primary text-primary-foreground",
  shipped: "bg-primary/80 text-primary-foreground",
  delivered: "bg-primary text-primary-foreground",
  cancelled: "bg-destructive text-destructive-foreground",
};

// Raw API values are lower-case machine names; these are what a customer reads.
const statusLabels: Record<string, string> = {
  pending: "Order placed",
  processing: "Confirmed — preparing",
  packed: "Packed",
  ready_for_pickup: "Ready for pickup",
  shipped: "On the way",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  delivery_update: "Delivery update",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const paymentLabels: Record<string, string> = {
  paid: "Paid",
  unpaid: "Payment pending",
  pending: "Payment pending",
  authorized: "Payment authorised",
  failed: "Payment failed",
  refunded: "Refunded",
  partially_refunded: "Partly refunded",
};

function label(map: Record<string, string>, value: string) {
  return map[value] ?? value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());
}

// The journey a customer actually cares about. `pending` is where every order
// starts, so it always reads as done once anything else has happened.
const progressSteps = [
  { key: "pending", label: "Placed" },
  { key: "processing", label: "Confirmed" },
  { key: "shipped", label: "On the way" },
  { key: "delivered", label: "Delivered" },
];

function DeliveryProgress({
  status,
  timeline,
}: {
  status: string;
  timeline: TrackedTimelineEvent[];
}) {
  if (status === "cancelled") {
    return (
      <div className="border-b border-border bg-destructive/10 px-5 py-3 text-sm font-medium text-destructive">
        This order was cancelled.
      </div>
    );
  }

  const reached = Math.max(
    0,
    progressSteps.findIndex((s) => s.key === status),
  );

  return (
    <div className="border-b border-border bg-secondary/20 px-4 py-4 sm:px-5">
      <ol className="flex items-start gap-1">
        {progressSteps.map((step, i) => {
          const done = i <= reached;
          const stamp = timeline.find((t) => t.status === step.key)?.createdAt;
          return (
            <li key={step.key} className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <span
                  className={cn(
                    "grid size-6 shrink-0 place-items-center rounded-full text-[10px] font-semibold",
                    done
                      ? "bg-primary text-primary-foreground"
                      : "bg-secondary text-muted-foreground",
                    i === reached && "ring-2 ring-primary/30",
                  )}
                >
                  {done ? <Check className="size-3.5" /> : i + 1}
                </span>
                {i < progressSteps.length - 1 && (
                  <span
                    className={cn(
                      "h-0.5 flex-1 rounded-full",
                      i < reached ? "bg-primary" : "bg-border",
                    )}
                  />
                )}
              </div>
              <p
                className={cn(
                  "mt-2 truncate text-xs font-medium",
                  done ? "text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </p>
              {stamp && (
                <p className="truncate text-[10px] text-muted-foreground">
                  {formatDate(stamp)}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function OrderView(order: OrderViewProps) {
  const timeline = orderTimeline(order.timeline, order.createdAt);
  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary/40 p-5">
        <div>
          <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
            Order
          </p>
          <p className="font-display text-lg font-semibold text-foreground">
            {order.orderNumber}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge className={cn(statusStyles[order.status] ?? "bg-muted text-muted-foreground")}>
            {label(statusLabels, order.status)}
          </Badge>
          <Badge variant={order.paymentMethod === "cash" && order.paymentStatus !== "paid" ? "secondary" : "outline"}>
            {order.paymentMethod === "cash" && order.paymentStatus !== "paid"
              ? "Pay cash on delivery"
              : label(paymentLabels, order.paymentStatus)}
            {/* Which rail actually took the money — card, momo, cash */}
            {order.paymentStatus === "paid" && order.paymentMethod
              ? ` · ${order.paymentMethod}`
              : ""}
          </Badge>
        </div>
      </div>

      <DeliveryProgress status={order.status} timeline={timeline} />

      <div className="grid gap-8 p-5 md:grid-cols-2">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-foreground">
            Items
          </h3>
          <ul className="mt-3 space-y-3">
            {order.items.map((item, i) => (
              <li key={i} className="flex gap-3">
                <div className="size-14 shrink-0 overflow-hidden rounded-md border border-border bg-secondary">
                  {item.image && (
                    <img
                      src={item.image}
                      alt={item.name}
                      crossOrigin="anonymous"
                      className="size-full object-cover"
                    />
                  )}
                </div>
                <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
                      {item.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">Qty {item.quantity}</p>
                  </div>
                  <span className="shrink-0 whitespace-nowrap text-sm font-medium text-foreground">
                    {formatGHS(item.price * item.quantity)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <Separator className="my-4" />
          <div className="space-y-1.5 text-sm">
            <Row label="Subtotal" value={formatGHS(order.subtotal)} />
            <Row
              label="Delivery"
              value={order.shippingFee === 0 ? "Free" : formatGHS(order.shippingFee)}
            />
            <Row label="Total" value={formatGHS(order.total)} strong />
          </div>
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-foreground">
            Delivery to
          </h3>
          <div className="mt-3 rounded-lg border border-border bg-secondary/30 p-4 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">
              {order.shippingAddress.recipientName}
            </p>
            <p>{order.shippingAddress.phone}</p>
            <p className="mt-1">
              {order.shippingAddress.street}, {order.shippingAddress.city}
            </p>
            <p>
              {order.shippingAddress.region}, {order.shippingAddress.country}
            </p>
            {order.shippingAddress.digitalAddress && (
              <p>GhanaPost GPS: {order.shippingAddress.digitalAddress}</p>
            )}
            {order.shippingAddress.deliveryBranch && (
              <p className="mt-1 font-medium text-foreground">
                Dispatching from: {order.shippingAddress.deliveryBranch}
              </p>
            )}
          </div>
          <DeliveryMap order={order} />
          {(order.shippingAddress.courier?.provider ||
            order.shippingAddress.courier?.trackingNumber) && (
            <div className="mt-3 rounded-lg border border-primary/20 bg-primary/[0.04] p-4 text-sm">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">
                Courier
              </p>
              <p className="mt-1 font-medium text-foreground">
                {order.shippingAddress.courier?.provider ?? "JadeXpress delivery"}
                {order.shippingAddress.courier?.service &&
                  ` · ${order.shippingAddress.courier.service}`}
              </p>
              {order.shippingAddress.courier?.trackingNumber && (
                <p className="mt-1 text-xs font-medium text-primary">
                  Tracking {order.shippingAddress.courier.trackingNumber}
                </p>
              )}
              {order.shippingAddress.courier?.eta &&
                order.status !== "delivered" && (
                  <p className="text-sm text-muted-foreground">
                    Expected: {order.shippingAddress.courier.eta}
                  </p>
                )}
              {order.shippingAddress.courier?.dispatchedAt && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Dispatched {formatDateTime(order.shippingAddress.courier.dispatchedAt)}
                </p>
              )}
              {order.shippingAddress.courier?.deliveredAt && (
                <p className="text-xs font-medium text-primary">
                  Delivered {formatDateTime(order.shippingAddress.courier.deliveredAt)}
                </p>
              )}
            </div>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Placed {formatDateTime(order.createdAt)}
          </p>
        </div>
      </div>

      <div className="border-t border-border p-5">
        <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-foreground">
          Status timeline
        </h3>
        <ol className="mt-4 space-y-4">
          {timeline.map((event, i) => (
            <li key={i} className="flex gap-3">
              <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
                <Check className="size-3.5" />
              </span>
              <div>
                <p className="text-sm font-medium text-foreground">
                  {label(statusLabels, event.status)}
                </p>
                {event.note && event.note !== label(statusLabels, event.status) && (
                  <p className="text-sm text-muted-foreground">{event.note}</p>
                )}
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(event.createdAt)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function DeliveryMap({ order }: { order: OrderViewProps }) {
  const a = order.shippingAddress;
  const query = [a.street, a.city, a.region, a.country]
    .filter(Boolean)
    .join(", ");
  if (!query) return null;
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=15&output=embed`;
  return (
    <div className="mt-3 overflow-hidden rounded-lg border border-border">
      <iframe
        title={`Delivery location for ${order.orderNumber}`}
        src={src}
        className="h-56 w-full"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
      <p className="bg-secondary/40 px-3 py-2 text-xs text-muted-foreground">
        Approximate delivery area — dispatching from{" "}
        {a.deliveryBranch ?? "nearest JadeXpress branch"}
      </p>
    </div>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={strong ? "font-medium text-foreground" : "text-muted-foreground"}>
        {label}
      </span>
      <span className={strong ? "font-display text-base font-semibold text-foreground" : "font-medium text-foreground"}>
        {value}
      </span>
    </div>
  );
}
