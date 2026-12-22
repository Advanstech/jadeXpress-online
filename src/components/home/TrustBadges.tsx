"use client";
import { Headset, Lock, RotateCcw, Truck } from "lucide-react";
import { StaggerGroup, staggerItem } from "@/components/motion/Reveal";
import { motion } from "framer-motion";
import { SITE } from "@/config/site";

const badges = [
  {
    icon: Truck,
    title: "Nationwide delivery",
    text: `Free in Ghana over GH₵${SITE.freeShippingThreshold}. Speedaf Express at home, DHL Express worldwide.`,
  },
  {
    icon: Lock,
    title: "Secure card checkout",
    text: "Pay by Visa card on Stanbic Bank Ghana's hosted page. Mobile Money appears as the bank switches wallets on.",
  },
  {
    icon: RotateCcw,
    title: "Easy returns",
    text: "Changed your mind? Return unopened items within 14 days.",
  },
  {
    icon: Headset,
    title: "Friendly support",
    text: "Real people at our Dzorwulu shop — phone, WhatsApp or email, Mon–Sat 8am–8pm.",
  },
];

export function TrustBadges() {
  return (
    <section className="border-y border-border bg-sand/50 py-12 md:py-14">
      <div className="container">
        <StaggerGroup className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {badges.map((b) => (
            <motion.div
              key={b.title}
              variants={staggerItem}
              className="flex items-start gap-4 rounded-2xl border border-border/60 bg-card/80 p-4 shadow-soft"
            >
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
                <b.icon className="size-5" />
              </span>
              <div>
                <h3 className="font-display text-base font-semibold text-foreground">
                  {b.title}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{b.text}</p>
              </div>
            </motion.div>
          ))}
        </StaggerGroup>
      </div>
    </section>
  );
}
