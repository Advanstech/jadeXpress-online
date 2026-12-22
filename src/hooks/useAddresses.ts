"use client";

import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import type { Address } from "@/types";
import {
  LOCAL_DELIVERY_EVENT,
  createLocalAddressId,
  loadLocalDeliveryProfile,
  updateLocalDeliveryProfile,
} from "@/lib/delivery-profile";

export function useAddresses() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const isStaff = user?.type === "staff";
  const userId = user?.id;

  // Staff addresses live in localStorage; keep the query cache fresh when the
  // profile page, checkout or another tab edits them.
  useEffect(() => {
    if (!isStaff || !userId) return;
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ userId?: string }>).detail;
      if (detail?.userId && detail.userId !== userId) return;
      void qc.invalidateQueries({ queryKey: ["addresses", userId] });
    };
    window.addEventListener(LOCAL_DELIVERY_EVENT, onChange);
    window.addEventListener("storage", onChange);
    return () => {
      window.removeEventListener(LOCAL_DELIVERY_EVENT, onChange);
      window.removeEventListener("storage", onChange);
    };
  }, [isStaff, userId, qc]);

  return useQuery<Address[]>({
    queryKey: ["addresses", user?.id],
    enabled: !!user,
    queryFn: async () => {
      if (!user) return [];
      if (isStaff) return loadLocalDeliveryProfile(user.id).addresses;
      return api.get<Address[]>("storefront/addresses");
    },
  });
}

export function useAddressMutations() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isStaff = user?.type === "staff";
  const userId = user?.id;
  const key = ["addresses", userId];

  const invalidate = () =>
    qc.invalidateQueries({ queryKey: ["addresses"] });

  const applyLocal = (updater: (list: Address[]) => Address[]) => {
    if (!userId) return [];
    const current = loadLocalDeliveryProfile(userId).addresses;
    const next = updater(current);
    updateLocalDeliveryProfile(userId, { addresses: next });
    qc.setQueryData(key, next);
    return next;
  };

  const insert = async (input: Omit<Address, "id">): Promise<Address> => {
    if (isStaff && userId) {
      const created: Address = { ...input, id: createLocalAddressId() };
      applyLocal((list) => {
        const base = input.isDefault
          ? list.map((a) => ({ ...a, isDefault: false }))
          : list;
        return [...base, created];
      });
      return created;
    }
    const created = await api.post<Address>("storefront/addresses", input);
    await invalidate();
    return created;
  };

  const update = async (
    id: string,
    input: Partial<Address>,
  ): Promise<Address | null> => {
    if (isStaff && userId) {
      let updated: Address | null = null;
      applyLocal((list) => {
        const target = list.find((a) => a.id === id);
        if (!target) return list;
        updated = { ...target, ...input, id: target.id };
        return list.map((a) => {
          if (a.id === id) return updated as Address;
          return input.isDefault ? { ...a, isDefault: false } : a;
        });
      });
      if (!updated) throw new Error("Address not found.");
      return updated;
    }
    const res = await api.put<Address>(`storefront/addresses/${id}`, input);
    await invalidate();
    return res;
  };

  const remove = async (id: string) => {
    if (isStaff && userId) {
      applyLocal((list) => list.filter((a) => a.id !== id));
      return;
    }
    await api.delete<void>(`storefront/addresses/${id}`);
    await invalidate();
  };

  const setDefault = async (id: string) => {
    if (isStaff && userId) {
      applyLocal((list) =>
        list.map((a) => ({ ...a, isDefault: a.id === id })),
      );
      return;
    }
    await api.put<Address>(`storefront/addresses/${id}`, { isDefault: true });
    await invalidate();
  };

  return { insert, update, remove, setDefault };
}
