"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Banknote, Clock3, PackageCheck, Search, ShoppingBag, Truck } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/components/Link";
import { DeliveryDialog } from "@/components/admin/DeliveryDialog";
import { AdminBadge, AdminEmpty, AdminError, AdminPageHeader, AdminPagination, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminOrders, useInvalidateAdmin } from "@/hooks/useAdmin";
import { useAdmin } from "@/context/AuthContext";
import { canViewAllTransactions } from "@/config/site";
import { api } from "@/lib/api";
import { formatDateTime, formatGHS } from "@/lib/format";
import type { Order, OrderStatus } from "@/types";

const statuses: OrderStatus[] = ["pending", "processing", "shipped", "delivered", "cancelled"];
const PAGE_SIZE = 12;

function badgeTone(status: string) {
  if (status === "delivered" || status === "paid") return "success";
  if (status === "cancelled" || status === "failed") return "danger";
  if (status === "shipped") return "info";
  if (status === "processing") return "jade";
  return "warning";
}

export default function AdminOrders() {
  const { data: orders, isLoading, isError, refetch } = useAdminOrders();
  const { role } = useAdmin();
  const canViewAll = canViewAllTransactions(role);
  const invalidate = useInvalidateAdmin();
  const [updating, setUpdating] = useState<string | null>(null);
  const [deliveryOrder, setDeliveryOrder] = useState<Order | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [payment, setPayment] = useState("all");
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (orders ?? []).filter((order) => {
      if (status !== "all" && order.status !== status) return false;
      if (payment !== "all" && order.paymentStatus !== payment) return false;
      if (term && ![order.orderNumber, order.email, order.shippingAddress.recipientName, order.shippingAddress.phone].some((value) => value?.toLowerCase().includes(term))) return false;
      return true;
    });
  }, [orders, search, status, payment]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visible = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const allOrders = orders ?? [];
  const paid = allOrders.filter((o) => o.paymentStatus === "paid");
  const awaiting = allOrders.filter((o) => o.status === "pending" || o.status === "processing");

  const updateStatus = async (orderId: string, next: OrderStatus) => {
    setUpdating(orderId);
    try {
      // Let the API derive the timeline line from the status + saved courier.
      await api.put(`storefront/orders/${orderId}/status`, { status: next });
      toast.success(`Order marked ${next}.`);
      invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't update the order.");
    } finally {
      setUpdating(null);
    }
  };

  const resetPage = () => setPage(1);

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader
        eyebrow="Sales · All transactions"
        title={canViewAll ? "Transactions" : "Your transactions"}
        description={canViewAll
          ? "Every online transaction, with search, status filters and a clickable workspace for items, payment and delivery."
          : "Only the storefront transactions you placed are shown here. Supervisors and managers can see the full transaction ledger."}
        actions={<Button variant="outline" size="sm" onClick={() => void refetch()}>Refresh transactions</Button>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Total transactions" value={isLoading ? "…" : allOrders.length} icon={ShoppingBag} hint={canViewAll ? "Every storefront transaction" : "Placed by you"} />
        <AdminStat label="Paid revenue" value={isLoading ? "…" : formatGHS(paid.reduce((sum, o) => sum + o.total, 0))} icon={Banknote} tone="brass" hint={`${paid.length} paid orders`} />
        <AdminStat label="Needs action" value={isLoading ? "…" : awaiting.length} icon={Clock3} tone="cocoa" hint="Pending or processing" />
        <AdminStat label="Delivered" value={isLoading ? "…" : allOrders.filter((o) => o.status === "delivered").length} icon={PackageCheck} tone="jade" hint="Completed fulfilments" />
      </div>

      <div className="grid gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-[minmax(260px,1fr)_190px_190px]">
        <div className="relative sm:col-span-2 lg:col-span-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => { setSearch(e.target.value); resetPage(); }} placeholder="Order, customer, email or phone…" className="pl-9" /></div>
        <Select value={status} onValueChange={(value) => { setStatus(value); resetPage(); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All fulfilment statuses</SelectItem>{statuses.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent></Select>
        <Select value={payment} onValueChange={(value) => { setPayment(value); resetPage(); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All payment statuses</SelectItem><SelectItem value="paid">Paid</SelectItem><SelectItem value="unpaid">Unpaid</SelectItem></SelectContent></Select>
      </div>

      {isError && <AdminError message="Orders could not be loaded. No figures have been substituted." onRetry={() => void refetch()} />}
      {isLoading ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div> : visible.length === 0 ? (
        <AdminEmpty icon={ShoppingBag} title={allOrders.length === 0 ? (canViewAll ? "No transactions yet" : "No transactions of yours yet") : "No transactions match these filters"} description={allOrders.length === 0 ? (canViewAll ? "New storefront transactions will appear here as soon as checkout completes." : "Storefront orders you place while signed in with your staff account will appear here.") : "Clear the search or choose a different status."} action={(search || status !== "all" || payment !== "all") && <Button variant="outline" onClick={() => { setSearch(""); setStatus("all"); setPayment("all"); resetPage(); }}>Clear filters</Button>} />
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {visible.map((order) => (
              <article key={order.id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><Link to={`/admin/orders/${order.id}`} className="font-display text-lg font-semibold text-foreground hover:text-primary">{order.orderNumber}</Link><p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p></div><p className="shrink-0 font-display text-lg font-semibold">{formatGHS(order.total)}</p></div>
                <div className="mt-3 flex flex-wrap gap-2"><AdminBadge tone={badgeTone(order.paymentStatus)}>{order.paymentStatus}</AdminBadge><AdminBadge tone={badgeTone(order.status)}>{order.status}</AdminBadge></div>
                <p className="mt-3 truncate text-sm text-foreground">{order.shippingAddress.recipientName}</p><p className="truncate text-xs text-muted-foreground">{order.email}</p>
                <div className="mt-4 flex items-center gap-2"><Button asChild size="sm" className="flex-1"><Link to={`/admin/orders/${order.id}`}>Open transaction<ArrowRight className="ml-2 size-4" /></Link></Button>{canViewAll && <Button size="sm" variant="outline" onClick={() => setDeliveryOrder(order)} aria-label={`Courier for ${order.orderNumber}`}><Truck className="size-4" /></Button>}</div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft lg:block">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-border/60 bg-secondary/30 text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground"><th className="px-5 py-3.5 font-semibold">Order</th><th className="px-4 py-3.5 font-semibold">Customer</th><th className="px-4 py-3.5 font-semibold">Items</th><th className="px-4 py-3.5 font-semibold">Total</th><th className="px-4 py-3.5 font-semibold">Payment</th><th className="px-4 py-3.5 font-semibold">Fulfilment</th><th className="px-5 py-3.5 text-right font-semibold">Workspace</th></tr></thead>
              <tbody className="divide-y divide-border/60">{visible.map((order) => (
                <tr key={order.id} className="group transition-colors hover:bg-secondary/20">
                  <td className="px-5 py-4"><Link to={`/admin/orders/${order.id}`} className="font-semibold text-foreground group-hover:text-primary">{order.orderNumber}</Link><p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(order.createdAt)}</p></td>
                  <td className="max-w-[240px] px-4 py-4"><p className="truncate font-medium text-foreground">{order.shippingAddress.recipientName}</p><p className="truncate text-xs text-muted-foreground">{order.email}</p></td>
                  <td className="px-4 py-4 text-muted-foreground">{order.items.reduce((sum, item) => sum + item.quantity, 0)} units</td>
                  <td className="whitespace-nowrap px-4 py-4 font-display font-semibold">{formatGHS(order.total)}</td>
                  <td className="px-4 py-4"><AdminBadge tone={badgeTone(order.paymentStatus)}>{order.paymentStatus}</AdminBadge></td>
                  <td className="px-4 py-4">{canViewAll ? <Select value={order.status} disabled={updating === order.id} onValueChange={(value) => void updateStatus(order.id, value as OrderStatus)}><SelectTrigger className="h-8 w-[135px] text-xs capitalize"><SelectValue /></SelectTrigger><SelectContent>{statuses.map((s) => <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>)}</SelectContent></Select> : <AdminBadge tone={badgeTone(order.status)}>{order.status}</AdminBadge>}</td>
                  <td className="px-5 py-4"><div className="flex justify-end gap-2">{canViewAll && <Button size="sm" variant="ghost" onClick={() => setDeliveryOrder(order)} aria-label={`Courier for ${order.orderNumber}`}><Truck className="size-4" /></Button>}<Button asChild size="sm" variant="outline"><Link to={`/admin/orders/${order.id}`}>Details<ArrowRight className="ml-1.5 size-3.5" /></Link></Button></div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <AdminPagination page={safePage} totalPages={totalPages} total={filtered.length} limit={PAGE_SIZE} onPageChange={setPage} noun="transactions" />
        </>
      )}

      {deliveryOrder && canViewAll && <DeliveryDialog key={deliveryOrder.id} order={deliveryOrder} onOpenChange={(open) => { if (!open) setDeliveryOrder(null); }} onSaved={() => invalidate()} />}
    </div>
  );
}
