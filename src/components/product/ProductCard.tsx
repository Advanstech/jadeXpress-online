"use client";

import { Link } from "@/components/Link";
import { Heart, ShoppingBag, PackageOpen } from "lucide-react";
import type { Product } from "@/types";
import { useCart } from "@/context/CartContext";
import { useWishlist } from "@/hooks/useWishlist";
import { useAuth } from "@/context/AuthContext";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StarRating } from "./StarRating";
import { PriceTag } from "./PriceTag";
import { getCategoryArt } from "@/lib/category-art";

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { addItem } = useCart();
  const { isWishlisted, toggle } = useWishlist();
  const { user } = useAuth();
  const outOfStock = product.stock <= 0;
  const lowStock = product.stock > 0 && product.stock < 10;
  const image = product.images?.[0] || "";
  const productHref = product.slug ? `/product/${product.slug}` : `/product/${product.id}`;
  const art = getCategoryArt(product.categorySlug);

  // Show the real brand when the catalogue has one; otherwise name the shelf
  // rather than pretending the house label made the product.
  const brandLine = product.brand
    ? product.brand
    : String(product.categorySlug || "Wellness").replace(/-/g, " ");

  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-elegant">
      <Link
        to={productHref}
        className="relative flex aspect-square w-full items-center justify-center overflow-hidden"
        style={{ backgroundColor: art.tint }}
      >
        <div className="dot-grid pointer-events-none absolute inset-0 opacity-30" />

        {image ? (
          <img
            src={image}
            alt={product.name}
            crossOrigin="anonymous"
            loading="lazy"
            className="relative z-10 size-full object-contain p-5 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="relative z-10 flex size-full items-center justify-center text-primary/25">
            <PackageOpen className="size-12" />
          </div>
        )}

        {product.isBestseller && (
          <Badge className="absolute left-2.5 top-2.5 z-20 bg-accent text-[10px] text-accent-foreground shadow-xs hover:bg-accent">
            Bestseller
          </Badge>
        )}

        {outOfStock ? (
          <span className="absolute bottom-2.5 left-2.5 z-20 rounded-full bg-card/90 px-2.5 py-0.5 text-[10px] font-bold text-destructive shadow-soft backdrop-blur">
            Out of stock
          </span>
        ) : lowStock ? (
          <span className="absolute bottom-2.5 left-2.5 z-20 rounded-full bg-card/90 px-2.5 py-0.5 text-[10px] font-bold text-[hsl(var(--clay))] shadow-soft backdrop-blur">
            Only a few left
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5 sm:p-4">
        <span className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-muted-foreground">
          {brandLine}
        </span>

        <Link
          to={productHref}
          className="line-clamp-2 font-display text-[14.5px] font-semibold leading-snug text-foreground transition-colors hover:text-primary sm:text-base"
        >
          {product.name}
        </Link>

        {product.reviewCount > 0 ? (
          <StarRating rating={product.rating} count={product.reviewCount} size={13} />
        ) : (
          <span className="text-[11px] text-muted-foreground/80">
            {product.dosageForm || product.strength || "Genuine & sealed"}
          </span>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-2">
          <PriceTag price={product.price} compareAtPrice={product.compareAtPrice} />
          <Button
            size="icon"
            className="size-9 shrink-0 rounded-full shadow-gold transition-transform hover:scale-105"
            disabled={outOfStock}
            onClick={() => addItem(product)}
            aria-label={`Add ${product.name} to cart`}
          >
            <ShoppingBag className="size-4" />
          </Button>
        </div>
      </div>

      {user && (
        <button
          type="button"
          onClick={() => toggle(product.id)}
          className="absolute right-2.5 top-2.5 z-30 grid size-8 place-items-center rounded-full bg-card/85 text-foreground shadow-soft backdrop-blur transition-colors hover:text-primary"
          aria-label="Toggle wishlist"
        >
          <Heart
            className={cn(
              "size-4",
              isWishlisted(product.id) && "fill-destructive text-destructive",
            )}
          />
        </button>
      )}
    </div>
  );
}
