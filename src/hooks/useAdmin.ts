"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { mapApiOrder, type ApiOrder } from "@/hooks/useOrders";
import type { Order, Product, CategorySlug } from "@/types";

interface PaginatedResponse<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiProduct {
  id: string;
  sku: string;
  slug?: string | null;
  name: string;
  genericName?: string | null;
  brand?: string | null;
  description?: string | null;
  shortDescription?: string | null;
  categoryId?: string | null;
  categoryName?: string | null;
  categorySlug?: string | null;
  type?: string | null;
  status: string;
  costPricePesewas?: number;
  sellingPricePesewas: number;
  compareAtPricePesewas?: number | null;
  images?: string[];
  imageUrl?: string | null;
  quantity?: number;
  stockLevel?: number;
  reorderPoint?: number;
  unit?: string;
  packSize?: number;
  supplierName?: string | null;
  isFeatured?: boolean;
  isBestseller?: boolean;
  rating?: number;
  reviewCount?: number;
  ingredients?: string | null;
  usageInstructions?: string | null;
  benefits?: string[];
  createdAt?: string;
  updatedAt?: string;
}

function mapApiProduct(p: ApiProduct): Product {
  const images: string[] =
    p.images && p.images.length > 0
      ? p.images
      : p.imageUrl
        ? [p.imageUrl]
        : [];

  return {
    id: p.id,
    slug: p.slug ?? "",
    name: p.name,
    brand: p.brand ?? "",
    categoryId: p.categoryId ?? null,
    categorySlug: (p.categorySlug ?? p.categoryName ?? "supplements") as CategorySlug,
    price: p.sellingPricePesewas / 100,
    compareAtPrice:
      p.compareAtPricePesewas != null ? p.compareAtPricePesewas / 100 : null,
    sku: p.sku,
    stock: p.quantity ?? p.stockLevel ?? 0,
    rating: Number(p.rating ?? 0),
    reviewCount: p.reviewCount ?? 0,
    images,
    shortDescription: p.shortDescription ?? "",
    description: p.description ?? "",
    ingredients: p.ingredients ?? "",
    usage: p.usageInstructions ?? "",
    benefits: p.benefits ?? [],
    isFeatured: p.isFeatured ?? false,
    isBestseller: p.isBestseller ?? false,
    status: p.status,
  };
}

interface ApiCustomer {
  id: string;
  firstName: string;
  lastName?: string | null;
  phone?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  address?: string | null;
  loyaltyPoints?: number;
  loyaltyTier?: string;
  totalSpendPesewas?: number;
  visitCount?: number;
  lastVisitAt?: string | null;
  segments?: string[];
  healthNotes?: string | null;
  allergies?: string[];
  preferredBrands?: string[];
  isActive?: boolean;
  createdAt: string;
}

export interface AdminCustomer {
  id: string;
  full_name: string | null;
  phone: string | null;
  email: string | null;
  role: string | null;
  created_at: string | null;
  lastVisitAt: string | null;
  loyaltyPoints: number;
  loyaltyTier: string;
  totalSpend: number;
  visitCount: number;
  segments: string[];
}

function mapApiCustomer(c: ApiCustomer): AdminCustomer {
  const full = `${c.firstName} ${c.lastName ?? ""}`.trim();
  return {
    id: c.id,
    full_name: full || null,
    phone: c.phone ?? null,
    email: c.email ?? null,
    role: "customer",
    created_at: c.createdAt,
    lastVisitAt: c.lastVisitAt ?? null,
    loyaltyPoints: c.loyaltyPoints ?? 0,
    loyaltyTier: c.loyaltyTier ?? "standard",
    totalSpend: (c.totalSpendPesewas ?? 0) / 100,
    visitCount: c.visitCount ?? 0,
    segments: c.segments ?? [],
  };
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone?: string | null;
  subject?: string | null;
  message: string;
  status: 'unread' | 'read' | 'in_progress' | 'replied' | 'archived';
  read: boolean;
  adminNotes?: string | null;
  adminReply?: string | null;
  repliedAt?: string | null;
  customerId?: string | null;
  createdAt: string;
  updatedAt?: string;
}

export interface MessagesResponse {
  data: ContactMessage[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    unreadCount: number;
  };
}

export interface AdminDailyPoint {
  key: string; // 2026-11-30 — local calendar day
  label: string; // Mon
  day: string; // 30 Nov
  orders: number;
  paid: number;
  revenue: number; // GHS, paid orders only
}

