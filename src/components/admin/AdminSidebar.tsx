"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { NavLink } from "@/components/NavLink";
import { useAdminStats } from "@/hooks/useAdmin";
import { useAdmin } from "@/context/AuthContext";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  LayoutGrid,
  TrendingUp,
  PackageSearch,
  Wallet,
  MessageSquare,
  Sparkles,
  LogOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Users,
  ArrowRightLeft,
  Menu,
  X,
  ShoppingBag,
  Package,
  UserCog,
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { BrandMark } from "@/components/layout/Logo";

const adminNav = [
  { to: "/admin/overview", label: "Overview", icon: LayoutGrid, end: true },
  { to: "/admin/orders", label: "Transactions", icon: ShoppingBag, end: false },
  { to: "/admin/sales", label: "Sales & Analytics", icon: TrendingUp, end: false },
  { to: "/admin/products", label: "Products", icon: Package, end: false },
  { to: "/admin/inventory", label: "Inventory Mgmt", icon: PackageSearch, end: true },
  { to: "/admin/inventory/transfers", label: "Stock Transfers", icon: ArrowRightLeft, end: false },
  { to: "/admin/customers", label: "Customers", icon: Users, end: false },
  { to: "/admin/users", label: "Users & Staff", icon: UserCog, end: false },
  { to: "/admin/accounting", label: "Accounting", icon: Wallet, end: false },
  { to: "/admin/messages", label: "Support Inbox", icon: MessageSquare, end: false, badge: "unread" },
  { to: "/admin/crm", label: "AI CRM", icon: Sparkles, end: false },
];

/** Pages reachable from inside the console but not listed in the rail. */
const extraPageTitles: Record<string, string> = {
  "/admin": "Dashboard",
};

function titleForPath(pathname: string): string | undefined {
  if (extraPageTitles[pathname]) return extraPageTitles[pathname];
  if (/^\/admin\/orders\/[^/]+/.test(pathname)) return "Order Details";
  if (/^\/admin\/products\/[^/]+/.test(pathname)) return "Product Details";
  if (/^\/admin\/customers\/[^/]+/.test(pathname)) return "Customer 360";
  return undefined;
}

/** The one nav list, rendered by both the desktop rail and the phone drawer. */
function SidebarNav({
  collapsed,
  unread,
  pathname,
}: {
  collapsed: boolean;
  unread: number;
  pathname: string;
}) {
  return (
    <nav className="flex flex-col gap-1.5">
      {adminNav.map((item) => {
        const badgeCount = item.badge === "unread" ? unread : 0;
        const target = item.to as string;
        const isActive = item.end ? pathname === target : pathname.startsWith(target);

        const navContent = (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={cn(
              "group relative flex items-center rounded-xl transition-all duration-200",
              collapsed ? "justify-center p-3" : "px-4 py-3 justify-between",
              isActive
                ? "bg-primary text-primary-foreground shadow-gold"
                : "text-muted-foreground hover:bg-secondary hover:text-foreground",
            )}
          >
            <div className="flex items-center gap-3">
              <item.icon className="size-5 shrink-0 transition-transform group-hover:scale-110" />
              {!collapsed && <span className="font-medium text-sm truncate">{item.label}</span>}
            </div>

            {badgeCount > 0 && (
              <span
                className={cn(
                  "grid place-items-center font-bold text-white shadow-sm",
                  collapsed
                    ? "absolute top-1.5 right-1.5 size-4 rounded-full bg-emerald-500 text-[10px]"
                    : "h-5 min-w-[20px] px-1.5 rounded-full bg-emerald-500 text-xs",
                )}
              >
                {collapsed ? "" : badgeCount}
              </span>
            )}
          </NavLink>
        );

        return collapsed ? (
          <Tooltip key={item.to}>
            <TooltipTrigger asChild>{navContent}</TooltipTrigger>
            <TooltipContent side="right" className="font-medium">
              {item.label}
              {badgeCount > 0 && <span className="ml-2 text-emerald-400">({badgeCount})</span>}
            </TooltipContent>
          </Tooltip>
        ) : (
          navContent
        );
      })}
    </nav>
  );
}

function SidebarIdentity({ collapsed }: { collapsed: boolean }) {
  const { role } = useAdmin();
  if (collapsed) return null;

  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary/50 border border-border/30">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary/10 text-primary">
        <ShieldCheck className="size-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-sm font-semibold text-foreground">Admin Console</p>
        <p className="truncate text-xs capitalize text-muted-foreground">Role: {role}</p>
      </div>
    </div>
  );
}

function ExitAdmin() {
  return (
    <NavLink
      to="/account"
      className="group flex items-center rounded-xl px-4 py-3 gap-3 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
    >
      <LogOut className="size-5 shrink-0" />
      <span className="font-medium text-sm">Exit Admin</span>
    </NavLink>
  );
}

