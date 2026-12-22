import { Link } from "@/components/Link";
import { ArrowRight, MessageCircle, Phone } from "lucide-react";
import { Reveal } from "@/components/motion/Reveal";
import { SITE } from "@/config/site";

const whatsappDigits = SITE.whatsapp.replace(/[^0-9]/g, "");

export function ContactBand() {
  return (
    <section className="relative overflow-hidden bg-[hsl(var(--cocoa))] text-[hsl(40_36%_92%)]">
      <div className="kente-stripe h-1.5 w-full" />
      <div className="dot-grid pointer-events-none absolute inset-0 opacity-20" />
      <div className="container relative py-14 md:py-16">
        <Reveal className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
          <div className="max-w-xl">
            <span className="eyebrow">Questions? We&apos;re here</span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              Talk to a real person at the shop
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[hsl(40_36%_92%)]/75 sm:text-base">
              Ask about a product, send a photo of what you need, or get help
              with an order — we reply during shop hours, Mon–Sat, 8am–8pm.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-accent px-6 text-sm font-bold text-accent-foreground shadow-gold transition-transform hover:-translate-y-0.5"
            >
              <MessageCircle className="size-4" />
              Chat on WhatsApp
            </a>
            <a
              href={`tel:${SITE.phone.replace(/\s/g, "")}`}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-white/20 px-5 text-sm font-semibold text-white transition-colors hover:bg-white/10"
            >
              <Phone className="size-4" />
              Call us
            </a>
            <Link
              to="/contact"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[hsl(40_36%_92%)]/80 hover:text-white"
            >
              Contact page
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
