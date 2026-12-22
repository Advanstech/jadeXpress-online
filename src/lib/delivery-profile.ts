import type { Address } from "@/types";

export interface DeliveryContact {
  recipientName: string;
  phone: string;
}

export interface LocalDeliveryProfile {
  contact: DeliveryContact | null;
  addresses: Address[];
}

const STORAGE_KEY = "jx_delivery_profiles_v1";

/** Fired whenever a local delivery profile changes in this tab. */
export const LOCAL_DELIVERY_EVENT = "jx:delivery-profile-changed";

function readAll(): Record<string, LocalDeliveryProfile> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, LocalDeliveryProfile>)
      : {};
  } catch {
    return {};
  }
}

export function loadLocalDeliveryProfile(userId: string): LocalDeliveryProfile {
  const stored = readAll()[userId];
  if (!stored) return { contact: null, addresses: [] };
  return {
    contact: stored.contact ?? null,
    addresses: Array.isArray(stored.addresses) ? stored.addresses : [],
  };
}

export function updateLocalDeliveryProfile(
  userId: string,
  update:
    | Partial<LocalDeliveryProfile>
    | ((current: LocalDeliveryProfile) => LocalDeliveryProfile),
): LocalDeliveryProfile {
  const current = loadLocalDeliveryProfile(userId);
  const next =
    typeof update === "function" ? update(current) : { ...current, ...update };
  if (typeof window !== "undefined") {
    try {
      const all = readAll();
      all[userId] = next;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    } catch {
      /* ignore storage quota/privacy errors */
    }
    window.dispatchEvent(
      new CustomEvent(LOCAL_DELIVERY_EVENT, { detail: { userId } }),
    );
  }
  return next;
}

export function createLocalAddressId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `local-${crypto.randomUUID()}`;
  }
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
