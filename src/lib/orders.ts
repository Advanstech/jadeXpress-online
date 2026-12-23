"use client";

import { api, ApiError } from "@/lib/api";
import type { OrderShippingAddress } from "@/types";

export interface TrackedOrderItem {
  name: string;
  price: number;
  quantity: number;
  image: string | null;
}

export interface TrackedTimelineEvent {
  status: string;
  note: string;
  createdAt: string;
}

/**
 * One canonical timeline for both the admin workspace and the customer view:
 * oldest first, running strictly from when the order was created to its latest
 * delivery status. The API appends events in order, but ties and out-of-band
 * writes can scramble them — sort defensively (stable on equal timestamps) and
 * never let an old row lose its "Order placed" starting point.
 */
export function orderTimeline(
  timeline: TrackedTimelineEvent[] | null | undefined,
  createdAt: string,
): TrackedTimelineEvent[] {
  const events = (timeline ?? [])
    .map((event, index) => ({ event, index }))
    .sort((a, b) => {
      const diff = Date.parse(a.event.createdAt) - Date.parse(b.event.createdAt);
      return Number.isNaN(diff) || diff === 0 ? a.index - b.index : diff;
    })
    .map(({ event }) => event);

  if (!events.some((event) => event.status === "pending")) {
    events.unshift({ status: "pending", note: "Order placed", createdAt });
  }
  return events;
}

export interface TrackedOrder {
  id: string;
  orderNumber: string;
  email: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentReference: string | null;
  subtotal: number;
  shippingFee: number;
  total: number;
  currency: string;
  shippingAddress: OrderShippingAddress;
  createdAt: string;
  items: TrackedOrderItem[];
  timeline: TrackedTimelineEvent[];
}

interface ApiOrderItem {
  name: string;
  pricePesewas: number;
  quantity: number;
  image: string | null;
}

interface ApiOrder {
  id: string;
  orderNumber: string;
  email: string;
  status: string;
  paymentStatus: string;
  paymentMethod?: string | null;
  paymentReference: string | null;
  subtotalPesewas: number;
  shippingFeePesewas: number;
  totalPesewas: number;
  currency: string;
  shippingAddress: OrderShippingAddress;
  createdAt: string;
  items: ApiOrderItem[];
  timeline: TrackedTimelineEvent[];
}

export async function trackOrder(
  orderNumber: string,
  email: string,
): Promise<TrackedOrder | null> {
  // Order numbers are stored upper-case (`JX-261130-1429`) and emails lower-case;
  // a customer typing "jx-261130-1429" must still find their order.
  const lookup = {
    orderNumber: orderNumber.trim().toUpperCase(),
    email: email.trim().toLowerCase(),
  };
  const url =
    `storefront/orders/track?orderNumber=${encodeURIComponent(lookup.orderNumber)}` +
    `&email=${encodeURIComponent(lookup.email)}`;
  try {
    const o = await api.get<ApiOrder>(url);
    return {
      id: o.id,
      orderNumber: o.orderNumber,
      email: o.email,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod ?? null,
      paymentReference: o.paymentReference ?? null,
      subtotal: o.subtotalPesewas / 100,
      shippingFee: o.shippingFeePesewas / 100,
      total: o.totalPesewas / 100,
      currency: o.currency,
      shippingAddress: o.shippingAddress,
      createdAt: o.createdAt,
      items: o.items.map((i) => ({
        name: i.name,
        price: i.pricePesewas / 100,
        quantity: i.quantity,
        image: i.image,
      })),
      timeline: o.timeline,
    };
  } catch (err) {
    // Only a 404 means "no such order". A timeout or a 5xx must not be reported
    // as wrong details, or a customer with a correct number retypes it forever.
    if (err instanceof ApiError && err.status === 404) return null;
    throw err;
  }
}