export interface AdminStats {
  orders: number;
  pending: number;
  unpaid: number;
  revenue: number;
  revenueToday: number;
  revenue7d: number;
  orders7d: number;
  paidOrders: number;
  products: number;
  customers: number;
  messages: number;
  unread: number;
  daily: AdminDailyPoint[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayKey(d: Date): string {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

/** The last seven calendar days, oldest first, bucketed from the orders we
 *  already hold — the charts never invent a number the shop cannot back up. */
function lastSevenDays(orders: ApiOrder[]): AdminDailyPoint[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const buckets = new Map<string, AdminDailyPoint>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    buckets.set(dayKey(d), {
      key: dayKey(d),
      label: WEEKDAYS[d.getDay()],
      day: d.toLocaleDateString("en-GB", { day: "numeric", month: "short" }),
      orders: 0,
      paid: 0,
      revenue: 0,
    });
  }

  for (const order of orders) {
    const created = new Date(order.createdAt);
    if (Number.isNaN(created.getTime())) continue;
    const bucket = buckets.get(dayKey(created));
    if (!bucket) continue;
    bucket.orders += 1;
    if (order.paymentStatus === "paid") {
      bucket.paid += 1;
      bucket.revenue += order.totalPesewas / 100;
    }
  }

  return [...buckets.values()];
}

export function useAdminStats() {
  return useQuery<AdminStats>({
    queryKey: ["admin", "stats"],
    // Deliberately no per-call .catch: a failed request must reach the page so it
    // can say "couldn't load" instead of reporting GH₵0.00 for a shop that just sold.
    queryFn: async () => {
      const [orders, customersRes, productsRes, inboxRes] = await Promise.all([
        api.get<ApiOrder[]>("storefront/orders"),
        api.get<PaginatedResponse<{ id: string }>>("customers?limit=1&page=1"),
        api.get<PaginatedResponse<{ id: string }>>("inventory/products?limit=1&page=1"),
        // Individual roles below supervisor cannot read the support inbox; the
        // orders call above still throws, so a real failure is never hidden.
        api.get<MessagesResponse>("storefront/admin/inbox?limit=1&page=1").catch(() => null),
      ]);

      const paid = orders.filter((o) => o.paymentStatus === "paid");
      const daily = lastSevenDays(orders);
      const todayKey = dayKey(new Date());

      return {
        orders: orders.length,
        pending: orders.filter((o) => o.status === "pending").length,
        unpaid: orders.filter((o) => o.paymentStatus !== "paid").length,
        revenue: paid.reduce((sum, o) => sum + o.totalPesewas / 100, 0),
        revenueToday: daily.find((d) => d.key === todayKey)?.revenue ?? 0,
        revenue7d: daily.reduce((sum, d) => sum + d.revenue, 0),
        orders7d: daily.reduce((sum, d) => sum + d.orders, 0),
        paidOrders: paid.length,
        products: productsRes.meta?.total ?? 0,
        customers: customersRes.meta?.total ?? 0,
        messages: inboxRes?.meta?.total ?? 0,
        unread: inboxRes?.meta?.unreadCount ?? 0,
        daily,
      };
    },
    staleTime: 15_000,
  });
}

export function useAdminOrders() {
  return useQuery<Order[]>({
    queryKey: ["admin", "orders"],
    queryFn: async () => {
      const orders = await api.get<ApiOrder[]>("storefront/orders");
      return orders.map(mapApiOrder);
    },
  });
}

export function useAdminOrder(id: string | undefined) {
  return useQuery<Order>({
    queryKey: ["admin", "orders", id],
    enabled: !!id,
    queryFn: async () => {
      const order = await api.get<ApiOrder>(`storefront/orders/${id}`);
      return mapApiOrder(order);
    },
  });
}

export interface AdminProductsParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: string;
  stock?: string;
  lowStock?: boolean;
}

export interface AdminProductsResult {
  products: Product[];
  total: number;
  totalPages: number;
  page: number;
  limit: number;
}

export function useAdminProducts(params?: AdminProductsParams) {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 50;
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (params?.search?.trim()) query.set("search", params.search.trim());
  if (params?.categoryId && params.categoryId !== "all") query.set("categoryId", params.categoryId);
  if (params?.status && params.status !== "all") query.set("status", params.status);
  if (params?.stock === "low_stock") query.set("lowStock", "true");
  else if (params?.stock && params.stock !== "all") query.set("stock", params.stock);

  return useQuery<AdminProductsResult>({
    queryKey: ["admin", "products", page, limit, params?.search, params?.categoryId, params?.status, params?.stock],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<ApiProduct>>(`inventory/products?${query}`);
      return {
        products: res.data.map(mapApiProduct),
        total: res.meta?.total ?? res.data.length,
        totalPages: res.meta?.totalPages ?? 1,
        page,
        limit,
      };
    },
  });
}

