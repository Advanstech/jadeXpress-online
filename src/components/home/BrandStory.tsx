import { Leaf, MapPin, ShieldCheck, Sprout } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";

// Local product photos (white background, blended onto tinted tiles) so the
// story panel never depends on a remote CDN.
const collage = [
  {
    image: "/products/palmers-tahitian-vanilla-body-cream-250g.png",
    tint: "#F3E6D0",
    label: "Body care",
    tall: true,
  },
  {
    image: "/products/traditional-medicinals-organic-roasted-dandelion-root-tea-16tb.png",
    tint: "#E4EDDA",
    label: "Herbal teas",
    tall: false,
  },
  {
    image: "/products/now-kids-berry-dophilus-chewables-60s.png",
    tint: "#FBE6DA",
    label: "Family health",
    tall: false,
  },
];

const pillars = [
  {
    icon: Sprout,
    title: "Rooted in Accra",
    text: "Two neighbourhood shops — Dzorwulu and Israel Park — where you can see and compare products in person.",
  },
  {
    icon: ShieldCheck,
    title: "Sealed & genuine",
    text: "Every item is sourced sealed and checked at the counter before it is packed and sent to you.",
  },
  {
    icon: Leaf,
    title: "Care, end to end",
    text: "Speedaf Express across Ghana and DHL Express worldwide — with tracking from shelf to door.",
  },
];

export function BrandStory() {
  return (
    <section className="relative overflow-hidden bg-background py-20 md:py-28">
      <div className="container grid items-center gap-12 lg:grid-cols-2">
        <Reveal>
          <div className="relative">
            <div className="relative overflow-hidden rounded-[2rem] border border-border/70 bg-secondary p-4 shadow-elegant sm:p-6">
              <div className="kente-stripe absolute inset-x-0 top-0 h-1.5" />
              <div className="dot-grid absolute inset-0 opacity-40" />
              <div className="relative grid h-[360px] grid-cols-2 grid-rows-2 gap-3 pt-2 sm:h-[420px] sm:gap-4">
                {collage.map((tile) => (
                  <div
                    key={tile.label}
                    className={`group relative overflow-hidden rounded-[1.25rem] border border-white/50 ${
                      tile.tall ? "row-span-2" : ""
                    }`}
                    style={{ backgroundColor: tile.tint }}
                  >
                    <div className="dot-grid absolute inset-0 opacity-30" />
                    <img
                      src={tile.image}
                      alt={tile.label}
                      loading="lazy"
                      className="absolute inset-0 size-full object-contain p-3 mix-blend-multiply transition-transform duration-500 group-hover:scale-105 sm:p-5"
                    />
                    <span className="absolute bottom-3 left-3 rounded-full bg-card/90 px-2.5 py-0.5 text-[10px] font-semibold text-foreground shadow-soft backdrop-blur">
                      {tile.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="absolute -bottom-6 -right-4 hidden rounded-2xl border border-border bg-card p-4 shadow-elegant sm:block">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <MapPin className="size-5" />
                </span>
                <div>
                  <p className="font-display text-lg font-semibold leading-tight text-foreground">
                    Dzorwulu &amp; Israel Park
                  </p>
                  <p className="text-xs text-muted-foreground">
                    The Vitamin Shop &amp; Beauty Care · Accra
                  </p>
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <div>
          <Reveal>
            <span className="eyebrow">Our story</span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Wellness, the JadeXpress way
            </h2>
            <p className="mt-5 text-muted-foreground">
              JadeXpress began in our Accra shops — a neighbourhood vitamin and
              beauty care counter loved for honest advice. Today we bring that
              same warmth and expertise online, so the wellness you trust is
              always within reach.
            </p>
          </Reveal>

          <div className="mt-8 grid gap-5">
            {pillars.map((p, i) => (
              <Reveal key={p.title} delay={i * 0.08}>
                <div className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                    <p.icon className="size-5" />
                  </span>
                  <div>
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {p.title}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {p.text}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
