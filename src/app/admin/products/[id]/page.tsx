"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Boxes, ImageIcon, Package, Save, Store } from "lucide-react";
import { toast } from "sonner";
import { Link } from "@/components/Link";
import { AdminBadge, AdminError, AdminPageHeader, AdminStat } from "@/components/admin/AdminUI";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useAdminProduct, useInvalidateAdmin } from "@/hooks/useAdmin";
import { useCategories } from "@/hooks/useCategories";
import { api, decodeJwt, getTokens } from "@/lib/api";
import { formatDateTime, formatGHS } from "@/lib/format";

interface ProductForm {
  name: string;
  brand: string;
  categoryId: string;
  status: string;
  price: string;
  compareAt: string;
  shortDescription: string;
  description: string;
  ingredients: string;
  usage: string;
  imageUrl: string;
  isFeatured: boolean;
  isBestseller: boolean;
}

export default function AdminProductDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: product, isLoading, isError, refetch } = useAdminProduct(id);
  const { data: categories = [] } = useCategories();
  const invalidate = useInvalidateAdmin();
  const [form, setForm] = useState<ProductForm | null>(null);
  const [saving, setSaving] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [adjustment, setAdjustment] = useState({ direction: "in", quantity: "1", notes: "" });

  useEffect(() => {
    if (!product) return;
    setForm({
      name: product.name ?? "",
      brand: product.brand ?? "",
      categoryId: product.categoryId ?? "",
      status: product.status ?? "active",
      price: (product.sellingPricePesewas / 100).toFixed(2),
      compareAt: product.compareAtPricePesewas != null ? (product.compareAtPricePesewas / 100).toFixed(2) : "",
      shortDescription: product.shortDescription ?? "",
      description: product.description ?? "",
      ingredients: product.ingredients ?? "",
      usage: product.usageInstructions ?? "",
      imageUrl: product.images?.[0] ?? product.imageUrl ?? "",
      isFeatured: product.isFeatured ?? false,
      isBestseller: product.isBestseller ?? false,
    });
  }, [product]);

  const update = <K extends keyof ProductForm>(key: K, value: ProductForm[K]) => setForm((current) => current ? { ...current, [key]: value } : current);

  const save = async () => {
    if (!product || !form) return;
    const price = Number(form.price);
    const compareAt = form.compareAt ? Number(form.compareAt) : null;
    if (!form.name.trim() || !Number.isFinite(price) || price < 0 || (compareAt !== null && (!Number.isFinite(compareAt) || compareAt < 0))) {
      toast.error("Check the product name and pricing before saving.");
      return;
    }
    setSaving(true);
    try {
      const imageUrl = form.imageUrl.trim();
      await api.put(`inventory/products/${product.id}`, {
        name: form.name.trim(),
        brand: form.brand.trim() || null,
        categoryId: form.categoryId || null,
        status: form.status,
        sellingPricePesewas: Math.round(price * 100),
        compareAtPricePesewas: compareAt === null ? null : Math.round(compareAt * 100),
        shortDescription: form.shortDescription.trim() || null,
        description: form.description.trim() || null,
        ingredients: form.ingredients.trim() || null,
        usageInstructions: form.usage.trim() || null,
        imageUrl: imageUrl || null,
        images: imageUrl ? [imageUrl, ...(product.images ?? []).filter((image) => image !== imageUrl)] : [],
        isFeatured: form.isFeatured,
        isBestseller: form.isBestseller,
      });
      toast.success("Product saved. The storefront now uses these details.");
      await Promise.all([refetch(), invalidate()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't save this product.");
    } finally {
      setSaving(false);
    }
  };

  const adjustStock = async () => {
    if (!product) return;
    const quantity = Number(adjustment.quantity);
    if (!Number.isInteger(quantity) || quantity < 1) { toast.error("Quantity must be a whole number of at least 1."); return; }
    const tokens = getTokens();
    const storeId = tokens ? decodeJwt(tokens.accessToken)?.storeId : undefined;
    if (!storeId) { toast.error("No branch is attached to this staff session."); return; }
    setAdjusting(true);
    try {
      await api.post("inventory/adjustments", {
        productId: product.id,
        storeId,
        type: adjustment.direction === "in" ? "adjustment_in" : "adjustment_out",
        quantity,
        notes: adjustment.notes.trim() || "Manual correction from the admin product workspace",
      });
      toast.success(`Stock ${adjustment.direction === "in" ? "increased" : "reduced"} by ${quantity}. The ledger has been updated.`);
      setAdjustment({ direction: "in", quantity: "1", notes: "" });
      await Promise.all([refetch(), invalidate()]);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Couldn't adjust stock.");
    } finally {
      setAdjusting(false);
    }
  };

  if (isLoading) return <div className="space-y-5"><Skeleton className="h-28 rounded-2xl" /><div className="grid gap-5 lg:grid-cols-3"><Skeleton className="h-[540px] rounded-2xl lg:col-span-2" /><Skeleton className="h-[540px] rounded-2xl" /></div></div>;
  if (isError || !product || !form) return <div className="space-y-5"><AdminPageHeader title="Product workspace" /><AdminError message="This product could not be loaded." onRetry={() => void refetch()} /><Link to="/admin/products" className="inline-flex items-center gap-2 text-sm font-medium text-primary"><ArrowLeft className="size-4" />Back to products</Link></div>;

  return (
    <div className="space-y-6 pb-10">
      <Link to="/admin/products" className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" />All products</Link>
      <AdminPageHeader eyebrow="Catalog · Product workspace" title={product.name} description={`${product.sku} · ${product.categoryName || "Uncategorised"}${product.updatedAt ? ` · Updated ${formatDateTime(product.updatedAt)}` : ""}`} actions={<><AdminBadge tone={product.status === "active" ? "success" : "neutral"}>{product.status}</AdminBadge>{product.slug && <Button asChild variant="outline" size="sm"><Link to={`/product/${product.slug}`}>View storefront<ArrowUpRight className="ml-2 size-4" /></Link></Button>}</>} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <AdminStat label="Selling price" value={formatGHS(product.sellingPricePesewas / 100)} icon={Store} hint="Online and branch price" />
        <AdminStat label="Available stock" value={product.quantity ?? 0} icon={Boxes} tone={product.quantity === 0 ? "clay" : "jade"} hint={`Reorder at ${product.reorderPoint ?? 5} units`} />
        <AdminStat label="Product type" value={<span className="capitalize">{product.type?.replaceAll("_", " ") || "Supplement"}</span>} icon={Package} tone="brass" hint={`${product.packSize ?? 1} ${product.unit ?? "piece"} per pack`} />
        <AdminStat label="Merchandising" value={product.isFeatured ? "Featured" : product.isBestseller ? "Bestseller" : "Standard"} icon={ImageIcon} tone="cocoa" hint="Homepage placement" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="min-w-0 rounded-2xl border border-border/70 bg-card shadow-soft">
          <div className="border-b border-border/60 px-5 py-4"><h2 className="font-display text-lg font-semibold">Storefront content & pricing</h2><p className="text-xs text-muted-foreground">Changes save directly to the shared product catalog.</p></div>
          <div className="space-y-5 p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2"><Label htmlFor="product-name">Product name</Label><Input id="product-name" value={form.name} onChange={(e) => update("name", e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="product-brand">Brand</Label><Input id="product-brand" value={form.brand} onChange={(e) => update("brand", e.target.value)} placeholder="e.g. NOW Foods" /></div>
              <div className="space-y-1.5"><Label>Category</Label><Select value={form.categoryId || "none"} onValueChange={(value) => update("categoryId", value === "none" ? "" : value)}><SelectTrigger><SelectValue placeholder="Choose category" /></SelectTrigger><SelectContent><SelectItem value="none">Uncategorised</SelectItem>{categories.map((category) => <SelectItem key={category.id} value={category.id}>{category.name}</SelectItem>)}</SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="product-price">Selling price (GH₵)</Label><Input id="product-price" type="number" min="0" step="0.01" value={form.price} onChange={(e) => update("price", e.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="product-compare">Compare-at price (GH₵)</Label><Input id="product-compare" type="number" min="0" step="0.01" value={form.compareAt} onChange={(e) => update("compareAt", e.target.value)} placeholder="Optional" /></div>
              <div className="space-y-1.5"><Label>Storefront status</Label><Select value={form.status} onValueChange={(value) => update("status", value)}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="active">Active — visible</SelectItem><SelectItem value="inactive">Inactive — hidden</SelectItem><SelectItem value="discontinued">Discontinued</SelectItem></SelectContent></Select></div>
              <div className="space-y-1.5"><Label htmlFor="product-image">Primary image URL</Label><Input id="product-image" value={form.imageUrl} onChange={(e) => update("imageUrl", e.target.value)} placeholder="/products/image.png or https://…" /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="product-short">Short description</Label><Textarea id="product-short" rows={2} maxLength={500} value={form.shortDescription} onChange={(e) => update("shortDescription", e.target.value)} placeholder="One clear sentence for product cards and search results." /></div>
            <div className="space-y-1.5"><Label htmlFor="product-description">Full description</Label><Textarea id="product-description" rows={6} value={form.description} onChange={(e) => update("description", e.target.value)} /></div>
            <div className="grid gap-4 md:grid-cols-2"><div className="space-y-1.5"><Label htmlFor="product-ingredients">Ingredients</Label><Textarea id="product-ingredients" rows={4} value={form.ingredients} onChange={(e) => update("ingredients", e.target.value)} /></div><div className="space-y-1.5"><Label htmlFor="product-usage">Usage instructions</Label><Textarea id="product-usage" rows={4} value={form.usage} onChange={(e) => update("usage", e.target.value)} /></div></div>
            <div className="flex flex-col gap-4 rounded-xl border border-border/60 bg-secondary/20 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium">Homepage merchandising</p><p className="text-xs text-muted-foreground">Feature this product or mark it as a bestseller.</p></div><div className="flex flex-wrap gap-5"><label className="flex items-center gap-2 text-sm"><Switch checked={form.isFeatured} onCheckedChange={(value) => update("isFeatured", value)} />Featured</label><label className="flex items-center gap-2 text-sm"><Switch checked={form.isBestseller} onCheckedChange={(value) => update("isBestseller", value)} />Bestseller</label></div></div>
            <div className="flex justify-end border-t border-border/60 pt-4"><Button onClick={() => void save()} disabled={saving} className="w-full shadow-gold sm:w-auto"><Save className="mr-2 size-4" />{saving ? "Saving…" : "Save product changes"}</Button></div>
          </div>
        </section>

        <aside className="min-w-0 space-y-5">
          <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-soft"><div className="grid aspect-square place-items-center overflow-hidden rounded-2xl border border-border/60 bg-white p-6">{form.imageUrl ? <img src={form.imageUrl} alt={product.name} className="size-full object-contain" /> : <div className="text-center text-muted-foreground"><Package className="mx-auto size-12 opacity-30" /><p className="mt-3 text-sm">No product image</p></div>}</div><p className="mt-3 text-center text-xs text-muted-foreground">Preview of the primary storefront image</p></section>

          <section className="rounded-2xl border border-primary/20 bg-primary/5 p-5 shadow-soft"><div className="flex items-center gap-2"><Boxes className="size-5 text-primary" /><h2 className="font-display text-lg font-semibold">Ledger stock adjustment</h2></div><p className="mt-1 text-xs leading-relaxed text-muted-foreground">Creates a stock movement with your staff identity. Use a physical count or receiving note — never overwrite the ledger silently.</p><div className="mt-4 grid grid-cols-2 gap-3"><Select value={adjustment.direction} onValueChange={(value) => setAdjustment((a) => ({ ...a, direction: value }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="in">Add stock</SelectItem><SelectItem value="out">Remove stock</SelectItem></SelectContent></Select><Input aria-label="Adjustment quantity" type="number" min="1" step="1" value={adjustment.quantity} onChange={(e) => setAdjustment((a) => ({ ...a, quantity: e.target.value }))} /></div><Textarea className="mt-3" rows={3} value={adjustment.notes} onChange={(e) => setAdjustment((a) => ({ ...a, notes: e.target.value }))} placeholder="Reason, e.g. Cycle count 22 Dec" /><Button className="mt-3 w-full" variant="outline" disabled={adjusting} onClick={() => void adjustStock()}>{adjusting ? "Recording…" : "Record stock movement"}</Button></section>

          <section className="rounded-2xl border border-border/70 bg-card p-5 text-sm shadow-soft"><h2 className="font-display text-lg font-semibold">Catalog identity</h2><dl className="mt-4 space-y-3"><div><dt className="text-xs uppercase tracking-wider text-muted-foreground">SKU</dt><dd className="mt-0.5 break-all font-mono text-xs">{product.sku}</dd></div><div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Product ID</dt><dd className="mt-0.5 break-all font-mono text-xs">{product.id}</dd></div><div><dt className="text-xs uppercase tracking-wider text-muted-foreground">Storefront slug</dt><dd className="mt-0.5 break-all text-xs">{product.slug || "No slug assigned"}</dd></div></dl></section>
        </aside>
      </div>
    </div>
  );
}
