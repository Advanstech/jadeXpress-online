"use client";

import { useMemo } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Crown, HeartPulse, Mail, MapPin, MessageCircle, Phone, ReceiptText, ShoppingBag, UserRound, WalletCards } from "lucide-react";
import { Link } from "@/components/Link";
import { AdminBadge, AdminEmpty, AdminError, AdminPageHeader, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useAdminCustomer, useAdminCustomerLoyalty, useAdminCustomerPurchases, useAdminOrders } from "@/hooks/useAdmin";
import { formatDate, formatDateTime, formatGHS } from "@/lib/format";

export default function AdminCustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: customer, isLoading, isError, refetch } = useAdminCustomer(id);
  const { data: orders } = useAdminOrders();
  const { data: purchases, isLoading: purchasesLoading } = useAdminCustomerPurchases(id);
  const { data: loyalty, isLoading: loyaltyLoading } = useAdminCustomerLoyalty(id);

  const onlineOrders = useMemo(() => (orders ?? []).filter((order) => order.customerId === id || (customer?.email && order.email.toLowerCase() === customer.email.toLowerCase())), [orders, id, customer?.email]);
  const paidOnline = onlineOrders.filter((order) => order.paymentStatus === "paid");
  const onlineSpend = paidOnline.reduce((sum, order) => sum + order.total, 0);
  const posSpend = (purchases ?? []).reduce((sum, sale) => sum + sale.totalPesewas / 100, 0);

  const activity = useMemo(() => [
    ...onlineOrders.map((order) => ({ id: `online-${order.id}`, date: order.createdAt, title: `Online order ${order.orderNumber}`, detail: `${order.items.reduce((sum, item) => sum + item.quantity, 0)} units · ${formatGHS(order.total)} · ${order.paymentStatus}`, href: `/admin/orders/${order.id}` })),
    ...(purchases ?? []).map((sale) => ({ id: `pos-${sale.id}`, date: sale.completedAt ?? sale.createdAt, title: `POS receipt ${sale.receiptNumber}`, detail: `${formatGHS(sale.totalPesewas / 100)} · ${sale.tenderType.replaceAll("_", " ")} · ${sale.status.replaceAll("_", " ")}`, href: null })),
    ...(loyalty ?? []).map((entry) => ({ id: `loyalty-${entry.id}`, date: entry.createdAt, title: `${entry.pointsDelta > 0 ? "+" : ""}${entry.pointsDelta} loyalty points`, detail: `${entry.reason} · Balance ${entry.balanceAfter}`, href: null })),
  ].sort((a, b) => b.date.localeCompare(a.date)), [onlineOrders, purchases, loyalty]);

  if (isLoading) return <div className="space-y-5"><Skeleton className="h-28 rounded-2xl" /><div className="grid gap-4 md:grid-cols-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-32 rounded-2xl" />)}</div><Skeleton className="h-96 rounded-2xl" /></div>;
  if (isError || !customer) return <div className="space-y-5"><AdminPageHeader title="Customer 360" /><AdminError message="This customer profile could not be loaded." onRetry={() => void refetch()} /><Link to="/admin/customers" className="inline-flex items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="size-4" />Back to customers</Link></div>;

  const name = `${customer.firstName} ${customer.lastName ?? ""}`.trim();
  const phone = customer.phone?.replace(/\D/g, "");

  return (
    <div className="space-y-6 pb-10">
      <Link to="/admin/customers" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />All customers</Link>
      <AdminPageHeader eyebrow="CRM · Customer 360" title={name || "Customer profile"} description={`Customer since ${formatDate(customer.createdAt)} · ${onlineOrders.length + (purchases?.length ?? 0)} recorded purchases across online and POS`} actions={<><AdminBadge tone="jade"><Crown className="size-3" />{customer.loyaltyTier || "standard"}</AdminBadge>{customer.email && <Button asChild size="sm" variant="outline"><a href={`mailto:${customer.email}`}><Mail className="mr-2 size-4" />Email</a></Button>}{phone && <Button asChild size="sm" className="bg-emerald-700 hover:bg-emerald-800"><a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-2 size-4" />WhatsApp</a></Button>}</>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Lifetime recorded spend" value={formatGHS(onlineSpend + posSpend)} icon={WalletCards} hint={`${formatGHS(onlineSpend)} online · ${formatGHS(posSpend)} POS`} />
        <AdminStat label="Online orders" value={onlineOrders.length} icon={ShoppingBag} tone="brass" hint={`${paidOnline.length} paid · ${onlineOrders.length - paidOnline.length} unpaid`} />
        <AdminStat label="POS receipts" value={purchases?.length ?? "…"} icon={ReceiptText} tone="cocoa" hint={`${customer.visitCount ?? 0} recorded visits`} />
        <AdminStat label="Loyalty balance" value={`${customer.loyaltyPoints ?? 0} pts`} icon={Crown} hint={`${customer.segments?.length ?? 0} CRM segments`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-4"><div><h2 className="font-display text-lg font-semibold">Online orders</h2><p className="text-xs text-muted-foreground">Every storefront sale linked by account or checkout email</p></div><ShoppingBag className="size-5 text-primary" /></div>
            {onlineOrders.length === 0 ? <p className="p-6 text-sm text-muted-foreground">No online orders are linked to this customer yet.</p> : <ul className="divide-y divide-border/60">{onlineOrders.map((order) => <li key={order.id}><Link to={`/admin/orders/${order.id}`} className="group flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-secondary/20 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="font-medium text-foreground group-hover:text-primary">{order.orderNumber}</p><p className="mt-0.5 text-xs text-muted-foreground">{formatDateTime(order.createdAt)} · {order.items.reduce((sum, item) => sum + item.quantity, 0)} units</p></div><div className="flex flex-wrap gap-2"><AdminBadge tone={order.paymentStatus === "paid" ? "success" : "warning"}>{order.paymentStatus}</AdminBadge><AdminBadge tone={order.status === "delivered" ? "success" : order.status === "cancelled" ? "danger" : "info"}>{order.status}</AdminBadge></div><p className="font-display font-semibold sm:text-right">{formatGHS(order.total)}</p><ArrowRight className="hidden size-4 text-muted-foreground group-hover:text-primary sm:block" /></Link></li>)}</ul>}
          </section>

          <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-4"><div><h2 className="font-display text-lg font-semibold">In-store purchase history</h2><p className="text-xs text-muted-foreground">Completed POS receipts linked to this customer</p></div><ReceiptText className="size-5 text-primary" /></div>
            {purchasesLoading ? <div className="space-y-2 p-5"><Skeleton className="h-12" /><Skeleton className="h-12" /></div> : (purchases ?? []).length === 0 ? <p className="p-6 text-sm text-muted-foreground">No completed POS purchases are linked to this profile.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[560px] text-sm"><thead><tr className="border-b border-border/60 bg-secondary/30 text-left text-xs text-muted-foreground"><th className="px-5 py-3 font-medium">Receipt</th><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Tender</th><th className="px-4 py-3 font-medium">Points</th><th className="px-5 py-3 text-right font-medium">Total</th></tr></thead><tbody className="divide-y divide-border/60">{purchases!.map((sale) => <tr key={sale.id}><td className="px-5 py-3 font-medium">{sale.receiptNumber}</td><td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{formatDate(sale.completedAt ?? sale.createdAt)}</td><td className="px-4 py-3 capitalize text-muted-foreground">{sale.tenderType.replaceAll("_", " ")}</td><td className="px-4 py-3 text-muted-foreground">+{sale.loyaltyPointsEarned}</td><td className="px-5 py-3 text-right font-display font-semibold">{formatGHS(sale.totalPesewas / 100)}</td></tr>)}</tbody></table></div>}
          </section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"><h2 className="font-display text-lg font-semibold">Activity timeline</h2><p className="text-xs text-muted-foreground">Orders, POS purchases and loyalty events in chronological order</p>{activity.length === 0 ? <AdminEmpty icon={CalendarDays} title="No activity yet" description="Customer purchases and loyalty events will appear here." /> : <ol className="mt-5 space-y-0">{activity.map((event, index) => <li key={event.id} className="relative flex gap-3 pb-5 last:pb-0">{index < activity.length - 1 && <span className="absolute left-[7px] top-4 h-full w-px bg-border" />}<span className="relative mt-1.5 size-[15px] shrink-0 rounded-full border-4 border-card bg-accent" /><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm font-medium text-foreground">{event.title}</p><time className="text-xs text-muted-foreground">{formatDateTime(event.date)}</time></div><p className="mt-1 text-sm capitalize text-muted-foreground">{event.detail}</p>{event.href && <Link to={event.href} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline">Open record<ArrowRight className="size-3" /></Link>}</div></li>)}</ol>}</section>
        </div>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"><div className="flex items-center gap-3"><span className="grid size-12 place-items-center rounded-full bg-primary/10 font-display text-lg font-semibold text-primary">{name.slice(0, 1).toUpperCase()}</span><div><h2 className="font-display text-lg font-semibold">Contact & profile</h2><p className="text-xs text-muted-foreground">Customer account details</p></div></div><div className="mt-5 space-y-3 text-sm">{customer.email && <a href={`mailto:${customer.email}`} className="flex items-start gap-2 break-all text-muted-foreground hover:text-primary"><Mail className="mt-0.5 size-4 shrink-0" />{customer.email}</a>}{customer.phone && <a href={`tel:${customer.phone}`} className="flex items-center gap-2 text-muted-foreground hover:text-primary"><Phone className="size-4" />{customer.phone}</a>}{customer.address && <p className="flex items-start gap-2 text-muted-foreground"><MapPin className="mt-0.5 size-4 shrink-0" />{customer.address}</p>}<p className="flex items-center gap-2 text-muted-foreground"><UserRound className="size-4" />{customer.isActive === false ? "Inactive account" : "Active account"}</p></div>{(customer.segments ?? []).length > 0 && <div className="mt-4 flex flex-wrap gap-2">{customer.segments!.map((segment) => <AdminBadge key={segment} tone="neutral">{segment.replaceAll("_", " ")}</AdminBadge>)}</div>}</section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"><div className="flex items-center gap-2"><HeartPulse className="size-5 text-primary" /><h2 className="font-display text-lg font-semibold">Wellness notes</h2></div><p className="mt-1 text-xs text-muted-foreground">Staff-only context for responsible recommendations</p><dl className="mt-4 space-y-4 text-sm"><div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Health notes</dt><dd className="mt-1 leading-relaxed text-foreground">{customer.healthNotes || "None recorded"}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Allergies</dt><dd className="mt-1 text-foreground">{customer.allergies?.length ? customer.allergies.join(", ") : "None recorded"}</dd></div><div><dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Preferred brands</dt><dd className="mt-1 text-foreground">{customer.preferredBrands?.length ? customer.preferredBrands.join(", ") : "None recorded"}</dd></div></dl></section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"><h2 className="font-display text-lg font-semibold">Recent loyalty entries</h2>{loyaltyLoading ? <Skeleton className="mt-4 h-24" /> : (loyalty ?? []).length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No loyalty transactions yet.</p> : <ul className="mt-4 space-y-3">{loyalty!.slice(0, 6).map((entry) => <li key={entry.id} className="flex items-start justify-between gap-3 text-sm"><div><p className="font-medium capitalize">{entry.reason}</p><p className="text-xs text-muted-foreground">{formatDate(entry.createdAt)}</p></div><span className={`font-display font-semibold ${entry.pointsDelta >= 0 ? "text-emerald-600" : "text-red-600"}`}>{entry.pointsDelta > 0 ? "+" : ""}{entry.pointsDelta}</span></li>)}</ul>}</section>
        </aside>
      </div>
    </div>
  );
}
