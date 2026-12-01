"use client";

import { useState } from "react";
import { Truck } from "lucide-react";
import { toast } from "sonner";
import { api, ApiError } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Order, OrderStatus } from "@/types";

// Common Ghana rails first — the field still accepts any carrier name, which
// matters because small in-house riders come and go faster than a list.
const COURIER_PRESETS = [
  "Speedaf Express",
  "DHL Express Ghana",
  "Glovo",
  "Bolt Delivery",
  "Yango Delivery",
  "Jumia Logistics",
  "In-house rider",
  "Customer pickup",
];

const statuses: OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

/**
 * Staff write path for the courier block that the customer tracking page
 * renders. Saving here posts to PUT /storefront/orders/:id/status, which merges
 * `shippingAddress.courier` and appends a timeline event in one transaction —
 * so the customer sees the change on their next lookup.
 */
export function DeliveryDialog({
  order,
  onOpenChange,
  onSaved,
}: {
  order: Order;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const courier = order.shippingAddress.courier ?? {};
  const [status, setStatus] = useState<OrderStatus>(order.status);
  const [provider, setProvider] = useState(courier.provider ?? "");
  const [service, setService] = useState(courier.service ?? "");
  const [trackingNumber, setTrackingNumber] = useState(courier.trackingNumber ?? "");
  const [eta, setEta] = useState(courier.eta ?? "");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      await api.put(`storefront/orders/${order.id}/status`, {
        status,
        note: note.trim(),
        courier: {
          provider: provider.trim(),
          service: service.trim(),
          trackingNumber: trackingNumber.trim(),
          eta: eta.trim(),
        },
      });
      toast.success(
        status === "delivered"
          ? `${order.orderNumber} marked delivered.`
          : `${order.orderNumber} updated.`,
      );
      onOpenChange(false);
      onSaved();
    } catch (err) {
      toast.error(
        err instanceof ApiError && err.message
          ? err.message
          : "Couldn't save the delivery update.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onOpenChange(false)}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader className="text-left">
          <DialogTitle className="flex items-center gap-2">
            <Truck className="size-4 text-primary" />
            Courier &amp; tracking
          </DialogTitle>
          <DialogDescription>
            {order.orderNumber} · {order.shippingAddress.recipientName}
            {order.shippingAddress.city ? `, ${order.shippingAddress.city}` : ""}.
            Changes appear on the customer&apos;s tracking page immediately.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="delivery-status">Fulfilment status</Label>
            <Select value={status} onValueChange={(v) => setStatus(v as OrderStatus)}>
              <SelectTrigger id="delivery-status" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {statuses.map((s) => (
                  <SelectItem key={s} value={s} className="capitalize">
                    {s === "shipped" ? "shipped — handed to courier" : s}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="delivery-provider">Courier</Label>
              <Input
                id="delivery-provider"
                list="courier-presets"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
                placeholder="e.g. Speedaf Express"
                autoComplete="off"
              />
              <datalist id="courier-presets">
                {COURIER_PRESETS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="delivery-service">Service</Label>
              <Input
                id="delivery-service"
                value={service}
                onChange={(e) => setService(e.target.value)}
                placeholder="e.g. Same-day"
                autoComplete="off"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="delivery-tracking">Tracking / waybill</Label>
              <Input
                id="delivery-tracking"
                value={trackingNumber}
                onChange={(e) => setTrackingNumber(e.target.value)}
                placeholder="e.g. SPD-884201"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="delivery-eta">Expected</Label>
              <Input
                id="delivery-eta"
                value={eta}
                onChange={(e) => setEta(e.target.value)}
                placeholder="e.g. Today by 6pm"
                autoComplete="off"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="delivery-note">Note to the customer</Label>
            <Textarea
              id="delivery-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              maxLength={500}
              placeholder="Shown on the tracking timeline, e.g. Rider called, no answer — will retry tomorrow."
            />
            <p className="text-xs text-muted-foreground">
              Leave blank and we write a sensible line from the status and courier.
            </p>
          </div>

          {(courier.dispatchedAt || courier.deliveredAt) && (
            <div className="rounded-md border border-border bg-secondary/30 px-3 py-2 text-xs text-muted-foreground">
              {courier.dispatchedAt && (
                <p>Dispatched {formatDateTime(courier.dispatchedAt)}</p>
              )}
              {courier.deliveredAt && (
                <p>Delivered {formatDateTime(courier.deliveredAt)}</p>
              )}
            </div>
          )}
        </div>

        <DialogFooter className="flex-row justify-end gap-2 sm:space-x-0">
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={saving} className="shadow-gold">
            {saving ? "Saving…" : status === "delivered" ? "Save & mark delivered" : "Save update"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
