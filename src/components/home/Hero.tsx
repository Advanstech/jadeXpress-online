"use client";
import { Link } from "@/components/Link";
import { ArrowRight, Leaf, MapPin, ShieldCheck, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Reveal } from "@/components/motion/Reveal";
import { SITE } from "@/config/site";

// Real products already photographed in `public/products` — local assets only,
// so the hero never depends on a remote CDN.
const tiles = [
  {
    href: "/category/skincare-lotions",
    image: "/products/anua-sun-cream.png",
    label: "Daily sun care",
    tint: "hsl(148 32% 88%)",
  },
  {
    href: "/category/vitamins-minerals",
    image: "/products/21st-century-glutathione-500mg-120s-cap.png",
    label: "Brightening vitamins",
    tint: "hsl(18 52% 90%)",
  },
  {
    href: "/category/hair-care",
    image: "/products/heritage-store-organic-castor-oil-473ml.png",
    label: "Hair & body oils",
    tint: "hsl(40 58% 87%)",
  },
];

export function Hero() {
  return (
    <section className="relative overflow-hidden bg-background">
      <div className="kente-stripe h-1.5 w-full" />
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-50" />
      <div
        aria-hidden
        className="pointer-events-none absolute -right-32 top-10 size-[420px] rounded-full bg-accent/15 blur-3xl"
      />

      <div className="container relative grid items-center gap-10 py-12 md:grid-cols-[1.05fr_1fr] md:gap-8 md:py-16 lg:gap-14 lg:py-20">
        {/* Copy */}
        <div className="max-w-xl">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/15 bg-primary/[0.06] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-primary">
              <Leaf className="size-3.5 text-accent" />
              Ghana&apos;s vitamin shop &amp; beauty care
            </span>
          </Reveal>

          <Reveal delay={0.06}>
            <h1 className="mt-5 font-display text-[2.5rem] font-semibold leading-[1.03] tracking-tight text-foreground sm:text-5xl lg:text-[3.6rem]">
              Naturally vibrant,
              <br />
              <span className="italic text-primary">beautifully</span> you.
            </h1>
          </Reveal>

          <Reveal delay={0.12}>
            <p className="mt-5 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
              Genuine vitamins, clinical supplements and clean beauty —
              hand-picked at our Dzorwulu counter in Accra and delivered to
              your door across Ghana and beyond.
            </p>
          </Reveal>

          <Reveal delay={0.18}>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="w-full justify-center shadow-gold sm:w-auto">
                <Link to="/shop">
                  Shop the collection
                  <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="w-full justify-center bg-transparent sm:w-auto">
                <Link to="/category/vitamins-minerals">Explore categories</Link>
              </Button>
            </div>
          </Reveal>

          <Reveal delay={0.24}>
            <ul className="mt-9 grid gap-3 border-t border-border pt-6 text-sm text-muted-foreground sm:grid-cols-3">
              <li className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <strong className="block font-semibold text-foreground">Genuine products</strong>
                  600+ sealed essentials
                </span>
              </li>
              <li className="flex items-start gap-2">
                <Truck className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <strong className="block font-semibold text-foreground">Ghana-wide delivery</strong>
                  Free over {`GH₵${SITE.freeShippingThreshold}`}
                </span>
              </li>
              <li className="flex items-start gap-2">
                <MapPin className="mt-0.5 size-4 shrink-0 text-primary" />
                <span>
                  <strong className="block font-semibold text-foreground">Rooted in Accra</strong>
                  Dzorwulu &amp; Israel Park
                </span>
              </li>
            </ul>
          </Reveal>
        </div>

        {/* Product collage */}
        <Reveal delay={0.1} className="relative">
          <div className="relative mb-5 grid h-[340px] grid-cols-5 grid-rows-6 gap-3 sm:h-[400px] sm:gap-4 lg:h-[450px]">
            {/* Tall feature tile */}
            <Link
              to={tiles[0].href}
              className="group relative col-span-3 row-span-6 overflow-hidden rounded-[1.75rem] border border-border/60 shadow-elegant"
              style={{ backgroundColor: tiles[0].tint }}
            >
              <div className="dot-grid absolute inset-0 opacity-40" />
              <img
                src={tiles[0].image}
                alt={tiles[0].label}
                className="absolute inset-0 size-full object-contain p-5 mix-blend-multiply transition-transform duration-500 group-hover:scale-105 sm:p-7"
              />
              <span className="absolute bottom-4 left-4 rounded-full bg-card/90 px-3 py-1 text-[11px] font-semibold text-foreground shadow-soft backdrop-blur">
                {tiles[0].label}
              </span>
            </Link>

            {/* Two stacked tiles */}
            {tiles.slice(1).map((tile) => (
              <Link
                key={tile.href}
                to={tile.href}
                className="group relative col-span-2 row-span-3 overflow-hidden rounded-[1.5rem] border border-border/60 shadow-soft"
                style={{ backgroundColor: tile.tint }}
              >
                <div className="dot-grid absolute inset-0 opacity-40" />
                <img
                  src={tile.image}
                  alt={tile.label}
                  className="absolute inset-0 size-full object-contain p-3 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 rounded-full bg-card/90 px-2.5 py-0.5 text-[10px] font-semibold text-foreground shadow-soft backdrop-blur">
                  {tile.label}
                </span>
              </Link>
            ))}
          </div>

          {/* Floating assurance chip */}
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-soft">
            <div className="flex items-center gap-2.5">
              <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground">
                <Truck className="size-4" />
              </span>
              <div className="leading-tight">
                <p className="text-xs font-bold text-foreground">Free delivery over GH₵{SITE.freeShippingThreshold}</p>
                <p className="text-[11px] text-muted-foreground">Speedaf across Ghana · DHL worldwide</p>
              </div>
            </div>
            <Link
              to="/faq"
              className="hidden shrink-0 text-xs font-semibold text-primary hover:underline sm:block"
            >
              Learn more
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
