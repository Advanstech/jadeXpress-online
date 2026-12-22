"use client";
import { useState, type FormEvent } from "react";
import { Link } from "@/components/Link";
import { NavLink } from "@/components/NavLink";
import { motion } from "framer-motion";
import {
  ShoppingBag,
  User as UserIcon,
  PackageSearch,
  ShieldCheck,
  LogOut,
  Sparkles,
  Search,
  ChevronRight,
} from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetClose,
} from "@/components/ui/sheet";
import { Logo } from "./Logo";
import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/InitialsAvatar";
import { useAuth, useAdmin } from "@/context/AuthContext";
import { useCategories } from "@/hooks/useCategories";
import { useNavigate } from "@/hooks/useNavigate";
import { NAV_LINKS } from "@/config/site";
import { CATEGORY_FALLBACK, getCategoryArt } from "@/lib/category-art";
import { cn } from "@/lib/utils";

interface MobileMenuProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function MobileMenu({ open, onOpenChange }: MobileMenuProps) {
  const { user, profile, signOut } = useAuth();
  const { isAdmin, role } = useAdmin();
  const { data: categories } = useCategories();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const displayName = profile?.full_name || user?.email || "Account";

  const categoryList =
    categories && categories.length > 0
      ? categories.map((c) => ({ slug: c.slug as string, name: c.name }))
      : CATEGORY_FALLBACK;

  const accountLinks = [
    { label: "Track order", to: "/track-order", icon: PackageSearch },
    { label: "Cart", to: "/checkout", icon: ShoppingBag },
  ];

  const submitSearch = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    onOpenChange(false);
    setQuery("");
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : "/shop");
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="w-[320px] border-border bg-background p-0 flex flex-col justify-between">
        <div className="min-h-0 flex-1 overflow-y-auto">
          <SheetHeader className="border-b border-border bg-primary px-5 py-4">
            <SheetTitle className="text-primary-foreground">
              <Logo variant="light" />
            </SheetTitle>
          </SheetHeader>

          {/* Search */}
          <form onSubmit={submitSearch} className="border-b border-border p-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products…"
                className="h-10 w-full rounded-full border border-border bg-card pl-9 pr-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary"
              />
            </div>
          </form>

          {user && (
            <div className="p-4 border-b border-border bg-secondary/30">
              <div className="flex items-center gap-3">
                <InitialsAvatar name={displayName} className="size-10 text-sm bg-primary text-primary-foreground font-bold" />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-foreground text-sm">{displayName}</p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                </div>
              </div>
              {isAdmin && (
                <div className="mt-2 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary">
                  <ShieldCheck className="size-3.5 text-primary" />
                  {role} Access Active
                </div>
              )}
            </div>
          )}

          {/* Market shelves */}
          <div className="p-4">
            <p className="px-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Shop by category
            </p>
            <motion.nav
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.03 } } }}
              className="mt-2 grid grid-cols-2 gap-2"
            >
              {categoryList.map((cat) => {
                const art = getCategoryArt(cat.slug);
                return (
                  <motion.div
                    key={cat.slug}
                    variants={{ hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0 } }}
                  >
                    <Link
                      to={`/category/${cat.slug}`}
                      onClick={() => onOpenChange(false)}
                      className="flex items-center gap-2 rounded-xl border border-border/70 bg-card p-2 transition-colors hover:border-primary/40"
                    >
                      <span
                        className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg"
                        style={{ backgroundColor: art.tint }}
                      >
                        <img
                          src={art.image}
                          alt=""
                          aria-hidden="true"
                          className="size-full object-contain p-1 mix-blend-multiply"
                        />
                      </span>
                      <span className="min-w-0 text-[11px] font-semibold leading-tight text-foreground">
                        {cat.name}
                      </span>
                    </Link>
                  </motion.div>
                );
              })}
            </motion.nav>
          </div>

          <motion.nav
            initial="hidden"
            animate="visible"
            variants={{ visible: { transition: { staggerChildren: 0.04 } } }}
            className="flex flex-col gap-1 border-t border-border p-4"
          >
            <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
              Explore
            </p>
            {NAV_LINKS.filter((l) => l.to !== "/shop").map((l) => (
              <motion.div
                key={l.to}
                variants={{ hidden: { opacity: 0, x: -12 }, visible: { opacity: 1, x: 0 } }}
              >
                <NavLink
                  to={l.to}
                  onClick={() => onOpenChange(false)}
                  className={({ isActive }) =>
                    cn(
                      "flex items-center justify-between rounded-lg px-4 py-2.5 font-display text-base font-medium transition-colors",
                      isActive
                        ? "bg-secondary text-primary"
                        : "text-foreground hover:bg-secondary",
                    )
                  }
                >
                  {l.label}
                  <ChevronRight className="size-4 opacity-40" />
                </NavLink>
              </motion.div>
            ))}
          </motion.nav>
        </div>

        <div className="border-t border-border bg-card">
          <div className="flex flex-col gap-1 p-4">
            {isAdmin && (
              <div className="mb-2 p-0.5 rounded-xl bg-gradient-to-r from-emerald-500 via-primary to-amber-500 shadow-md">
                <Button
                  asChild
                  className="w-full justify-between font-semibold text-white bg-gradient-to-r from-emerald-950 to-primary hover:from-emerald-900 hover:to-primary border-0 rounded-[10px] h-auto py-2.5 px-3"
                >
                  <Link to="/admin" onClick={() => onOpenChange(false)}>
                    <div className="flex items-center gap-2.5">
                      <span className="grid size-7 place-items-center rounded-lg bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/40 shrink-0">
                        <ShieldCheck className="size-4" />
                      </span>
                      <div className="text-left min-w-0">
                        <p className="text-xs font-bold text-white leading-tight flex items-center gap-1">
                          Admin Console <Sparkles className="size-3 text-amber-300 animate-pulse shrink-0" />
                        </p>
                        <p className="text-[10px] text-emerald-200/80 font-normal truncate">POS & Management</p>
                      </div>
                    </div>
                    <span className="text-[9px] font-extrabold uppercase tracking-wider bg-amber-400 text-slate-950 px-1.5 py-0.5 rounded shrink-0">
                      {role}
                    </span>
                  </Link>
                </Button>
              </div>
            )}
            <Button
              variant="ghost"
              asChild
              onClick={() => onOpenChange(false)}
              className="justify-start gap-3 font-normal"
            >
              <Link to="/account">
                <UserIcon className="size-5 text-accent" /> {user ? "My Account" : "Sign In / Register"}
              </Link>
            </Button>
            {accountLinks.map((l) => (
              <Button
                key={l.label}
                variant="ghost"
                asChild
                onClick={() => onOpenChange(false)}
                className="justify-start gap-3 font-normal"
              >
                <Link to={l.to}>
                  <l.icon className="size-5 text-accent" /> {l.label}
                </Link>
              </Button>
            ))}
            {user && (
              <Button
                variant="ghost"
                onClick={() => {
                  void signOut();
                  onOpenChange(false);
                }}
                className="justify-start gap-3 font-normal text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut className="size-5" /> Sign Out
              </Button>
            )}
          </div>

          <SheetClose asChild>
            <div className="border-t border-border p-4">
              <Button asChild className="w-full">
                <Link to="/shop">Shop all products</Link>
              </Button>
            </div>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  );
}
