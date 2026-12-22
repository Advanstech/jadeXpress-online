"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Crown, Mail, Search, ShoppingBag, UserRound, UsersRound, WalletCards } from "lucide-react";
import { Link } from "@/components/Link";
import { AdminBadge, AdminEmpty, AdminError, AdminPageHeader, AdminPagination, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminCustomers, useAdminOrders } from "@/hooks/useAdmin";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { formatDate, formatGHS } from "@/lib/format";

const PAGE_SIZE = 15;

export default function AdminCustomers() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const { data, isLoading, isFetching, isError, refetch } = useAdminCustomers({ page, limit: PAGE_SIZE, search: debouncedSearch });
  const { data: orders } = useAdminOrders();

  const activity = useMemo(() => {
    const map = new Map<string, { orders: number; spend: number; lastOrder?: string }>();
    for (const order of orders ?? []) {
      const keys = [order.customerId ? `id:${order.customerId}` : null, `email:${order.email.toLowerCase()}`].filter(Boolean) as string[];
      for (const key of keys) {
        const current = map.get(key) ?? { orders: 0, spend: 0 };
        current.orders += 1;
        if (order.paymentStatus === "paid") current.spend += order.total;
        if (!current.lastOrder || order.createdAt > current.lastOrder) current.lastOrder = order.createdAt;
        map.set(key, current);
      }
    }
    return map;
  }, [orders]);

  const customers = data?.customers ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const safePage = Math.min(page, totalPages);
  const onlineCustomers = new Set((orders ?? []).flatMap((o) => o.customerId ? [o.customerId] : [])).size;
  const repeatCustomers = new Set((orders ?? []).filter((o) => o.customerId && (activity.get(`id:${o.customerId}`)?.orders ?? 0) > 1).map((o) => o.customerId)).size;

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader eyebrow="CRM · Customer directory" title="Customers" description="A complete customer directory with contact details, loyalty, online order activity and a 360° history for every account." actions={<Button variant="outline" size="sm" onClick={() => void refetch()}>Refresh customers</Button>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Customer accounts" value={isLoading ? "…" : total.toLocaleString()} icon={UsersRound} hint="Active registered profiles" />
        <AdminStat label="Online shoppers" value={onlineCustomers} icon={ShoppingBag} tone="brass" hint="Accounts with online orders" />
        <AdminStat label="Repeat online buyers" value={repeatCustomers} icon={Crown} tone="cocoa" hint="More than one online order" />
        <AdminStat label="Current page" value={customers.length} icon={UserRound} hint={`Page ${safePage} of ${totalPages}`} />
      </div>

      <div className="relative max-w-xl"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, email or phone…" className="h-11 rounded-xl bg-card pl-9 shadow-soft" /></div>

      {isError && <AdminError message="Customers could not be loaded." onRetry={() => void refetch()} />}
      {isLoading ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div> : customers.length === 0 ? (
        <AdminEmpty icon={UsersRound} title={search ? "No customers match" : "No customers yet"} description={search ? "Try a different name, email or phone number." : "Customer accounts and POS profiles will appear here."} />
      ) : (
        <>
          <div className="space-y-3 lg:hidden">{customers.map((customer) => {
            const stats = activity.get(`id:${customer.id}`) ?? (customer.email ? activity.get(`email:${customer.email.toLowerCase()}`) : undefined);
            return <article key={customer.id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft"><div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 font-display font-semibold text-primary">{(customer.full_name ?? "C").slice(0, 1).toUpperCase()}</span><div className="min-w-0 flex-1"><Link to={`/admin/customers/${customer.id}`} className="font-medium text-foreground hover:text-primary">{customer.full_name || "Unnamed customer"}</Link><p className="truncate text-xs text-muted-foreground">{customer.email || customer.phone || "No contact details"}</p></div><AdminBadge tone="jade">{customer.loyaltyTier}</AdminBadge></div><div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-secondary/30 p-3 text-center"><div><p className="font-display font-semibold">{stats?.orders ?? 0}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Online orders</p></div><div><p className="font-display font-semibold">{formatGHS(stats?.spend ?? 0)}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Online spend</p></div><div><p className="font-display font-semibold">{customer.loyaltyPoints}</p><p className="text-[10px] uppercase tracking-wider text-muted-foreground">Points</p></div></div><Button asChild variant="outline" size="sm" className="mt-3 w-full"><Link to={`/admin/customers/${customer.id}`}>Open customer 360<ArrowRight className="ml-2 size-4" /></Link></Button></article>;
          })}</div>

          <div className="hidden overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft lg:block"><table className="w-full text-sm"><thead><tr className="border-b border-border/60 bg-secondary/30 text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground"><th className="px-5 py-3.5 font-semibold">Customer</th><th className="px-4 py-3.5 font-semibold">Contact</th><th className="px-4 py-3.5 font-semibold">Online orders</th><th className="px-4 py-3.5 font-semibold">Paid online spend</th><th className="px-4 py-3.5 font-semibold">Loyalty</th><th className="px-4 py-3.5 font-semibold">Last activity</th><th className="px-5 py-3.5 text-right font-semibold">Profile</th></tr></thead><tbody className="divide-y divide-border/60">{customers.map((customer) => {
            const stats = activity.get(`id:${customer.id}`) ?? (customer.email ? activity.get(`email:${customer.email.toLowerCase()}`) : undefined);
            return <tr key={customer.id} className="group hover:bg-secondary/20"><td className="px-5 py-4"><div className="flex items-center gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 font-display text-sm font-semibold text-primary">{(customer.full_name ?? "C").slice(0, 1).toUpperCase()}</span><div><Link to={`/admin/customers/${customer.id}`} className="font-medium text-foreground group-hover:text-primary">{customer.full_name || "Unnamed customer"}</Link><p className="text-xs text-muted-foreground">Joined {customer.created_at ? formatDate(customer.created_at) : "—"}</p></div></div></td><td className="max-w-[230px] px-4 py-4"><p className="truncate text-foreground">{customer.email || "—"}</p><p className="text-xs text-muted-foreground">{customer.phone || "No phone"}</p></td><td className="px-4 py-4 font-medium">{stats?.orders ?? 0}</td><td className="whitespace-nowrap px-4 py-4 font-display font-semibold">{formatGHS(stats?.spend ?? 0)}</td><td className="px-4 py-4"><AdminBadge tone="jade">{customer.loyaltyTier}</AdminBadge><p className="mt-1 text-xs text-muted-foreground">{customer.loyaltyPoints} points</p></td><td className="whitespace-nowrap px-4 py-4 text-xs text-muted-foreground">{stats?.lastOrder ? formatDate(stats.lastOrder) : customer.lastVisitAt ? formatDate(customer.lastVisitAt) : "No activity"}</td><td className="px-5 py-4 text-right"><Button asChild size="sm" variant="outline"><Link to={`/admin/customers/${customer.id}`}>View<ArrowRight className="ml-1.5 size-3.5" /></Link></Button></td></tr>;
          })}</tbody></table></div>
          <AdminPagination page={safePage} totalPages={totalPages} total={total} limit={PAGE_SIZE} onPageChange={setPage} disabled={isFetching} noun="customers" />
        </>
      )}
    </div>
  );
}