export function useAdminProduct(id: string | undefined) {
  return useQuery<ApiProduct>({
    queryKey: ["admin", "products", "detail", id],
    enabled: !!id,
    queryFn: () => api.get<ApiProduct>(`inventory/products/${id}`),
  });
}

export interface AdminCustomersResult {
  customers: AdminCustomer[];
  total: number;
  totalPages: number;
}

export function useAdminCustomers(params?: { page?: number; limit?: number; search?: string }) {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (params?.search?.trim()) query.set("search", params.search.trim());
  return useQuery<AdminCustomersResult>({
    queryKey: ["admin", "customers", page, limit, params?.search],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<ApiCustomer>>(`customers?${query}`);
      return {
        customers: res.data.map(mapApiCustomer),
        total: res.meta?.total ?? res.data.length,
        totalPages: res.meta?.totalPages ?? 1,
      };
    },
  });
}

export function useAdminCustomer(id: string | undefined) {
  return useQuery<ApiCustomer>({
    queryKey: ["admin", "customers", "detail", id],
    enabled: !!id,
    queryFn: () => api.get<ApiCustomer>(`customers/${id}`),
  });
}

export interface PosPurchase {
  id: string;
  receiptNumber: string;
  status: string;
  paymentStatus: string;
  totalPesewas: number;
  tenderType: string;
  loyaltyPointsEarned: number;
  createdAt: string;
  completedAt?: string | null;
}

export function useAdminCustomerPurchases(id: string | undefined) {
  return useQuery<PosPurchase[]>({
    queryKey: ["admin", "customers", "purchases", id],
    enabled: !!id,
    queryFn: () => api.get<PosPurchase[]>(`customers/${id}/purchases`),
  });
}

export interface LoyaltyEntry {
  id: string;
  pointsDelta: number;
  balanceAfter: number;
  reason: string;
  createdAt: string;
}

export function useAdminCustomerLoyalty(id: string | undefined) {
  return useQuery<LoyaltyEntry[]>({
    queryKey: ["admin", "customers", "loyalty", id],
    enabled: !!id,
    queryFn: () => api.get<LoyaltyEntry[]>(`customers/${id}/loyalty`),
  });
}

export interface AdminStaffMember {
  id: string;
  storeId: string;
  firstName: string;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  role: string;
  isActive: boolean;
  requiresPinChange: boolean;
  requiresPasswordChange: boolean;
  avatarUrl?: string | null;
  createdAt: string;
}

export interface AdminStaffResult {
  staff: AdminStaffMember[];
  total: number;
  totalPages: number;
}

export function useAdminStaff(params?: { page?: number; limit?: number; search?: string }) {
  const page = params?.page ?? 1;
  const limit = params?.limit ?? 20;
  const query = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (params?.search?.trim()) query.set("search", params.search.trim());
  return useQuery<AdminStaffResult>({
    queryKey: ["admin", "staff", page, limit, params?.search],
    queryFn: async () => {
      const res = await api.get<PaginatedResponse<AdminStaffMember>>(`staff?${query}`);
      return { staff: res.data, total: res.meta?.total ?? res.data.length, totalPages: res.meta?.totalPages ?? 1 };
    },
  });
}

export function useAdminMessages(params?: { status?: string; search?: string; page?: number; limit?: number }) {
  const queryParams = new URLSearchParams();
  if (params?.status && params.status !== "all") queryParams.set("status", params.status);
  if (params?.search?.trim()) queryParams.set("search", params.search.trim());
  if (params?.page) queryParams.set("page", params.page.toString());
  if (params?.limit) queryParams.set("limit", params.limit.toString());

  const qs = queryParams.toString();
  const endpoint = `storefront/admin/inbox${qs ? `?${qs}` : ""}`;

  return useQuery<MessagesResponse>({
    queryKey: ["admin", "messages", params?.status, params?.search, params?.page],
    queryFn: async () => {
      return api.get<MessagesResponse>(endpoint);
    },
  });
}

export function useInvalidateAdmin() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ["admin"] });
  };
}
