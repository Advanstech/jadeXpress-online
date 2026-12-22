"use client";
import { Link } from "@/components/Link";
import { cn } from "@/lib/utils";
import { SITE } from "@/config/site";

interface LogoProps {
  variant?: "dark" | "light";
  className?: string;
  /** Hide the tagline on narrow screens so the mark stays on one line. */
  compact?: boolean;
}

/**
 * The JadeXpress mark — cream leaf on the deep-jade field.
 *
 * One artwork for the whole product: the favicon, the app icons and the
 * manager app's launcher icon all come from `brand/jadexpress-mark.svg`.
 */
export function BrandMark({
  size = 36,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <img
      src="/favicon.svg"
      alt=""
      aria-hidden="true"
      width={size}
      height={size}
      className={cn("shrink-0 rounded-[22%] shadow-elegant", className)}
      style={{ width: size, height: size }}
    />
  );
}

export function Logo({ variant = "dark", className, compact = false }: LogoProps) {
  const light = variant === "light";
  return (
    <Link to="/" className={cn("group flex items-center gap-2.5", className)}>
      <BrandMark
        size={36}
        className="transition-transform group-hover:scale-105"
      />
      <span className="flex flex-col leading-none">
        <span
          className={cn(
            "font-display text-lg font-semibold tracking-tight",
            light ? "text-primary-foreground" : "text-primary",
          )}
        >
          {SITE.name}
        </span>
        <span
          className={cn(
            "mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em]",
            light ? "text-primary-foreground/70" : "text-muted-foreground",
            compact && "hidden sm:block",
          )}
        >
          {SITE.tagline}
        </span>
      </span>
    </Link>
  );
}
