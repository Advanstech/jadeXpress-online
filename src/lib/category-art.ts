// Category art direction for the storefront.
//
// Each collection is depicted with one real product photo from our own
// catalogue (`/products/*.png`) laid over a warm Ghanaian palette, instead of
// the old AI scenes with invented brand names. Product photos are shot on
// white, so tiles rely on `mix-blend-multiply` to let the tint show through.
//
// Tints lean on the JadeXpress palette: jade, brass, cream, clay and cocoa.

export interface CategoryArt {
  /** Real product photo used to depict the collection. */
  image: string;
  /** Soft tile background (hex). */
  tint: string;
  /** Strong accent ink for labels on the tint (hex). */
  ink: string;
  /** Short curation label shown above the category name. */
  kicker: string;
}

export const CATEGORY_ART: Record<string, CategoryArt> = {
  "vitamins-minerals": {
    image: "/products/21st-century-d3-k2-5000iu-100mcg-120c.png",
    tint: "#F6E7C3",
    ink: "#7C5312",
    kicker: "Daily essentials",
  },
  "supplements-wellness": {
    image: "/products/21st-full-fuel-creatine-1lb-powder.png",
    tint: "#DFEDE3",
    ink: "#1E5A41",
    kicker: "Everyday performance",
  },
  "beauty-skin": {
    image: "/products/la-roche-posay-cicaplast-baume-b5-plus-40ml.png",
    tint: "#F7E1D6",
    ink: "#94452A",
    kicker: "Barrier & glow",
  },
  "skincare-lotions": {
    image: "/products/palmers-tahitian-vanilla-body-cream-250g.png",
    tint: "#F3E6D0",
    ink: "#755326",
    kicker: "Nourish & soothe",
  },
  "herbal-botanicals": {
    image: "/products/traditional-medicinals-organic-roasted-dandelion-root-tea-16tb.png",
    tint: "#E4EDDA",
    ink: "#3D5F30",
    kicker: "Rooted in tradition",
  },
  "digestive-health": {
    image: "/products/now-psyllium-husk-powder-340g.png",
    tint: "#F2E4CB",
    ink: "#855616",
    kicker: "Gut & digestion",
  },
  "immune-support": {
    image: "/products/now-foods-odorless-garlic-100s.png",
    tint: "#F6E0C9",
    ink: "#A1521A",
    kicker: "Defend daily",
  },
  "omega-fish-oils": {
    image: "/products/21st-century-fish-oil-1200mg-90s.png",
    tint: "#DCEBEA",
    ink: "#205E5C",
    kicker: "Heart & brain",
  },
  "protein-sports": {
    image: "/products/neocell-collagen.png",
    tint: "#EEE1D3",
    ink: "#6B4122",
    kicker: "Strength & repair",
  },
  "hair-care": {
    image: "/products/sulfur-8-treatment-cream-200ml.png",
    tint: "#F0E2D5",
    ink: "#744E2B",
    kicker: "Scalp & strands",
  },
  "weight-management": {
    image: "/products/21st-century-herbal-slimming-tea-24s.png",
    tint: "#E8EEDA",
    ink: "#486326",
    kicker: "Balance & cleanse",
  },
  "childrens-health": {
    image: "/products/now-kids-berry-dophilus-chewables-60s.png",
    tint: "#FBE6DA",
    ink: "#AC573A",
    kicker: "For little ones",
  },
};

const FALLBACK_ART: CategoryArt = {
  image: "/products/21st-century-d3-k2-5000iu-100mcg-120c.png",
  tint: "#F3E9D8",
  ink: "#6B4A20",
  kicker: "JadeXpress shelf",
};

export function getCategoryArt(slug?: string | null): CategoryArt {
  if (!slug) return FALLBACK_ART;
  return CATEGORY_ART[slug] ?? FALLBACK_ART;
}

/**
 * Ordered list of collections — mirrors `sort_order` in the database, so the
 * header, mobile menu and footer stay stable while the API is loading (and
 * even if the API is unreachable).
 */
export const CATEGORY_FALLBACK: { slug: string; name: string }[] = [
  { slug: "beauty-skin", name: "Beauty & Skin" },
  { slug: "childrens-health", name: "Children's Health" },
  { slug: "digestive-health", name: "Digestive Health" },
  { slug: "hair-care", name: "Hair Care" },
  { slug: "herbal-botanicals", name: "Herbal & Botanicals" },
  { slug: "immune-support", name: "Immune Support" },
  { slug: "omega-fish-oils", name: "Omega & Fish Oils" },
  { slug: "protein-sports", name: "Protein & Sports" },
  { slug: "skincare-lotions", name: "Skincare & Lotions" },
  { slug: "supplements-wellness", name: "Supplements & Wellness" },
  { slug: "vitamins-minerals", name: "Vitamins & Minerals" },
  { slug: "weight-management", name: "Weight Management" },
];
