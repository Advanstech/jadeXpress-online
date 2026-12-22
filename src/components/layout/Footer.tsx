"use client";
import { Link } from "@/components/Link";
import { Clock, Mail, MapPin, MessageCircle, Phone, CreditCard } from "lucide-react";
import { Logo } from "./Logo";
import { SITE } from "@/config/site";

const shopLinks = [
  { label: "All products", to: "/shop" },
  { label: "Vitamins & Minerals", to: "/category/vitamins-minerals" },
  { label: "Supplements & Wellness", to: "/category/supplements-wellness" },
  { label: "Beauty & Skin", to: "/category/beauty-skin" },
  { label: "Skincare & Lotions", to: "/category/skincare-lotions" },
  { label: "Herbal & Botanicals", to: "/category/herbal-botanicals" },
];

const helpLinks = [
  { label: "Track your order", to: "/track-order" },
  { label: "Wellness quiz", to: "/quiz" },
  { label: "Shipping & returns", to: "/shipping-returns" },
  { label: "FAQs", to: "/faq" },
  { label: "Manager app privacy", to: "/mobile-privacy" },
  { label: "Contact us", to: "/contact" },
];

const companyLinks = [
  { label: "Our story", to: "/about" },
  { label: "Sign in", to: "/account/login" },
  { label: "Create account", to: "/account/register" },
];

const whatsappDigits = SITE.whatsapp.replace(/[^0-9]/g, "");

export function Footer() {
  return (
    <footer className="bg-[hsl(var(--cocoa))] text-[hsl(40_36%_92%)]">
      <div className="kente-stripe h-1.5 w-full" />
      <div className="container grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
        <div>
          <Logo variant="light" />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-[hsl(40_36%_92%)]/70">
            {SITE.description}
          </p>

          <div className="mt-5 flex flex-col gap-2.5 text-sm text-[hsl(40_36%_92%)]/80">
            <a
              href={`tel:${SITE.phone.replace(/\s/g, "")}`}
              className="flex items-center gap-2 transition-colors hover:text-white"
            >
              <Phone className="size-4 text-accent" /> {SITE.phone}
            </a>
            <a
              href={`https://wa.me/${whatsappDigits}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 transition-colors hover:text-white"
            >
              <MessageCircle className="size-4 text-accent" /> WhatsApp {SITE.whatsapp}
            </a>
            <a
              href={`mailto:${SITE.email}`}
              className="flex items-center gap-2 transition-colors hover:text-white"
            >
              <Mail className="size-4 text-accent" /> {SITE.email}
            </a>
            <span className="flex items-start gap-2">
              <MapPin className="mt-0.5 size-4 shrink-0 text-accent" />
              {SITE.addressLine}, {SITE.region}
            </span>
            <span className="flex items-center gap-2">
              <Clock className="size-4 text-accent" />
              Mon–Sat · 8:00am–8:00pm
            </span>
          </div>
        </div>

        <FooterCol title="Shop" links={shopLinks} />
        <FooterCol title="Help" links={helpLinks} />

        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-white">
            Company
          </h3>
          <ul className="mt-3 space-y-2">
            {companyLinks.map((l) => (
              <li key={l.label}>
                <Link
                  to={l.to}
                  className="text-sm text-[hsl(40_36%_92%)]/75 transition-colors hover:text-white"
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-5 rounded-xl border border-white/10 bg-white/[0.06] p-3.5">
            <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-accent">
              <CreditCard className="size-4" /> Payments
            </p>
            <p className="mt-1.5 text-xs leading-relaxed text-[hsl(40_36%_92%)]/70">
              Visa cards secured by Stanbic Bank Ghana. Prices in Ghana Cedis
              (GHS). Mobile Money as the bank enables wallets.
            </p>
          </div>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container flex flex-col items-center justify-between gap-3 pb-24 pt-5 text-xs text-[hsl(40_36%_92%)]/65 sm:flex-row sm:py-5">
          <p>
            © {new Date().getFullYear()} {SITE.legalName}. All rights reserved.
          </p>
          <p>Dzorwulu &amp; Israel Park · Accra, Ghana</p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({
  title,
  links,
}: {
  title: string;
  links: { label: string; to: string }[];
}) {
  return (
    <div>
      <h3 className="font-display text-sm font-semibold uppercase tracking-[0.16em] text-white">
        {title}
      </h3>
      <ul className="mt-3 space-y-2">
        {links.map((l) => (
          <li key={l.label}>
            <Link
              to={l.to}
              className="text-sm text-[hsl(40_36%_92%)]/75 transition-colors hover:text-white"
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
