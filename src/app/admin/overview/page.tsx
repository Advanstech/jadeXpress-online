"use client";

import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, Users, Package, Wallet, Clock, CheckCircle2, AlertTriangle, RefreshCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAdminStats, useAdminOrders } from "@/hooks/useAdmin";
import { formatGHS } from "@/lib/format";

export default function AdminOverviewPage() {
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsFailed,
    error: statsError,
    isFetching: statsFetching,
    refetch: refetchStats,
  } = useAdminStats();
  const {
    data: orders,
    isLoading: ordersLoading,
    isError: ordersFailed,
    refetch: refetchOrders,
  } = useAdminOrders();

  const recentOrders = orders?.slice(0, 5) ?? [];
  const daily = stats?.daily ?? [];
  const hasRevenue = daily.some((d) => d.revenue > 0);

  // A failed request is "unknown", never zero — showing GH₵0.00 after a real
  // payment is worse than admitting the figures did not load.
  const money = (value: number | undefined) => (stats ? formatGHS(value ?? 0) : "—");
  const count = (value: number | undefined) => (stats ? (value ?? 0) : "—");

  return (
    <div className="space-y-8 relative">
      {/* Sticky Header with Backdrop Blur */}
      <div className="sticky top-14 z-20 -mx-4 px-4 py-4 bg-background/80 backdrop-blur-xl border-b border-border/50 lg:top-0">
        <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
          Dashboard Overview
        </h1>
        <p className="text-muted-foreground mt-1">
          Welcome to the JadeXpress Enterprise command center.
        </p>
      </div>

      {/* KPI Cards */}
      {statsFailed && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
          <AlertTriangle className="size-4 shrink-0" />
          <span className="flex-1 min-w-[240px]">
            Live figures could not be loaded
            {statsError instanceof Error && statsError.message ? ` — ${statsError.message}` : "."}
            {" "}The cards below show “—” because the numbers are unknown, not zero.
          </span>
          <button
            type="button"
            onClick={() => refetchStats()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
          >
            <RefreshCw className={`size-3.5 ${statsFetching ? "animate-spin" : ""}`} />
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4 pt-4">
        {[
          {
            title: "Online Revenue",
            value: money(stats?.revenue),
            icon: Wallet,
            hint: stats ? `${formatGHS(stats.revenueToday)} collected today` : "Paid storefront orders",
            color: "text-emerald-500",
            bg: "bg-emerald-500/10"
          },
          {
            title: "Total Orders",
            value: count(stats?.orders),
            icon: Package,
            hint: stats ? `${stats.orders7d} placed in the last 7 days` : "Storefront orders",
            color: "text-blue-500",
            bg: "bg-blue-500/10"
          },
          {
            title: "Total Customers",
            value: count(stats?.customers),
            icon: Users,
            hint: "Registered online accounts",
            color: "text-amber-500",
            bg: "bg-amber-500/10"
          },
          {
            title: "Unpaid Orders",
            value: count(stats?.unpaid),
            icon: Clock,
            hint: stats ? `${stats.paidOrders} of ${stats.orders} paid` : "Awaiting payment",
            color: "text-rose-500",
            bg: "bg-rose-500/10"
          },
        ].map((stat, i) => (
          <motion.div
            key={stat.title}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1, duration: 0.5, type: "spring", stiffness: 100 }}
          >
            <Card className="bg-card/40 backdrop-blur border-border/40 shadow-soft hover:shadow-lg hover:border-primary/30 transition-all duration-300">
              <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                <CardTitle className="text-sm font-medium text-muted-foreground">
                  {stat.title}
                </CardTitle>
                <div className={`p-2 rounded-xl ${stat.bg}`}>
                  <stat.icon className={`size-4 ${stat.color}`} />
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold font-display text-foreground">
                  {statsLoading ? "…" : stat.value}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {statsLoading ? "Loading live data…" : stat.hint}
                </p>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
        
        {/* Spline Area Chart */}
        <Card className="lg:col-span-4 bg-card/40 backdrop-blur border-border/40 shadow-soft relative overflow-hidden group">
          {/* Decorative glow */}
          <div className="absolute top-0 right-0 -mr-20 -mt-20 w-64 h-64 bg-primary/10 rounded-full blur-3xl group-hover:bg-primary/20 transition-all duration-700" />
          
          <CardHeader>
            <CardTitle className="font-display flex items-center gap-2">
              <TrendingUp className="size-5 text-primary" />
              Orders — last 7 days
            </CardTitle>
          </CardHeader>
          <CardContent className="pl-0 pb-6">
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={daily} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorVisitors" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorReturning" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="hsl(var(--chart-2))" stopOpacity={0.4}/>
                      <stop offset="95%" stopColor="hsl(var(--chart-2))" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.05} />
                  <XAxis dataKey="label" stroke="currentColor" strokeOpacity={0.4} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} stroke="currentColor" strokeOpacity={0.4} fontSize={12} tickLine={false} axisLine={false} />
                  <RechartsTooltip 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '12px', boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)' }} 
                    formatter={(value: number, name: string) => [value, name === "paid" ? "Paid orders" : "Orders placed"]}
                    labelFormatter={(label, payload) => {
                      const day = (payload?.[0] as { payload?: { day?: string } } | undefined)?.payload?.day;
                      return day ?? String(label);
                    }}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="paid" 
                    stroke="hsl(var(--chart-2))" 
                    fillOpacity={1} 
                    fill="url(#colorReturning)" 
                    strokeWidth={2}
                    animationDuration={1500}
                  />
                  <Area 
                    type="monotone" 
                    dataKey="orders" 
                    stroke="hsl(var(--primary))" 
                    fillOpacity={1} 
                    fill="url(#colorVisitors)" 
                    strokeWidth={3}
                    animationDuration={1500}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <p className="px-6 text-xs text-muted-foreground">
              Every storefront order placed, with the ones already paid underneath.
            </p>
          </CardContent>
        </Card>

        {/* Bar Chart */}
        <Card className="lg:col-span-3 bg-card/40 backdrop-blur border-border/40 shadow-soft">
          <CardHeader>
            <CardTitle className="font-display flex items-center gap-2">
              <Wallet className="size-5 text-primary" />
              Weekly Revenue
            </CardTitle>
          </CardHeader>
          <CardContent className="pl-0 pb-6">
            <div className="h-[320px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="currentColor" strokeOpacity={0.05} />
                  <XAxis dataKey="label" stroke="currentColor" strokeOpacity={0.4} fontSize={12} tickLine={false} axisLine={false} />
                  <YAxis stroke="currentColor" strokeOpacity={0.4} fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `₵${value}`} />
                  <RechartsTooltip 
                    cursor={{ fill: 'currentColor', opacity: 0.05 }} 
                    contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))', borderRadius: '12px' }} 
                    formatter={(value: number) => [formatGHS(value), "Paid revenue"]}
                    labelFormatter={(label, payload) => {
                      const day = (payload?.[0] as { payload?: { day?: string } } | undefined)?.payload?.day;
                      return day ?? String(label);
                    }}
                  />
                  <Bar 
                    dataKey="revenue" 
                    radius={[6, 6, 0, 0]} 
                    className="fill-primary"
                    animationDuration={1500}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
            <p className="px-6 text-xs text-muted-foreground">
              {hasRevenue
                ? `${formatGHS(stats?.revenue7d ?? 0)} collected from paid orders this week.`
                : "No paid orders in the last 7 days yet."}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Orders Table */}
      <Card className="bg-card/40 backdrop-blur border-border/40 shadow-soft overflow-hidden">
        <CardHeader className="border-b border-border/40">
          <CardTitle className="font-display">Recent Orders</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {ordersLoading ? (
            <div className="p-8 text-center text-muted-foreground animate-pulse">Loading orders...</div>
          ) : ordersFailed ? (
            <div className="flex flex-wrap items-center justify-center gap-3 p-8 text-sm text-amber-700 dark:text-amber-400">
              <AlertTriangle className="size-4" />
              Recent orders could not be loaded.
              <button
                type="button"
                onClick={() => refetchOrders()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <RefreshCw className="size-3.5" />
                Retry
              </button>
            </div>
          ) : recentOrders.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-secondary/30">
                  <tr>
                    <th className="px-3 py-4 font-medium sm:px-6">Order ID</th>
                    <th className="hidden px-3 py-4 font-medium sm:table-cell sm:px-6">Customer</th>
                    <th className="hidden px-3 py-4 font-medium sm:table-cell sm:px-6">Date</th>
                    <th className="px-3 py-4 font-medium sm:px-6">Amount</th>
                    <th className="px-3 py-4 font-medium sm:px-6">Payment</th>
                    <th className="hidden px-3 py-4 font-medium sm:table-cell sm:px-6">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {recentOrders.map((order, i) => (
                    <motion.tr 
                      key={order.id} 
                      className="hover:bg-secondary/20 transition-colors"
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.1 + 0.3 }}
                    >
                      <td className="whitespace-nowrap px-3 py-4 font-medium text-foreground sm:px-6">{order.orderNumber}</td>
                      <td className="hidden px-3 py-4 text-muted-foreground truncate max-w-[200px] sm:table-cell sm:px-6">
                        {order.shippingAddress?.recipientName ?? "Guest"}
                      </td>
                      <td className="hidden whitespace-nowrap px-3 py-4 text-muted-foreground sm:table-cell sm:px-6">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-4 font-medium text-foreground sm:px-6">
                        {formatGHS(order.total)}
                      </td>
                      <td className="px-3 py-4 sm:px-6">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          order.paymentStatus === 'paid' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-secondary text-muted-foreground'
                        }`}>
                          {order.paymentStatus === 'paid' ? 'Paid' : 'Unpaid'}
                        </span>
                      </td>
                      <td className="hidden px-3 py-4 sm:table-cell sm:px-6">
                        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                          order.status === 'delivered' ? 'bg-emerald-500/10 text-emerald-500' : 
                          order.status === 'processing' ? 'bg-blue-500/10 text-blue-500' :
                          'bg-amber-500/10 text-amber-500'
                        }`}>
                          {order.status === 'delivered' && <CheckCircle2 className="size-3" />}
                          {order.status === 'processing' && <Package className="size-3" />}
                          {order.status === 'pending' && <Clock className="size-3" />}
                          <span className="capitalize">{order.status}</span>
                        </span>
                      </td>
                    </motion.tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center text-muted-foreground">
              No recent orders found.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
