"use client";
import { Link } from "@/components/Link";
import { ArrowRight } from "lucide-react";
import type { Category } from "@/types";
import { Reveal, StaggerGroup, staggerItem } from "@/components/motion/Reveal";
import { motion } from "framer-motion";
import { getCategoryArt } from "@/lib/category-art";

interface CategoryShowcaseProps {
  categories: Category[];
}

export function CategoryShowcase({ categories }: CategoryShowcaseProps) {
  return (
    <section className="relative bg-background py-20 md:py-24">
      <div className="container">
        <Reveal className="mx-auto max-w-2xl text-center">
          <span className="eyebrow">Shop by category</span>
          <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
            Everything your routine needs
          </h2>
          <p className="mt-4 text-muted-foreground">
            From daily vitamins and gut health to barrier skincare and herbal
            teas — twelve curated shelves, each stocked with genuine products.
          </p>
        </Reveal>

        <StaggerGroup className="mt-12 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
          {categories.map((cat) => {
            const art = getCategoryArt(cat.slug);
            return (
              <motion.div key={cat.id} variants={staggerItem} className="h-full">
                <Link
                  to={`/category/${cat.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-[1.5rem] border border-border/70 bg-card shadow-soft transition-all duration-300 hover:-translate-y-1 hover:shadow-elegant"
                >
                  <div
                    className="relative flex h-36 items-center justify-center overflow-hidden sm:h-44"
                    style={{ backgroundColor: art.tint }}
                  >
                    <div className="dot-grid absolute inset-0 opacity-35" />
                    <img
                      src={art.image}
                      alt=""
                      aria-hidden="true"
                      loading="lazy"
                      className="relative z-10 h-[125%] w-auto max-w-[85%] object-contain p-3 mix-blend-multiply transition-transform duration-500 group-hover:scale-105"
                    />
                  </div>

                  <div className="flex flex-1 flex-col p-4">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.16em]"
                      style={{ color: art.ink }}
                    >
                      {art.kicker}
                    </span>
                    <h3 className="mt-1 font-display text-base font-semibold leading-snug text-foreground sm:text-lg">
                      {cat.name}
                    </h3>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                      {cat.tagline || "Curated by the JadeXpress team."}
                    </p>
                    <span className="mt-auto inline-flex items-center gap-1 pt-3 text-[11px] font-bold uppercase tracking-[0.12em] text-primary">
                      Browse
                      <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </StaggerGroup>
      </div>
    </section>
  );
}
