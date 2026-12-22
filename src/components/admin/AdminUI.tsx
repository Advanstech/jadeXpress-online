"use client";

import type { ReactNode } from "react";
import { AlertTriangle, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Shared console chrome: one header, stat card, badge and pagination language
 *  across every admin page instead of five slightly different designs. */
export function AdminPageHeader({
  eyebrow = "JadeXpress Console",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="sticky top-14 z-20 -mx-4 -mt-5 mb-2 border-b border-border/60 bg-background/90 px-4 py-4 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:top-0 lg:-mt-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="h-1 w-7 rounded-full bg-accent" />
            <span className="eyebrow">{eyebrow}</span>
          </div>
          <h1 className="mt-1.5 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {title}
          </h1>
          {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

export function AdminStat({
  label,
  value,
  hint,
  icon: Icon,
  tone = "jade",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "jade" | "brass" | "cocoa" | "clay";
}) {
  const tones = {
    jade: "bg-primary/10 text-primary",
    brass: "bg-accent/15 text-accent",
    cocoa: "bg-[hsl(var(--cocoa)/0.10)] text-[hsl(var(--cocoa))]",
    clay: "bg-[hsl(var(--clay)/0.12)] text-[hsl(var(--clay))]",
  };
  return (
    <div className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-primary/25 hover:shadow-md sm:p-5">
      <div className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-primary/60 via-accent/70 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">{label}</p>
        <span className={cn("grid size-9 shrink-0 place-items-center rounded-xl", tones[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <p className="mt-1 font-display text-2xl font-semibold tracking-tight text-foreground sm:text-[28px]">{value}</p>
      {hint && <div className="mt-1 text-xs leading-relaxed text-muted-foreground">{hint}</div>}
    </div>
  );
}

export function AdminBadge({ children, tone = "neutral", className }: { children: ReactNode; tone?: "success" | "warning" | "danger" | "info" | "jade" | "neutral"; className?: string }) {
  const tones = {
    success: "border-emerald-600/20 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
    warning: "border-amber-600/20 bg-amber-500/10 text-amber-700 dark:text-amber-400",
    danger: "border-red-600/20 bg-red-600/10 text-red-700 dark:text-red-400",
    info: "border-blue-600/20 bg-blue-600/10 text-blue-700 dark:text-blue-400",
    jade: "border-primary/20 bg-primary/10 text-primary",
    neutral: "border-border bg-secondary/60 text-muted-foreground",
  };
  return <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize", tones[tone], className)}>{children}</span>;
}

export function AdminError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-600/25 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-300">
      <AlertTriangle className="size-4 shrink-0" />
      <span className="min-w-[220px] flex-1">{message}</span>
      {onRetry && <Button type="button" size="sm" variant="outline" onClick={onRetry} className="border-amber-600/30 bg-background/60"><RefreshCw className="mr-1.5 size-3.5" />Retry</Button>}
    </div>
  );
}

export function AdminEmpty({ icon: Icon, title, description, action }: { icon: React.ComponentType<{ className?: string }>; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-secondary/20 px-6 py-16 text-center">
      <span className="grid size-12 place-items-center rounded-2xl bg-primary/10 text-primary"><Icon className="size-5" /></span>
      <p className="mt-4 font-display text-lg font-semibold text-foreground">{title}</p>
      {description && <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function AdminPagination({
  page,
  totalPages,
  total,
  limit,
  onPageChange,
  disabled,
  noun = "records",
}: {
  page: number;
  totalPages: number;
  total: number;
  limit: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
  noun?: string;
}) {
  const pages = Array.from(new Set([1, page - 1, page, page + 1, totalPages].filter((p) => p >= 1 && p <= totalPages))).sort((a, b) => a - b);
  return (
    <div className="flex flex-col gap-3 border-t border-border/60 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-muted-foreground">
        Showing <span className="font-semibold text-foreground">{total === 0 ? 0 : (page - 1) * limit + 1}–{Math.min(page * limit, total)}</span> of {total.toLocaleString()} {noun}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Button type="button" variant="outline" size="sm" className="h-8" disabled={disabled || page <= 1} onClick={() => onPageChange(page - 1)}><ChevronLeft className="mr-1 size-3.5" />Previous</Button>
        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((p, i) => (
            <span key={p} className="flex items-center gap-1">
              {i > 0 && p - pages[i - 1] > 1 && <span className="px-1 text-xs text-muted-foreground">…</span>}
              <button type="button" disabled={disabled} onClick={() => onPageChange(p)} aria-current={p === page ? "page" : undefined} className={cn("grid size-8 place-items-center rounded-lg text-xs font-semibold transition-colors", p === page ? "bg-primary text-primary-foreground shadow-gold" : "border border-border bg-card text-muted-foreground hover:border-primary/30 hover:text-foreground")}>{p}</button>
            </span>
          ))}
        </div>
        <span className="px-2 text-xs font-medium text-foreground sm:hidden">{page} / {Math.max(totalPages, 1)}</span>
        <Button type="button" variant="outline" size="sm" className="h-8" disabled={disabled || page >= totalPages} onClick={() => onPageChange(page + 1)}>Next<ChevronRight className="ml-1 size-3.5" /></Button>
      </div>
    </div>
  );
}
