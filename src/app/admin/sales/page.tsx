"use client";

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { ArrowRight, Banknote, Calendar, CreditCard, Download, TrendingUp } from "lucide-react";
import { Link } from "@/components/Link";
import { AdminBadge, AdminError, AdminPageHeader, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminOrders } from "@/hooks/useAdmin";
import { formatDateTime, formatGHS } from "@/lib/format";

const COLORS = ["hsl(var(--primary))", "hsl(var(--accent))", "hsl(var(--cocoa))", "hsl(var(--clay))"];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function AdminSalesPage() {
  const { data: orders, isLoading, isError, refetch } = useAdminOrders();
  const paidOrders = orders?.filter((order) => order.paymentStatus === "paid") ?? [];
  const totalRevenue = paidOrders.reduce((sum, order) => sum + order.total, 0);
  const avgOrderValue = paidOrders.length ? totalRevenue / paidOrders.length : 0;

  const buckets = new Map<string, { name: string; revenue: number; orders: number }>();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  for (let i = 6; i >= 0; i--) {
    const date = new Date(today);
    date.setDate(date.getDate() - i);
    buckets.set(dayKey(date), { name: WEEKDAYS[date.getDay()], revenue: 0, orders: 0 });
  }
  for (const order of paidOrders) {
    const bucket = buckets.get(dayKey(new Date(order.createdAt)));
    if (bucket) { bucket.revenue += order.total; bucket.orders += 1; }
  }
  const chartData = [...buckets.values()];
  const weekRevenue = chartData.reduce((sum, day) => sum + day.revenue, 0);

  const counts = paidOrders.reduce<Record<string, number>>((acc, order) => {
    const label = order.paymentMethod?.replaceAll("_", " ") || "Not recorded";
    acc[label] = (acc[label] ?? 0) + 1;
    return acc;
  }, {});
  const paymentMethods = Object.entries(counts).map(([name, count]) => ({ name: name.replace(/\b\w/g, (c) => c.toUpperCase()), count, value: Math.round((count / paidOrders.length) * 100) })).sort((a, b) => b.count - a.count);

  const exportCsv = () => {
    const rows = [["Order", "Date", "Customer", "Email", "Payment", "Method", "Status", "Total GHS"], ...(orders ?? []).map((order) => [order.orderNumber, order.createdAt, order.shippingAddress.recipientName, order.email, order.paymentStatus, order.paymentMethod ?? "", order.status, order.total.toFixed(2)])];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `jadexpress-online-sales-${dayKey(new Date())}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader eyebrow="Sales · Performance" title="Sales & Analytics" description="Real online revenue, order value and payment-rail performance — with every figure linked back to a sale you can inspect." actions={<><span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground"><Calendar className="size-3.5" />Last 7 days · live</span><Button size="sm" variant="outline" onClick={exportCsv} disabled={!orders?.length}><Download className="mr-2 size-4" />Export CSV</Button></>} />
      {isError && <AdminError message="Sales figures could not be loaded — these cards are not showing real numbers right now." onRetry={() => void refetch()} />}

      <div className="grid gap-3 sm:grid-cols-3">
        <AdminStat label="Net online revenue" value={isLoading ? "…" : formatGHS(totalRevenue)} icon={Banknote} hint={`${paidOrders.length} paid orders · ${formatGHS(weekRevenue)} this week`} />
        <AdminStat label="Average order value" value={isLoading ? "…" : formatGHS(avgOrderValue)} icon={TrendingUp} tone="brass" hint="Paid online orders only" />
        <AdminStat label="Paid orders" value={isLoading ? "…" : paidOrders.length} icon={CreditCard} tone="cocoa" hint={`${(orders?.length ?? 0) - paidOrders.length} awaiting payment`} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        <Card className="overflow-hidden rounded-2xl border-border/70 bg-card shadow-soft xl:col-span-2"><CardHeader className="border-b border-border/50"><CardTitle className="font-display text-lg">Revenue trend</CardTitle><p className="text-xs text-muted-foreground">Paid revenue for the last seven calendar days</p></CardHeader><CardContent className="pl-0 pt-5"><div className="h-[300px] w-full"><ResponsiveContainer width="100%" height="100%"><AreaChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}><defs><linearGradient id="salesRevenue" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.45} /><stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} /></linearGradient></defs><CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.07} /><XAxis dataKey="name" stroke="currentColor" strokeOpacity={0.45} fontSize={12} tickLine={false} axisLine={false} /><YAxis stroke="currentColor" strokeOpacity={0.45} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `₵${value}`} /><RechartsTooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "12px" }} formatter={(value: number) => [formatGHS(value), "Revenue"]} /><Area type="monotone" dataKey="revenue" stroke="hsl(var(--primary))" fill="url(#salesRevenue)" strokeWidth={2.5} /></AreaChart></ResponsiveContainer></div></CardContent></Card>

        <Card className="rounded-2xl border-border/70 bg-card shadow-soft"><CardHeader className="border-b border-border/50"><CardTitle className="font-display text-lg">Payment methods</CardTitle><p className="text-xs text-muted-foreground">Share of paid orders by tender</p></CardHeader><CardContent><div className="relative h-[220px] w-full">{paymentMethods.length > 0 ? <><ResponsiveContainer width="100%" height="100%"><PieChart><Pie data={paymentMethods} cx="50%" cy="50%" innerRadius={58} outerRadius={82} paddingAngle={4} dataKey="value" stroke="none">{paymentMethods.map((entry, index) => <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />)}</Pie><RechartsTooltip contentStyle={{ backgroundColor: "hsl(var(--card))", borderColor: "hsl(var(--border))", borderRadius: "12px" }} formatter={(value: number, name: string, item) => [`${value}% · ${(item.payload as { count: number }).count} orders`, name]} /></PieChart></ResponsiveContainer><div className="pointer-events-none absolute inset-0 grid place-items-center text-center"><div><p className="font-display text-2xl font-semibold">{paidOrders.length}</p><p className="text-xs text-muted-foreground">paid orders</p></div></div></> : <div className="grid h-full place-items-center text-sm text-muted-foreground">No paid orders yet</div>}</div><ul className="mt-2 space-y-2">{paymentMethods.map((method, index) => <li key={method.name} className="flex items-center gap-2 text-sm"><span className="size-2.5 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} /><span className="flex-1 text-muted-foreground">{method.name}</span><span className="font-medium">{method.count}</span></li>)}</ul></CardContent></Card>
      </div>

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft"><div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-4"><div><h2 className="font-display text-lg font-semibold">Sales ledger</h2><p className="text-xs text-muted-foreground">Latest online sales — open a row for items, payment and fulfilment detail</p></div><Button asChild size="sm" variant="ghost"><Link to="/admin/orders">View all transactions<ArrowRight className="ml-2 size-4" /></Link></Button></div>{(orders ?? []).length === 0 && !isLoading ? <p className="p-8 text-center text-sm text-muted-foreground">No online sales yet.</p> : <ul className="divide-y divide-border/60">{(orders ?? []).slice(0, 12).map((order) => <li key={order.id}><Link to={`/admin/orders/${order.id}`} className="group flex flex-col gap-3 px-5 py-4 hover:bg-secondary/20 sm:flex-row sm:items-center"><div className="min-w-0 flex-1"><p className="font-medium group-hover:text-primary">{order.orderNumber}</p><p className="text-xs text-muted-foreground">{formatDateTime(order.createdAt)} · {order.shippingAddress.recipientName}</p></div><div className="flex gap-2"><AdminBadge tone={order.paymentStatus === "paid" ? "success" : "warning"}>{order.paymentStatus}</AdminBadge><AdminBadge tone="neutral">{order.paymentMethod?.replaceAll("_", " ") || "method not recorded"}</AdminBadge></div><p className="font-display font-semibold sm:min-w-[100px] sm:text-right">{formatGHS(order.total)}</p><ArrowRight className="hidden size-4 text-muted-foreground group-hover:text-primary sm:block" /></Link></li>)}</ul>}</section>
    </div>
  );
}
