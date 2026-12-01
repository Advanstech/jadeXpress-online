"use client";
import { useState } from "react";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import { useAdminOrders, useInvalidateAdmin } from "@/hooks/useAdmin";
import { api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { DeliveryDialog } from "@/components/admin/DeliveryDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatGHS, formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Order, OrderStatus } from "@/types";

const statuses: OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const statusStyles: Record<string, string> = {
  pending: "bg-accent text-accent-foreground",
  processing: "bg-primary text-primary-foreground",
  shipped: "bg-primary/80 text-primary-foreground",
  delivered: "bg-primary text-primary-foreground",
  cancelled: "bg-destructive text-destructive-foreground",
};

// One-line courier read-out for the list; the dialog holds the detail.
function courierSummary(o: Order): string | null {
  const c = o.shippingAddress.courier;
  if (!c) return null;
  const parts = [c.provider, c.trackingNumber ? `#${c.trackingNumber}` : null].filter(
    Boolean,
  );
  return parts.length > 0 ? parts.join(" · ") : null;
}

function StatusSelect({
  value,
  disabled,
  onChange,
  className,
}: {
  value: OrderStatus;
  disabled?: boolean;
  onChange: (status: OrderStatus) => void;
  className?: string;
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as OrderStatus)} disabled={disabled}>
      <SelectTrigger
        className={cn(
          "h-9 w-[150px]",
          statusStyles[value] ?? "bg-muted text-muted-foreground",
          className,
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {statuses.map((s) => (
          <SelectItem key={s} value={s} className="capitalize">
            {s}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

export default function AdminOrders() {
  const { data: orders, isLoading } = useAdminOrders();
  const invalidate = useInvalidateAdmin();
  const [updating, setUpdating] = useState<string | null>(null);
  const [deliveryOrder, setDeliveryOrder] = useState<Order | null>(null);

  const updateStatus = async (orderId: string, status: OrderStatus) => {
    setUpdating(orderId);
    try {
      await api.put(`storefront/orders/${orderId}/status`, {
        status,
        note: "Status updated by store admin",
      });
      toast.success(`Order marked ${status}.`);
    } catch {
      toast.error("Couldn't update the order.");
    }
    setUpdating(null);
    invalidate();
  };

  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow">Admin</span>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground">
          Orders
        </h1>
        <p className="mt-1 text-muted-foreground">
          Manage every order across the store — update fulfilment status and the
          courier the customer sees on their tracking page.
        </p>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg" />
          ))}
        </div>
      ) : (orders ?? []).length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-secondary/30 py-16 text-center text-sm text-muted-foreground">
          No orders yet.
        </div>
      ) : (
        <>
          {/* Phones get cards: the table needs ~720px, and a sideways scroller
              inside a card is the kind of thing nobody notices. */}
          <ul className="space-y-3 md:hidden">
            {(orders ?? []).map((o) => {
              const units = o.items.reduce((s, i) => s + i.quantity, 0);
              return (
                <li
                  key={o.id}
                  className="rounded-lg border border-border bg-card p-4 shadow-soft"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium text-foreground">{o.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</p>
                    </div>
                    <p className="shrink-0 font-display text-lg font-semibold text-foreground">
                      {formatGHS(o.total)}
                    </p>
                  </div>

                  <dl className="mt-3 space-y-1 text-sm">
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-muted-foreground">Customer</dt>
                      <dd className="min-w-0 flex-1 break-words text-foreground">{o.email}</dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-muted-foreground">Ship to</dt>
                      <dd className="min-w-0 flex-1 break-words text-foreground">
                        {o.shippingAddress.recipientName}
                        {o.shippingAddress.deliveryBranch
                          ? ` · ${o.shippingAddress.deliveryBranch}`
                          : ""}
                      </dd>
                    </div>
                    <div className="flex gap-2">
                      <dt className="w-16 shrink-0 text-muted-foreground">Items</dt>
                      <dd className="flex-1 text-foreground">
                        {units} {units === 1 ? "unit" : "units"}
                      </dd>
                    </div>
                  </dl>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <Badge variant="outline" className="capitalize">
                      {o.paymentStatus}
                    </Badge>
                    <StatusSelect
                      value={o.status}
                      disabled={updating === o.id}
                      onChange={(status) => void updateStatus(o.id, status)}
                    />
                  </div>

                  <button
                    type="button"
                    onClick={() => setDeliveryOrder(o)}
                    aria-label={`Courier and tracking for ${o.orderNumber}`}
                    className="mt-3 flex w-full items-center justify-between gap-2 rounded-md border border-dashed border-border px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Truck className="size-3.5 shrink-0" />
                      <span className="truncate">
                        {courierSummary(o) ?? "Add courier & tracking"}
                      </span>
                    </span>
                    <span className="shrink-0 font-medium text-primary">Edit</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="hidden overflow-x-auto rounded-lg border border-border bg-card shadow-soft md:block">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-[0.14em] text-muted-foreground">
                  <th className="px-4 py-3 font-semibold">Order</th>
                  <th className="px-4 py-3 font-semibold">Customer</th>
                  <th className="px-4 py-3 font-semibold">Items</th>
                  <th className="px-4 py-3 font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Payment</th>
                  <th className="px-4 py-3 font-semibold">Delivery</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {(orders ?? []).map((o) => (
                  <tr
                    key={o.id}
                    className="border-b border-border last:border-0 hover:bg-secondary/30"
                  >
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{o.orderNumber}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatDate(o.createdAt)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">{o.email}</p>
                      <p className="text-xs text-muted-foreground">
                        {o.shippingAddress.recipientName}
                      </p>
                      {o.shippingAddress.deliveryBranch && (
                        <p className="text-xs font-medium text-primary">
                          {o.shippingAddress.deliveryBranch}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-foreground">
                      {o.items.reduce((s, i) => s + i.quantity, 0)}
                    </td>
                    <td className="px-4 py-3 font-medium text-foreground">
                      {formatGHS(o.total)}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="outline" className="capitalize">
                        {o.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setDeliveryOrder(o)}
                        aria-label={`Courier and tracking for ${o.orderNumber}`}
                        className="text-left text-xs text-muted-foreground underline-offset-2 hover:text-primary hover:underline"
                      >
                        {courierSummary(o) ?? "Add courier"}
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <StatusSelect
                        value={o.status}
                        disabled={updating === o.id}
                        onChange={(status) => void updateStatus(o.id, status)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {deliveryOrder && (
        <DeliveryDialog
          key={deliveryOrder.id}
          order={deliveryOrder}
          onOpenChange={(open) => {
            if (!open) setDeliveryOrder(null);
          }}
          onSaved={() => void invalidate()}
        />
      )}
    </div>
  );
}
