"use client";
import { useState, useEffect, useCallback } from "react";
import { Link } from "@/components/Link";
import { useParams } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronRight, PackageOpen, Search, Loader2 } from "lucide-react";
import { useCategories } from "@/hooks/useCategories";
import {
  useInfiniteProducts,
  type ProductSort,
} from "@/hooks/useProducts";
import { mapApiProduct } from "@/lib/mappers";
import { ProductCard } from "@/components/product/ProductCard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Reveal } from "@/components/motion/Reveal";
import { getCategoryArt } from "@/lib/category-art";
import { cn } from "@/lib/utils";

const sortOptions: { value: ProductSort; label: string }[] = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "rating", label: "Top rated" },
  { value: "newest", label: "Newest" },
];

const SLUG_MAP: Record<string, string> = {
  vitamins: "vitamins-minerals",
  supplements: "supplements-wellness",
  cosmetics: "beauty-skin",
  beauty: "beauty-skin",
  skincare: "skincare-lotions",
  "children-health": "childrens-health",
  omega: "omega-fish-oils",
  protein: "protein-sports",
};

export default function CategoryPage() {
  const params = useParams();
  const rawSlug = typeof params?.slug === "string" ? params.slug : Array.isArray(params?.slug) ? params.slug[0] : "";
  const resolvedSlug = SLUG_MAP[rawSlug.toLowerCase()] ?? rawSlug;

  const { data: categories, isLoading: catLoading } = useCategories();
  const category = (categories ?? []).find(
    (c) => c.slug === resolvedSlug || c.slug === rawSlug
  );

  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<ProductSort>("featured");

  const {
    data,
    isLoading,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useInfiniteProducts(
    {
      categorySlug: resolvedSlug,
      search,
      sort,
    },
    24
  );

  const list = data?.pages.flatMap((page) => page.data.map(mapApiProduct)) ?? [];
  const total = data?.pages[0]?.meta?.total ?? list.length;

  const [sentinelElement, setSentinelElement] = useState<HTMLDivElement | null>(null);

  const observerCallback = useCallback(
    (entries: IntersectionObserverEntry[]) => {
      if (entries[0]?.isIntersecting && hasNextPage && !isFetchingNextPage) {
        fetchNextPage();
      }
    },
    [hasNextPage, isFetchingNextPage, fetchNextPage],
  );

  useEffect(() => {
    if (!sentinelElement || !hasNextPage || isFetchingNextPage) return;

    const observer = new IntersectionObserver(observerCallback, {
      rootMargin: "300px",
    });

    observer.observe(sentinelElement);
    return () => observer.disconnect();
  }, [sentinelElement, hasNextPage, isFetchingNextPage, observerCallback]);

  const displayCategoryName = category?.name || (resolvedSlug ? resolvedSlug.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) : "Category");
  const displayTagline = category?.tagline || "Curated premium wellness & body care collection";
  const art = getCategoryArt(resolvedSlug);

  return (
    <>
      <section className="relative overflow-hidden border-b border-border bg-card">
        <div className="kente-stripe absolute inset-x-0 top-0 h-1.5" />
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-40" />
        <div className="container relative grid items-center gap-8 py-10 md:grid-cols-[1.2fr_1fr] md:py-14">
          <Reveal>
            <nav className="flex items-center gap-1 text-xs text-muted-foreground">
              <Link to="/" className="hover:text-primary">Home</Link>
              <ChevronRight className="size-3" />
              <Link to="/shop" className="hover:text-primary">Shop</Link>
              <ChevronRight className="size-3" />
              <span className="text-foreground">{displayCategoryName}</span>
            </nav>
            <span
              className="mt-5 inline-flex items-center rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em]"
              style={{ backgroundColor: art.tint, color: art.ink }}
            >
              {art.kicker}
            </span>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-foreground md:text-5xl">
              {catLoading ? "…" : displayCategoryName}
            </h1>
            <p className="mt-3 max-w-xl text-muted-foreground">
              {category?.description || displayTagline}
            </p>
            {!isLoading && (
              <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                {total} {total === 1 ? "product" : "products"} on this shelf
              </p>
            )}
          </Reveal>

          <Reveal delay={0.08} className="hidden md:block">
            <div
              className="relative mx-auto flex aspect-[4/3] w-full max-w-[340px] items-center justify-center overflow-hidden rounded-[2rem] border border-border/60 shadow-elegant"
              style={{ backgroundColor: art.tint }}
            >
              <div className="dot-grid absolute inset-0 opacity-40" />
              <img
                src={art.image}
                alt=""
                aria-hidden="true"
                className="relative z-10 h-[120%] w-auto max-w-[80%] object-contain p-4 mix-blend-multiply"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Category Pills Strip */}
      <div className="border-b border-border bg-background">
        <div className="container flex gap-2 overflow-x-auto py-3 no-scrollbar lg:flex-wrap lg:overflow-visible">
          {(categories ?? []).map((cat) => {
            const isActive = cat.slug === resolvedSlug || cat.slug === rawSlug;
            return (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={cn(
                  "shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all",
                  isActive
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "border border-border bg-card text-foreground/70 hover:border-primary/40 hover:text-foreground"
                )}
              >
                {cat.name}
              </Link>
            );
          })}
        </div>
      </div>

      <section className="bg-background py-10">
        <div className="container">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs sm:flex-1">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={`Search ${displayCategoryName}…`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="h-11 rounded-full border-border bg-card pl-9"
              />
            </div>
            <Select
              value={sort}
              onValueChange={(v) => setSort(v as ProductSort)}
            >
              <SelectTrigger className="h-11 w-full rounded-full border-border bg-card sm:w-[190px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                {sortOptions.map((o) => (
                  <SelectItem key={o.value} value={o.value}>
                    {o.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="mb-5 text-sm text-muted-foreground">
            {isLoading
              ? "Loading products…"
              : `Showing ${list.length} of ${total} ${total === 1 ? "product" : "products"}`}
          </p>

          {isLoading ? (
            <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <Skeleton key={i} className="aspect-square rounded-2xl" />
              ))}
            </div>
          ) : list.length === 0 ? (
            <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-secondary/40 py-16 text-center">
              <PackageOpen className="size-10 text-muted-foreground" />
              <div>
                <p className="font-display text-lg font-semibold text-foreground">
                  Nothing here yet
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  We're restocking this category soon.
                </p>
              </div>
              <Button asChild variant="outline">
                <Link to="/shop">Shop all products</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 md:gap-6 lg:grid-cols-4">
                {list.map((p) => (
                  <motion.div
                    key={p.id}
                    initial={{ opacity: 0, y: 24 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: true, margin: "-40px" }}
                    transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                  >
                    <ProductCard product={p} />
                  </motion.div>
                ))}
              </div>

              {/* Infinite Scroll Trigger Sentinel */}
              <div
                ref={setSentinelElement}
                className="mt-10 flex min-h-[60px] items-center justify-center py-6"
              >
                {isFetchingNextPage ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
                    <Loader2 className="size-5 animate-spin text-primary" />
                    Loading more products…
                  </div>
                ) : hasNextPage ? (
                  <Button
                    variant="outline"
                    onClick={() => fetchNextPage()}
                    className="rounded-full px-6"
                  >
                    Load more products
                  </Button>
                ) : list.length > 0 ? (
                  <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground/60">
                    All {total} products in {displayCategoryName} loaded
                  </span>
                ) : null}
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}