export function AdminSidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const { data: stats } = useAdminStats();
  const pathname = usePathname() ?? "";
  const unread = stats?.unread ?? 0;

  // Navigating on a phone should hand the screen back to the page.
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const currentPage = [...adminNav]
    .filter((item) => (item.end ? pathname === item.to : pathname.startsWith(item.to)))
    .sort((a, b) => b.to.length - a.to.length)[0];
  // The order/product pages live one level off the rail; without this the bar
  // just said "Admin" on them.
  const pageLabel = titleForPath(pathname) ?? currentPage?.label ?? "Admin";

  return (
    <TooltipProvider delayDuration={0}>
      {/* ── Phone / tablet top bar ─────────────────────────────────────────── */}
      <header className="lg:hidden sticky top-0 z-40 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-card/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-card/80">
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open admin menu"
          aria-expanded={drawerOpen}
          className="grid size-10 place-items-center rounded-xl border border-border text-foreground hover:bg-secondary"
        >
          <Menu className="size-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2">
          <BrandMark size={32} />
          <div className="min-w-0">
            <p className="truncate font-display text-sm font-semibold leading-tight text-foreground">
              {pageLabel}
            </p>
            <p className="truncate text-[10px] uppercase tracking-wider text-muted-foreground">
              JadeXpress Admin
            </p>
          </div>
        </div>

        {unread > 0 && (
          <NavLink
            to="/admin/messages"
            className="ml-auto inline-flex items-center gap-1 rounded-full bg-emerald-500 px-2 py-1 text-[10px] font-bold text-white"
          >
            {unread} new
          </NavLink>
        )}
      </header>

      {/* ── Phone / tablet drawer ─────────────────────────────────────────── */}
      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          side="left"
          className="flex w-[280px] max-w-[85vw] flex-col gap-0 border-r border-border bg-card p-0 lg:hidden"
        >
          <SheetTitle className="sr-only">Admin navigation</SheetTitle>

          <div className="flex h-16 shrink-0 items-center justify-between border-b border-border/50 px-4">
            <div className="flex items-center gap-3">
              <BrandMark size={40} />
              <div>
                <p className="font-display font-bold text-foreground leading-tight">JadeXpress</p>
                <p className="text-[10px] uppercase tracking-wider text-muted-foreground">Enterprise Admin</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Close admin menu"
              className="grid size-9 place-items-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="size-5" />
            </button>
          </div>

          <div className="px-4 py-4 border-b border-border/50">
            <SidebarIdentity collapsed={false} />
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-4 custom-scrollbar">
            <SidebarNav collapsed={false} unread={unread} pathname={pathname} />
          </div>

          <div className="border-t border-border/50 p-3">
            <ExitAdmin />
          </div>
        </SheetContent>
      </Sheet>

      {/* ── Desktop rail ──────────────────────────────────────────────────── */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 80 : 280 }}
        className="sticky top-0 z-40 hidden h-dvh shrink-0 flex-col border-r border-border bg-card shadow-soft transition-all duration-300 ease-in-out lg:flex"
      >
        <div className="relative flex h-20 shrink-0 items-center border-b border-border/50 px-4">
          <div className="flex items-center gap-3 overflow-hidden">
            <BrandMark
              size={40}
              className={cn("transition-all duration-300", collapsed && "mx-auto")}
            />
            <AnimatePresence>
              {!collapsed && (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  exit={{ opacity: 0, width: 0 }}
                  className="flex flex-col whitespace-nowrap"
                >
                  <span className="truncate font-display text-lg font-bold leading-tight text-foreground">
                    JadeXpress
                  </span>
                  <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Enterprise Admin
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label={collapsed ? "Expand menu" : "Collapse menu"}
            className="absolute -right-3.5 top-6 z-50 grid size-7 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-secondary hover:text-foreground"
          >
            {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
          </button>
        </div>

        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="border-b border-border/50 px-4 py-6"
            >
              <SidebarIdentity collapsed={false} />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex-1 overflow-y-auto px-3 py-6 custom-scrollbar">
          <SidebarNav collapsed={collapsed} unread={unread} pathname={pathname} />
        </div>

        <div className="border-t border-border/50 p-4">
          {collapsed ? (
            <Tooltip>
              <TooltipTrigger asChild>
                <NavLink
                  to="/account"
                  className="group flex items-center justify-center rounded-xl p-3 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                >
                  <LogOut className="size-5 shrink-0" />
                </NavLink>
              </TooltipTrigger>
              <TooltipContent side="right" className="font-medium">
                Exit Admin
              </TooltipContent>
            </Tooltip>
          ) : (
            <ExitAdmin />
          )}
        </div>
      </motion.aside>
    </TooltipProvider>
  );
}
