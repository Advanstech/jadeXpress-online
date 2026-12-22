"use client";
import { Clock, MapPin, MessageCircle, Navigation, Phone, Store, Truck } from "lucide-react";
import { Reveal, StaggerGroup, staggerItem } from "@/components/motion/Reveal";
import { motion } from "framer-motion";
import { SITE } from "@/config/site";

const whatsappDigits = SITE.whatsapp.replace(/[^0-9]/g, "");
const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
  SITE.addressLine + ", " + SITE.region,
)}`;

const branches = [
  {
    name: "Dzorwulu",
    note: "Flagship counter",
    address: SITE.addressLine,
    city: SITE.region,
    action: { label: "Get directions", href: mapsHref, icon: Navigation },
  },
  {
    name: "Israel Park",
    note: "Branch counter",
    address: "Israel Park, Accra",
    city: "Greater Accra, Ghana",
    action: {
      label: "Call to check stock",
      href: `tel:${SITE.phone.replace(/\s/g, "")}`,
      icon: Phone,
    },
  },
];

export function VisitUs() {
  return (
    <section className="relative overflow-hidden border-t border-border bg-sand/50 py-20 md:py-24">
      <div className="container">
        <Reveal className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <span className="eyebrow">Come say hello</span>
            <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
              Two shops in Accra, one WhatsApp away
            </h2>
            <p className="mt-4 text-muted-foreground">
              Walk in for advice from the same team that stocks the shelves — or
              send us a message before you come and we&apos;ll have your order
              ready.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
            >
              <MessageCircle className="size-4" />
              WhatsApp us
            </a>
            <a
              href={`tel:${SITE.phone.replace(/\s/g, "")}`}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-5 text-sm font-semibold text-foreground transition-colors hover:border-primary/40"
            >
              <Phone className="size-4 text-primary" />
              {SITE.phone}
            </a>
          </div>
        </Reveal>

        <StaggerGroup className="mt-10 grid gap-4 md:grid-cols-3">
          {branches.map((b) => (
            <motion.div
              key={b.name}
              variants={staggerItem}
              className="flex h-full flex-col rounded-[1.5rem] border border-border/70 bg-card p-5 shadow-soft"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                  <Store className="size-5" />
                </span>
                <span className="rounded-full bg-secondary px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-primary">
                  {b.note}
                </span>
              </div>
              <h3 className="mt-4 font-display text-xl font-semibold text-foreground">
                {b.name}
              </h3>
              <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0 text-accent" />
                <span>
                  {b.address}
                  <br />
                  {b.city}
                </span>
              </p>
              <p className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                <Clock className="size-4 shrink-0 text-accent" />
                Mon–Sat · 8:00am–8:00pm
              </p>
              <a
                href={b.action.href}
                target={b.action.href.startsWith("http") ? "_blank" : undefined}
                rel={b.action.href.startsWith("http") ? "noreferrer" : undefined}
                className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-primary hover:underline"
              >
                <b.action.icon className="size-4" />
                {b.action.label}
              </a>
            </motion.div>
          ))}

          <motion.div
            variants={staggerItem}
            className="flex h-full flex-col rounded-[1.5rem] border border-primary/15 bg-primary p-5 text-primary-foreground shadow-elegant"
          >
            <span className="grid size-11 place-items-center rounded-xl bg-primary-foreground/15 text-accent">
              <Truck className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold">
              Delivery across Ghana &amp; beyond
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-primary-foreground/80">
              Speedaf Express to every region in Ghana — free on orders over
              GH₵{SITE.freeShippingThreshold}. DHL Express for orders outside
              Ghana.
            </p>
            <p className="mt-auto pt-5 text-xs font-semibold uppercase tracking-[0.14em] text-primary-foreground/70">
              Track any order from your account
            </p>
          </motion.div>
        </StaggerGroup>
      </div>
    </section>
  );
}
