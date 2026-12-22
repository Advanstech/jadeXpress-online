"use client";

import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer } from "recharts";
import { ArrowRight, Banknote, Clock3, Package, RefreshCw, ShoppingBag, Users, Wallet } from "lucide-react";
import { Link } from "@/components/Link";
import { AdminBadge, AdminError, AdminPageHeader, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminStats, useAdminOrders } from "@/hooks/useAdmin";
import { useAdmin } from "@/context/AuthContext";
import { canViewAllTransactions } from "@/config/site";
import { formatDateTime, formatGHS } from "@/lib/format";

export default function AdminOverviewPage() {
  const { data: stats, isLoading, isError, error, isFetching, refetch } = useAdminStats();
  const { data: orders, isLoading: ordersLoading, isError: ordersFailed, refetch: refetchOrders } = useAdminOrders();
  const { role } = useAdmin();
  const canViewAll = canViewAllTransactions(role);
  const recentOrders = orders?.slice(0, 6) ?? [];
  const daily = stats?.daily ?? [];
  const hasRevenue = daily.some((day) => day.revenue > 0);
  const money = (value: number | undefined) => stats ? formatGHS(value ?? 0) : "—";
  const count = (value: number | undefined) => stats ? value ?? 0 : "—";

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader eyebrow="Command centre · Live storefront" title="Good day, JadeXpress" description="A truthful view of online revenue, orders, customers and the work that needs your team next." actions={<><Button asChild size="sm" variant="outline"><Link to="/admin/orders">All transactions<ArrowRight className="ml-2 size-4" /></Link></Button><Button size="sm" variant="ghost" onClick={() => void refetch()} disabled={isFetching}><RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} /><span className="sr-only">Refresh</span></Button></>} />

      {isError && <AdminError message={`Live figures could not be loaded${error instanceof Error && error.message ? ` — ${error.message}` : "."} Unknown values are shown as “—”, never as zero.`} onRetry={() => void refetch()} />}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Online revenue" value={isLoading ? "…" : money(stats?.revenue)} icon={Wallet} hint={stats ? `${formatGHS(stats.revenueToday)} collected today` : "Paid storefront orders"} />
        <AdminStat label="Total transactions" value={isLoading ? "…" : count(stats?.orders)} icon={ShoppingBag} tone="brass" hint={stats ? (canViewAll ? `${stats.orders7d} in the last 7 days` : `${stats.orders7d} yours in the last 7 days`) : "Storefront transactions"} />
        <AdminStat label="Customers" value={isLoading ? "…" : count(stats?.customers)} icon={Users} tone="cocoa" hint="Registered online accounts" />
        <AdminStat label="Unpaid orders" value={isLoading ? "…" : count(stats?.unpaid)} icon={Clock3} tone="clay" hint={stats ? `${stats.paidOrders} of ${stats.orders} paid` : "Awaiting payment"} />
      </div>

      <div className="grid gap-5 xl:grid-cols-7">
        <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-soft xl:col-span-4">
          <CardHeader className="border-b border-border/50 pb-4"><div className="flex items-center justify-between"><div><CardTitle className="font-display text-lg">Transactions — last 7 days</CardTitle><p className="mt-1 text-xs text-muted-foreground">Placed storefront transactions with paid ones underneath</p></div><span className="grid size-9 place-items-center rounded-xl bg-primary/10 text-primary"><Package className="size-4" /></span></div></CardHeader>
          <CardContent className="pl-0 pt-5"><div className="h-[280px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={daily} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="ordersFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.35} /><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient><linearGradient id="paidFill" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--accent))" stopOpacity={0.3} /><stop offset="95%" stopColor="hsl(var(--accent))" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.07} /><XAxis dataKey="label" stroke="currentColor" strokeOpacity={0.45} fontSize={12} tickLine={false} axisLine={false} /><YAxis allowDecimals={false} stroke="currentColor" strokeOpacity={0.45} fontSize={12} tickLine={false} axisLine={false} /><RechartsTooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "12px" }} formatter={(value: number, name: string) => [value, name === "paid" ? "Paid orders" : "Orders placed"]} labelFormatter={(label, payload) => (payload?.[0] as { payload?: { day?: string } } | undefined)?.payload?.day ?? String(label)} /><Area type="monotone" dataKey="paid" stroke="hsl(var(--accent))" fill="url(#paidFill)" strokeWidth={2} /><Area type="monotone" dataKey="orders" stroke="hsl(var(--primary))" fill="url(#ordersFill)" strokeWidth={2.5} /></AreaChart></ResponsiveContainer></div></CardContent>
        </Card>

        <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-soft xl:col-span-3">
          <CardHeader className="border-b border-border/50 pb-4"><div className="flex items-center justify-between"><div><CardTitle className="font-display text-lg">Weekly revenue</CardTitle><p className="mt-1 text-xs text-muted-foreground">Paid orders only, zero-filled by day</p></div><span className="grid size-9 place-items-center rounded-xl bg-accent/15 text-accent"><Banknote className="size-4" /></span></div></CardHeader>
          <CardContent className="pl-0 pt-5"><div className="h-[250px] w-full"><ResponsiveContainer width="100%" height="100%"><BarChart data={daily} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.07} /><XAxis dataKey="label" stroke="currentColor" strokeOpacity={0.45} fontSize={12} tickLine={false} axisLine={false} /><YAxis stroke="currentColor" strokeOpacity={0.45} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `₵${value}`} /><RechartsTooltip cursor={{ fill: "currentColor", opacity: 0.05 }} contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "12px" }} formatter={(value: number) => [formatGHS(value), "Paid revenue"]} /><Bar dataKey="revenue" radius={[6, 6, 0, 0]} className="fill-primary" /></BarChart></ResponsiveContainer></div><p className="px-6 text-xs text-muted-foreground">{hasRevenue ? `${formatGHS(stats?.revenue7d ?? 0)} collected from paid orders this week.` : "No paid orders in the last 7 days yet."}</p></CardContent>
        </Card>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft">
        <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-4"><div><h2 className="font-display text-lg font-semibold">Recent transactions</h2><p className="text-xs text-muted-foreground">{canViewAll ? "Open any transaction for its complete workspace" : "Showing only the transactions you placed — open one for its workspace"}</p></div><Button asChild size="sm" variant="ghost"><Link to="/admin/orders">View all transactions<ArrowRight className="ml-2 size-4" /></Link></Button></div>
        {ordersLoading ? <p className="p-8 text-center text-sm text-muted-foreground">Loading transactions…</p> : ordersFailed ? <div className="p-5"><AdminError message="Recent transactions could not be loaded." onRetry={() => void refetchOrders()} /></div> : recentOrders.length === 0 ? <p className="p-10 text-center text-sm text-muted-foreground">No transactions yet.</p> : <ul className="divide-y divide-border/60">{recentOrders.map((order) => <li key={order.id}><Link to={`/admin/orders/${order.id}`} className="group grid grid-cols-[minmax(0,1fr)_auto] gap-3 px-5 py-4 transition-colors hover:bg-secondary/20 sm:grid-cols-[minmax(150px,1fr)_minmax(160px,1.2fr)_auto_auto_auto] sm:items-center"><div className="min-w-0"><p className="truncate font-medium text-foreground group-hover:text-primary">{order.orderNumber}</p><p className="mt-0.5 text-xs text-muted-foreground sm:hidden">{order.shippingAddress.recipientName}</p><p className="mt-0.5 hidden text-xs text-muted-foreground sm:block">{formatDateTime(order.createdAt)}</p></div><p className="hidden truncate text-sm text-muted-foreground sm:block">{order.shippingAddress.recipientName}<span className="block truncate text-xs">{order.email}</span></p><div className="hidden sm:block"><AdminBadge tone={order.paymentStatus === "paid" ? "success" : "warning"}>{order.paymentStatus}</AdminBadge></div><div className="hidden sm:block"><AdminBadge tone={order.status === "delivered" ? "success" : order.status === "cancelled" ? "danger" : "info"}>{order.status}</AdminBadge></div><div className="flex items-center gap-2 justify-self-end"><p className="font-display font-semibold">{formatGHS(order.total)}</p><ArrowRight className="size-4 text-muted-foreground group-hover:text-primary" /></div></Link></li>)}</ul>}
      </section>
    </div>
  );
}
