"use client";

import { useCallback, useEffect, useState } from "react";
import {
  LOCAL_DELIVERY_EVENT,
  loadLocalDeliveryProfile,
  updateLocalDeliveryProfile,
  type DeliveryContact,
} from "@/lib/delivery-profile";

/**
 * Device-local delivery contact for staff storefront sessions. Staff profiles
 * are managed in the POS app (and customer addresses are FK-bound to customer
 * rows), so a staff member's storefront checkout details live on this device.
 */
export function useLocalDeliveryContact(userId?: string | null) {
  const [contact, setContact] = useState<DeliveryContact | null>(null);

  useEffect(() => {
    if (!userId) {
      setContact(null);
      return;
    }
    const sync = () => setContact(loadLocalDeliveryProfile(userId).contact);
    sync();
    window.addEventListener(LOCAL_DELIVERY_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(LOCAL_DELIVERY_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, [userId]);

  const saveContact = useCallback(
    (next: DeliveryContact) => {
      if (!userId) return;
      updateLocalDeliveryProfile(userId, { contact: next });
    },
    [userId],
  );

  return { contact, saveContact };
}
