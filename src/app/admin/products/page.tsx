"use client";

import { useState } from "react";
import { AlertTriangle, ArrowRight, Boxes, CheckCircle2, Eye, EyeOff, Layers3, Package, Search } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/components/Link";
import { AdminBadge, AdminEmpty, AdminError, AdminPageHeader, AdminPagination, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminProducts, useInvalidateAdmin } from "@/hooks/useAdmin";
import { useCategories } from "@/hooks/useCategories";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { api, decodeJwt, getTokens } from "@/lib/api";
import { formatGHS } from "@/lib/format";
import type { Product } from "@/types";

export default function AdminProducts() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search);
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [stock, setStock] = useState("all");
  const { data: categories = [] } = useCategories();
  const { data, isLoading, isFetching, isError, refetch } = useAdminProducts({ page, limit: pageSize, search: debouncedSearch, categoryId: category, status, stock });
  const invalidate = useInvalidateAdmin();
  const [priceDraft, setPriceDraft] = useState<Record<string, string>>({});
  const [stockDraft, setStockDraft] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState<string | null>(null);

  const products = data?.products ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, data?.totalPages ?? 1);
  const safePage = Math.min(page, totalPages);

  const save = async (product: Product) => {
    const price = Number(priceDraft[product.id] ?? product.price);
    const nextStock = Number(stockDraft[product.id] ?? product.stock);
    if (!Number.isFinite(price) || !Number.isInteger(nextStock) || price < 0 || nextStock < 0) {
      toast.error("Enter a valid price and a whole-number stock quantity.");
      return;
    }
    const storeId = getTokens() ? decodeJwt(getTokens()!.accessToken)?.storeId : undefined;
    if (!storeId) { toast.error("No branch is attached to this staff session."); return; }
    setSaving(product.id);
    try {
      const calls: Promise<unknown>[] = [];
      if (price !== product.price) calls.push(api.put(`inventory/products/${product.id}`, { sellingPricePesewas: Math.round(price * 100) }));
      const delta = nextStock - product.stock;
      if (delta !== 0) calls.push(api.post("inventory/adjustments", { productId: product.id, storeId, type: delta > 0 ? "adjustment_in" : "adjustment_out", quantity: Math.abs(delta), notes: "Admin catalog stock correction" }));
      if (calls.length === 0) { toast.info("No changes to save."); return; }
      await Promise.all(calls);
      setPriceDraft((draft) => { const next = { ...draft }; delete next[product.id]; return next; });
      setStockDraft((draft) => { const next = { ...draft }; delete next[product.id]; return next; });
      toast.success(`${product.name} updated.`);
      invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save this product.");
    } finally {
      setSaving(null);
    }
  };

  const toggleStatus = async (product: Product) => {
    const next = product.status === "active" ? "inactive" : "active";
    setSaving(product.id);
    try {
      await api.put(`inventory/products/${product.id}`, { status: next });
      toast.success(`${product.name} is now ${next === "active" ? "visible on the storefront" : "hidden from the storefront"}.`);
      invalidate();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't change storefront visibility.");
    } finally {
      setSaving(null);
    }
  };

  const resetFilters = () => { setSearch(""); setCategory("all"); setStatus("all"); setStock("all"); setPage(1); };

  return (
    <div className="space-y-6 pb-10">
      <AdminPageHeader eyebrow="Catalog · Merchandising" title="Products" description="A server-paginated catalog with live branch stock, pricing, storefront visibility and a complete editing workspace for every product." actions={<Button variant="outline" size="sm" onClick={() => void refetch()}>Refresh catalog</Button>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Catalog products" value={isLoading ? "…" : total.toLocaleString()} icon={Package} hint="Matching current filters" />
        <AdminStat label="Departments" value={categories.length} icon={Layers3} tone="brass" hint="Active storefront categories" />
        <AdminStat label="On this page" value={isLoading ? "…" : products.length} icon={Boxes} tone="cocoa" hint={`Page ${safePage} of ${totalPages}`} />
        <AdminStat label="Page size" value={pageSize} icon={CheckCircle2} hint="Server-side pagination" />
      </div>

      <div className="grid gap-3 rounded-2xl border border-border/70 bg-card p-4 shadow-soft sm:grid-cols-2 xl:grid-cols-[minmax(280px,1fr)_220px_180px_190px]">
        <div className="relative sm:col-span-2 xl:col-span-1"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, brand, SKU or barcode…" className="pl-9" /></div>
        <Select value={category} onValueChange={(value) => { setCategory(value); setPage(1); }}><SelectTrigger><SelectValue placeholder="All categories" /></SelectTrigger><SelectContent><SelectItem value="all">All categories</SelectItem>{categories.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent></Select>
        <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All statuses</SelectItem><SelectItem value="active">Active</SelectItem><SelectItem value="inactive">Inactive</SelectItem><SelectItem value="discontinued">Discontinued</SelectItem></SelectContent></Select>
        <Select value={stock} onValueChange={(value) => { setStock(value); setPage(1); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All stock levels</SelectItem><SelectItem value="in_stock">In stock</SelectItem><SelectItem value="low_stock">Low stock</SelectItem><SelectItem value="out_of_stock">Out of stock</SelectItem></SelectContent></Select>
      </div>

      {isError && <AdminError message="The catalog could not be loaded. Check the API and your staff session." onRetry={() => void refetch()} />}
      {isLoading ? <div className="space-y-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div> : products.length === 0 ? (
        <AdminEmpty icon={Package} title="No products match" description="Try another search, category, status or stock filter." action={<Button variant="outline" onClick={resetFilters}>Reset filters</Button>} />
      ) : (
        <>
          <div className="space-y-3 lg:hidden">
            {products.map((product) => (
              <article key={product.id} className="rounded-2xl border border-border/70 bg-card p-4 shadow-soft">
                <div className="flex gap-3"><div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/60 bg-white p-1.5">{product.images[0] ? <img src={product.images[0]} alt="" className="size-full object-contain" /> : <Package className="size-6 text-muted-foreground/40" />}</div><div className="min-w-0 flex-1"><Link to={`/admin/products/${product.id}`} className="line-clamp-2 font-medium leading-snug text-foreground hover:text-primary">{product.name}</Link><p className="mt-1 truncate text-xs text-muted-foreground">{product.brand || "Unbranded"} · {product.sku}</p><div className="mt-2 flex flex-wrap gap-2"><AdminBadge tone={product.status === "active" ? "success" : "neutral"}>{product.status}</AdminBadge><AdminBadge tone={product.stock === 0 ? "danger" : product.stock <= 10 ? "warning" : "jade"}>{product.stock} in stock</AdminBadge></div></div></div>
                <div className="mt-4 flex items-center justify-between gap-3"><p className="font-display text-lg font-semibold">{formatGHS(product.price)}</p><Button asChild size="sm" variant="outline"><Link to={`/admin/products/${product.id}`}>Open product<ArrowRight className="ml-2 size-4" /></Link></Button></div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-x-auto rounded-2xl border border-border/70 bg-card shadow-soft lg:block">
            <table className="w-full min-w-[980px] text-sm">
              <thead><tr className="border-b border-border/60 bg-secondary/30 text-left text-[11px] uppercase tracking-[0.12em] text-muted-foreground"><th className="px-5 py-3.5 font-semibold">Product</th><th className="px-4 py-3.5 font-semibold">Category</th><th className="px-4 py-3.5 font-semibold">Price GH₵</th><th className="px-4 py-3.5 font-semibold">Stock</th><th className="px-4 py-3.5 font-semibold">Storefront</th><th className="px-5 py-3.5 text-right font-semibold">Actions</th></tr></thead>
              <tbody className="divide-y divide-border/60">{products.map((product) => {
                const categoryName = categories.find((c) => c.id === product.categoryId)?.name ?? product.categorySlug.replaceAll("-", " ");
                return <tr key={product.id} className="group align-middle transition-colors hover:bg-secondary/20">
                  <td className="px-5 py-3"><div className="flex items-center gap-3"><div className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl border border-border/60 bg-white p-1">{product.images[0] ? <img src={product.images[0]} alt="" className="size-full object-contain" loading="lazy" /> : <Package className="size-5 text-muted-foreground/40" />}</div><div className="min-w-0 max-w-[320px]"><Link to={`/admin/products/${product.id}`} className="block truncate font-medium text-foreground group-hover:text-primary">{product.name}</Link><p className="mt-0.5 truncate text-xs text-muted-foreground">{product.brand || "Unbranded"} · <span className="font-mono">{product.sku}</span></p></div></div></td>
                  <td className="px-4 py-3"><span className="text-xs capitalize text-muted-foreground">{categoryName}</span></td>
                  <td className="px-4 py-3"><Input aria-label={`Price for ${product.name}`} type="number" min="0" step="0.01" value={priceDraft[product.id] ?? product.price} onChange={(e) => setPriceDraft((draft) => ({ ...draft, [product.id]: e.target.value }))} className="h-8 w-28 font-mono" /></td>
                  <td className="px-4 py-3"><div className="flex items-center gap-2"><Input aria-label={`Stock for ${product.name}`} type="number" min="0" step="1" value={stockDraft[product.id] ?? product.stock} onChange={(e) => setStockDraft((draft) => ({ ...draft, [product.id]: e.target.value }))} className="h-8 w-20 font-mono" />{product.stock <= 10 && <AlertTriangle className={`size-4 ${product.stock === 0 ? "text-red-500" : "text-amber-500"}`} />}</div></td>
                  <td className="px-4 py-3"><AdminBadge tone={product.status === "active" ? "success" : "neutral"}>{product.status}</AdminBadge></td>
                  <td className="px-5 py-3"><div className="flex justify-end gap-2"><Button asChild size="sm" variant="ghost" className="h-8 px-2"><Link to={`/admin/products/${product.id}`} aria-label={`Open ${product.name}`}><ArrowRight className="size-4" /></Link></Button><Button size="sm" variant="outline" className="h-8" disabled={saving === product.id} onClick={() => void toggleStatus(product)}>{product.status === "active" ? <EyeOff className="mr-1.5 size-3.5" /> : <Eye className="mr-1.5 size-3.5" />}{product.status === "active" ? "Hide" : "Show"}</Button><Button size="sm" className="h-8" disabled={saving === product.id} onClick={() => void save(product)}>{saving === product.id ? "Saving…" : "Save"}</Button></div></td>
                </tr>;
              })}</tbody>
            </table>
          </div>

          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex items-center gap-2 text-xs text-muted-foreground"><span>Products per page</span><Select value={String(pageSize)} onValueChange={(value) => { setPageSize(Number(value)); setPage(1); }}><SelectTrigger className="h-8 w-20"><SelectValue /></SelectTrigger><SelectContent>{[12, 24, 48, 96].map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}</SelectContent></Select></div>
            <div className="min-w-0 flex-1"><AdminPagination page={safePage} totalPages={totalPages} total={total} limit={pageSize} onPageChange={setPage} disabled={isFetching} noun="products" /></div>
          </div>
        </>
      )}
    </div>
  );
}
