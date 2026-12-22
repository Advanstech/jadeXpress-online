"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "@/hooks/useNavigate";
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  CreditCard,
  Loader2,
  Lock,
  ShoppingBag,
  Smartphone,
  Store,
  Truck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { useAddresses, useAddressMutations } from "@/hooks/useAddresses";
import { useLocalDeliveryContact } from "@/hooks/useLocalDeliveryContact";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Reveal } from "@/components/motion/Reveal";
import { Link } from "@/components/Link";
import { Skeleton } from "@/components/ui/skeleton";
import { AddressAutocomplete } from "@/components/AddressAutocomplete";
import { api, ApiError } from "@/lib/api";
import { type ApiOrder } from "@/hooks/useOrders";
import { getCourierQuote, type CourierQuote } from "@/lib/couriers";
import { formatGHS } from "@/lib/format";
import { SITE, GHANA_REGIONS } from "@/config/site";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

type PaymentMethod =
  | "mtn_momo"
  | "vodafone_cash"
  | "airteltigo"
  | "card"
  | "cash";

// Only rails that actually collect money are listed. A "bank transfer" option
// was removed rather than silently opening the card page — it needs a real
// deposit-verification flow (and the owner's account details) before it can
// promise a transfer reference.
// Card is the default: the Stanbic outlet currently advertises VISA only, so
// starting on a wallet would flicker to card once payment-methods responds.
// Cash on delivery is always available (optional) — it never touches the bank
// page, the order is confirmed immediately and staff record the cash on arrival.
const paymentMethods: {
  value: PaymentMethod;
  label: string;
  hint: string;
  icon: typeof Smartphone;
  wide?: boolean;
}[] = [
  { value: "mtn_momo", label: "MTN MoMo", hint: "MTN wallet", icon: Smartphone },
  { value: "vodafone_cash", label: "Telecel Cash", hint: "Telecel wallet", icon: Smartphone },
  { value: "airteltigo", label: "AT Money", hint: "AT wallet", icon: Smartphone },
  { value: "card", label: "Debit / credit card", hint: "Visa debit / credit card", icon: CreditCard },
  {
    value: "cash",
    label: "Cash on delivery",
    hint: "Pay the courier when your order arrives",
    icon: Banknote,
    wide: true,
  },
];

interface FormState {
  recipientName: string;
  phone: string;
  email: string;
  country: string;
  region: string;
  city: string;
  street: string;
  digitalAddress: string;
  deliveryBranch: string;
}

interface BranchOption {
  id: string;
  code: string;
  name: string;
  address: string | null;
  city: string;
  phone: string | null;
}

export default function Checkout() {
  const navigate = useNavigate();
  const { items, subtotal, hydrated: cartHydrated } = useCart();
  const { user, profile, loading: authLoading, updateProfile } = useAuth();
  const isStaff = user?.type === "staff";
  const { data: addresses, isLoading: addressesLoading } = useAddresses();
  const { insert: saveAddressRow, update: updateAddressRow } = useAddressMutations();
  const { contact: localContact, saveContact } = useLocalDeliveryContact(
    isStaff ? user?.id : undefined,
  );

  const [form, setForm] = useState<FormState>({
    recipientName: "",
    phone: "",
    email: "",
    country: "Ghana",
    region: "Greater Accra",
    city: "",
    street: "",
    digitalAddress: "",
    deliveryBranch: "",
  });
  const [branches, setBranches] = useState<BranchOption[]>([]);
  const [placing, setPlacing] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [saveAddress, setSaveAddress] = useState(true);

  const [quote, setQuote] = useState<CourierQuote | null>(null);

  // Payment
  const [method, setMethod] = useState<PaymentMethod>("card");
  // What the bank outlet can actually take. null = not observed yet, keep the
  // full list; false = the pay page genuinely has no wallet option, so the
  // customer must not be sent down that path.
  const [rail, setRail] = useState<{
    mobileMoneyAvailable: boolean | null;
    cardSchemes: string[];
  }>({ mobileMoneyAvailable: null, cardSchemes: [] });
  const [momoPhone, setMomoPhone] = useState("");
  // Confirmation gate — nothing is ordered or charged before the customer
  // has seen the contact + delivery details back once.
  const [reviewOpen, setReviewOpen] = useState(false);
  // Which saved address the form is currently mirroring (null = new address).
  const [savedAddressId, setSavedAddressId] = useState<string | null>(null);
  // Latest selected address id — refs avoid stale closures during debounced saves.
  const savedAddressIdRef = useRef<string | null>(null);
  // Snapshot of the last details persisted, so autosave never loops.
  const persistedRef = useRef<string | null>(null);
  // Whether the shopper has edited the contact fields directly.
  const contactTouchedRef = useRef(false);
  // The browser is navigating to the bank page — the overlay must stay up until
  // the new document actually loads.
  const [redirecting, setRedirecting] = useState(false);
  // Escape hatch if a blocker keeps the redirect from leaving the page.
  const [paymentUrl, setPaymentUrl] = useState<string | null>(null);
  // Set when the bank's pay page hands the shopper back after a cancel
  // (`?payment=cancelled&order=…`), so an abandoned payment never looks like
  // a successful order. Read from the URL on mount only — no SSR mismatch.
  const [cancelledOrder, setCancelledOrder] = useState<string | null>(null);

  const defaultAddr = addresses?.find((a) => a.isDefault) ?? addresses?.[0];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("payment") === "cancelled") {
      setCancelledOrder(params.get("order") ?? "");
    }
  }, []);

  useEffect(() => {
    if (!user && !profile) return;
    const savedName = isStaff ? localContact?.recipientName?.trim() : "";
    const savedPhone = isStaff ? localContact?.phone?.trim() : "";
    const preferSaved = !contactTouchedRef.current;
    setForm((f) => {
      const profileName = profile?.full_name ?? "";
      const profilePhone = profile?.phone ?? "";
      return {
        ...f,
        email: f.email || user?.email || "",
        recipientName: preferSaved
          ? savedName || f.recipientName || profileName
          : f.recipientName || savedName || profileName,
        phone: preferSaved
          ? savedPhone || f.phone || profilePhone
          : f.phone || savedPhone || profilePhone,
      };
    });
    setMomoPhone((prev) => prev || savedPhone || profile?.phone || "");
  }, [user, profile, isStaff, localContact]);

  useEffect(() => {
    if (!defaultAddr) return;
    setForm((f) => {
      // Never overwrite something they have already started typing — a non-empty
      // street means this is their own address, not a blank form.
      if (f.street.trim()) return f;
      return {
        ...f,
        recipientName: f.recipientName || defaultAddr.recipientName,
        phone: f.phone || defaultAddr.phone,
        country: defaultAddr.country || f.country,
        region: defaultAddr.region || f.region,
        city: defaultAddr.city || f.city,
        street: defaultAddr.street,
        digitalAddress: defaultAddr.digitalAddress ?? "",
      };
    });
    if (!savedAddressIdRef.current) {
      savedAddressIdRef.current = defaultAddr.id;
      setSavedAddressId(defaultAddr.id);
    }
    setSaveAddress(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultAddr?.id]);

  // Courier quote (Speedaf / DHL) for the delivery estimate.
  useEffect(() => {
    let active = true;
    getCourierQuote(form.country, subtotal).then((q) => {
      if (active) setQuote(q);
    });
    return () => {
      active = false;
    };
  }, [form.country, subtotal]);

  // Delivery branches — public list of active stores (Dzorwulu, Israel Park…).
  useEffect(() => {
    api
      .get<BranchOption[]>("storefront/branches")
      .then((list) => {
        if (Array.isArray(list)) {
          setBranches(list);
          setForm((f) =>
            f.deliveryBranch || list.length === 1
              ? { ...f, deliveryBranch: f.deliveryBranch || list[0].name }
              : f,
          );
        }
      })
      .catch(() => setBranches([]));
  }, []);

  const shipping = quote?.fee ?? (form.country.toLowerCase().includes("ghana")
    ? subtotal >= SITE.freeShippingThreshold ? 0 : SITE.shippingFeeGhana
    : SITE.shippingFeeInternational);
  const total = subtotal + shipping;
  const isGhana = form.country.toLowerCase().includes("ghana");

  const set = (patch: Partial<FormState>) => setForm((f) => ({ ...f, ...patch }));

  const pickAddress = (id: string) => {
    const a = addresses?.find((x) => x.id === id);
    if (!a) return;
    contactTouchedRef.current = true;
    set({
      recipientName: a.recipientName,
      phone: a.phone,
      country: a.country,
      region: a.region,
      city: a.city,
      street: a.street,
      digitalAddress: a.digitalAddress ?? "",
    });
    savedAddressIdRef.current = a.id;
    setSavedAddressId(a.id);
    setSaveAddress(true);
  };

  /**
   * Persist the shopper's contact + delivery address on first entry so the
   * next checkout is pre-filled even if this one is abandoned before paying.
   * Customers write to their profile + address book; staff keep the delivery
   * contact/addresses on this device (their POS profile stays read-only).
   * Never blocks ordering — failures retry on the next edit/review.
   */
  const persistCheckoutDetails = useCallback(async () => {
    if (!user) return false;
    const addr = {
      recipientName: form.recipientName.trim(),
      phone: form.phone.trim(),
      country: form.country.trim() || "Ghana",
      region: form.region.trim(),
      city: form.city.trim(),
      street: form.street.trim(),
      digitalAddress: form.digitalAddress.trim() || null,
    };
    if (!addr.recipientName || !addr.phone || !addr.city || !addr.street) {
      return false;
    }

    const key = JSON.stringify({
      addr,
      saveAddress,
      addressIdBefore: savedAddressIdRef.current,
    });
    if (persistedRef.current === key) return true;

    let ok = true;

    if (isStaff) {
      saveContact({ recipientName: addr.recipientName, phone: addr.phone });
    } else {
      const profileName = (profile?.full_name ?? "").trim();
      const profilePhone = (profile?.phone ?? "").trim();
      const nextName =
        (contactTouchedRef.current || !profileName) &&
        profileName !== addr.recipientName
          ? addr.recipientName
          : undefined;
      const nextPhone =
        (contactTouchedRef.current || !profilePhone) &&
        profilePhone !== addr.phone
          ? addr.phone
          : undefined;
      if (nextName !== undefined || nextPhone !== undefined) {
        const { error } = await updateProfile({
          ...(nextName !== undefined ? { full_name: nextName } : {}),
          ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
        });
        if (error) ok = false;
      }
    }

    if (saveAddress) {
      try {
        let targetId = savedAddressIdRef.current;
        if (!targetId) {
          const duplicate = (addresses ?? []).find(
            (a) =>
              a.street.trim().toLowerCase() === addr.street.toLowerCase() &&
              a.city.trim().toLowerCase() === addr.city.toLowerCase() &&
              a.region.trim().toLowerCase() === addr.region.toLowerCase(),
          );
          if (duplicate) {
            targetId = duplicate.id;
            savedAddressIdRef.current = duplicate.id;
            setSavedAddressId(duplicate.id);
          }
        }
        if (targetId) {
          const current = (addresses ?? []).find((a) => a.id === targetId);
          const dirty =
            !current ||
            current.recipientName !== addr.recipientName ||
            current.phone !== addr.phone ||
            current.country !== addr.country ||
            current.region !== addr.region ||
            current.city !== addr.city ||
            current.street !== addr.street ||
            (current.digitalAddress ?? "") !== (addr.digitalAddress ?? "");
          if (dirty) {
            await updateAddressRow(targetId, {
              recipientName: addr.recipientName,
              phone: addr.phone,
              country: addr.country,
              region: addr.region,
              city: addr.city,
              street: addr.street,
              digitalAddress: addr.digitalAddress,
            });
          }
        } else {
          const created = await saveAddressRow({
            label: "Delivery",
            recipientName: addr.recipientName,
            phone: addr.phone,
            country: addr.country,
            region: addr.region,
            city: addr.city,
            street: addr.street,
            digitalAddress: addr.digitalAddress,
            isDefault: (addresses?.length ?? 0) === 0,
          });
          if (created?.id) {
            savedAddressIdRef.current = created.id;
            setSavedAddressId(created.id);
          }
        }
      } catch {
        /* non-blocking — the order must still go through; retried on next edit/review */
        ok = false;
      }
    }

    if (ok) {
      persistedRef.current = JSON.stringify({
        addr,
        saveAddress,
        addressIdBefore: savedAddressIdRef.current,
      });
    }
    return ok;
  }, [
    user,
    form,
    saveAddress,
    isStaff,
    saveContact,
    profile,
    updateProfile,
    addresses,
    saveAddressRow,
    updateAddressRow,
  ]);

  // Debounced first-entry save: once contact + address are complete, store
  // them without waiting for an order or payment attempt.
  useEffect(() => {
    if (!user) return;
    if (
      !form.recipientName.trim() ||
      !form.phone.trim() ||
      !form.city.trim() ||
      !form.street.trim()
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void persistCheckoutDetails();
    }, 800);
    return () => window.clearTimeout(timer);
  }, [user, form, saveAddress, persistCheckoutDetails]);

  const validate = () => {
    if (items.length === 0) {
      toast.error("Your cart is empty.");
      return false;
    }
    if (!form.recipientName.trim() || !form.phone.trim() || !form.email.trim()) {
      toast.error("Please complete your name, phone and email.");
      return false;
    }
    if (!form.city.trim() || !form.street.trim()) {
      toast.error("Please enter your delivery address.");
      return false;
    }
    if (isGhana && branches.length > 0 && !form.deliveryBranch) {
      toast.error("Please choose the branch to deliver from.");
      return false;
    }
    if (method === "mtn_momo" || method === "vodafone_cash" || method === "airteltigo") {
      if (!momoPhone.trim()) {
        toast.error("Enter the mobile money phone number.");
        return false;
      }
    }
    return true;
  };

  const placeOrder = async () => {
    if (!validate()) return;
    setPlacing(true);
    try {
      const shippingAddress = {
        recipientName: form.recipientName.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        country: form.country.trim(),
        region: form.region.trim(),
        city: form.city.trim(),
        street: form.street.trim(),
        digitalAddress: form.digitalAddress.trim() || null,
        deliveryBranch: form.deliveryBranch || null,
        courier: quote
          ? {
              provider: quote.provider,
              service: quote.service,
              eta: quote.eta,
              trackingNumber: quote.trackingNumber,
            }
          : null,
      };

      // Every online tender is collected on the Stanbic/N-Genius hosted page:
      // cards (Visa/Mastercard) and Mobile Money (MTN/Telecel/AT). The wallet
      // choice and the PIN prompt happen on the bank's page — never here.
      // Cash on delivery skips the bank entirely: no gateway, no redirect.
      const isCashOrder = method === "cash";
      const paymentGateway = "ngenius";
      const channel: "card" | "momo" = method === "card" ? "card" : "momo";
      const network =
        method === "mtn_momo" ? "MTN" : method === "vodafone_cash" ? "Telecel" : "AT";

      const payload = {
        email: shippingAddress.email,
        items: items.map((i) => ({
          productId: i.productId,
          name: i.name,
          price: Math.round(i.price * 100),
          quantity: i.quantity,
          image: i.image || null,
        })),
        shippingFeePesewas: Math.round(shipping * 100),
        shippingAddress,
        ...(isCashOrder
          ? { paymentMethod: "cash" as const }
          : { paymentGateway }),
        notes: `Payment method: ${method}`,
      };

      // Save contact + address before reserving stock / opening the bank page,
      // so an abandoned payment still leaves details ready for next checkout.
      await persistCheckoutDetails();

      const order = await api.post<ApiOrder>("storefront/orders", payload);
      const { orderNumber, id } = order;

      sessionStorage.setItem(
        "jadexpress_last_order",
        JSON.stringify({ orderNumber, email: shippingAddress.email, orderId: id }),
      );

      if (isCashOrder) {
        // Cash on delivery: the order is confirmed — no bank page to open.
        // The success page clears the cart and shows the pay-on-delivery note.
        sessionStorage.removeItem("jadexpress_pending_payment");
        navigate(`/checkout/success/${orderNumber}`);
        return;
      }

      if (paymentGateway === "ngenius") {
        setProcessing(true);
        const { paymentUrl } = await api.post<{ paymentUrl: string }>(
          `storefront/orders/${id}/pay-link`,
          {
            channel,
            phone: channel === "momo" ? momoPhone : undefined,
            network: channel === "momo" ? network : undefined,
          },
        );
        if (paymentUrl) {
          // Remember how the payer chose to pay so the success page can reopen
          // the hosted page if the bank never reports a completed payment.
          sessionStorage.setItem(
            "jadexpress_pending_payment",
            JSON.stringify({
              orderNumber,
              channel,
              phone: channel === "momo" ? momoPhone : undefined,
              network: channel === "momo" ? network : undefined,
            }),
          );
          // Keep the local cart until the payment is actually confirmed paid —
          // the success page clears it. If the shopper cancels on the bank page
          // they land back here with `?payment=cancelled`, and the cart must
          // still be there for the retry.
          setRedirecting(true);
          setPaymentUrl(paymentUrl);
          window.location.href = paymentUrl;
          return;
        }
        // Never fall through to a fake "thank you" — an order that was not
        // collected must fail loudly so staff can follow up. The order exists
        // but is unpaid, so say exactly that and let the customer retry.
        toast.error(
          "The bank's payment page could not be opened — no money was taken. Please try again.",
        );
        setPlacing(false);
        setProcessing(false);
        setRedirecting(false);
        return;
      }

      // No other rail is wired: the order exists but is unpaid, and the error
      // toast above tells the customer nothing was charged.
    } catch (err) {
      // Never a bare "something went wrong": the API already says what is wrong
      // ("Only 1 left in stock for …", "Payment page unavailable", a gateway
      // refusal). Show that, and only fall back when there is nothing to say.
      const reason =
        err instanceof ApiError && err.status >= 400 && err.status < 500 && err.message
          ? err.message
          : null;
      toast.error(
        reason
          ? `${reason.replace(/\.$/, "")} — no money was taken.`
          : "Payment could not be started. No money was taken — please try again.",
      );
      // Only the failure path clears the flags: on success we stay in the busy
      // state until the browser leaves the page.
      setPlacing(false);
      setProcessing(false);
      setRedirecting(false);
    }
  };

  const reviewOrder = () => {
    if (!validate()) return;
    void persistCheckoutDetails();
    setReviewOpen(true);
  };

  const editFromReview = () => {
    setReviewOpen(false);
    document
      .getElementById("checkout-form")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const isMomo =
    method === "mtn_momo" || method === "vodafone_cash" || method === "airteltigo";

  // Tender availability is owned by the bank, not by us: read it once and
  // demote the wallet options when the outlet has none provisioned.
  useEffect(() => {
    let alive = true;
    api
      .get<{ mobileMoneyAvailable: boolean | null; cardSchemes: string[] }>(
        "storefront/payment-methods",
      )
      .then((res) => {
        if (!alive || !res) return;
        setRail({
          mobileMoneyAvailable: res.mobileMoneyAvailable ?? null,
          cardSchemes: res.cardSchemes ?? [],
        });
        if (res.mobileMoneyAvailable === false) {
          // Only the wallets are unavailable — card and cash stay usable.
          setMethod((current) =>
            current === "card" || current === "cash" ? current : "card",
          );
        }
      })
      .catch(() => {
        /* informational only — keep the full list */
      });
    return () => {
      alive = false;
    };
  }, []);

  const walletsBlocked = rail.mobileMoneyAvailable === false;
  const walletHint = walletsBlocked ? "Awaiting bank activation" : null;
  const cardHint =
    rail.cardSchemes.length > 0
      ? `${rail.cardSchemes.join(" · ")} — more schemes being added`
      : "Visa debit / credit card";
  const methodLabel =
    paymentMethods.find((m) => m.value === method)?.label ?? "Secure payment";

  // The cart is restored from localStorage after mount. Until then render a
  // skeleton: the server always renders with an empty cart, so branching on
  // `items.length` during hydration would swap the whole page on the client.
  if (!cartHydrated || authLoading || (!!user && addressesLoading)) {
    return (
      <div className="container py-10">
        <Skeleton className="h-8 w-48" />
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <Skeleton className="h-64 w-full rounded-lg" />
            <Skeleton className="h-40 w-full rounded-lg" />
          </div>
          <Skeleton className="h-72 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="container flex flex-col items-center gap-4 py-24 text-center">
        {cancelledOrder !== null && (
          <div className="mb-4 flex w-full max-w-xl items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4 text-left">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                {cancelledOrder
                  ? `Payment for order ${cancelledOrder} was not completed`
                  : "Payment was not completed"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Nothing was charged. Your cart isn&apos;t on this device, so add the
                items again whenever you&apos;re ready to pay.
              </p>
            </div>
          </div>
        )}
        <ShoppingBag className="size-12 text-muted-foreground" />
        <h1 className="font-display text-2xl font-semibold">Your cart is empty</h1>
        <p className="text-muted-foreground">Add a few essentials before checking out.</p>
        <Button onClick={() => navigate("/shop")}>Continue shopping</Button>
      </div>
    );
  }

  return (
    <div className="bg-background">
      <section className="border-b border-border bg-secondary/40">
        <div className="container py-10">
          <span className="eyebrow">Checkout</span>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">
            Complete your order
          </h1>
        </div>
      </section>

      <section className="container py-10">
        {cancelledOrder !== null && (
          <div className="mb-8 flex items-start gap-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-4">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
            <div>
              <p className="text-sm font-semibold text-foreground">
                {cancelledOrder
                  ? `Payment for order ${cancelledOrder} was not completed`
                  : "Payment was not completed"}
              </p>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Nothing was charged and your cart is still here. Review it and pay
                again whenever you&apos;re ready.
              </p>
            </div>
          </div>
        )}

        <div className="grid gap-10 lg:grid-cols-[1fr_380px]">
          {/* Form */}
          <Reveal>
            <div id="checkout-form" className="space-y-8">
              <FieldGroup title="Contact & delivery">
                {!user && (
                  <div className="mb-5 flex flex-col gap-3 rounded-lg border border-border bg-secondary/30 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-primary">
                        <UserRound className="size-4" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Have an account? Sign in to check out faster
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          We&apos;ll fill your saved details and keep this order in your
                          history — or continue as a guest below.
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <Button asChild size="sm" variant="outline">
                        <Link to="/account/login?from=/checkout">Sign in</Link>
                      </Button>
                      <Button asChild size="sm">
                        <Link to="/account/register?from=/checkout">Create account</Link>
                      </Button>
                    </div>
                  </div>
                )}

                {(addresses ?? []).length > 0 && (
                  <div className="mb-5 rounded-lg border border-border bg-secondary/30 p-4">
                    <Label className="mb-1.5 block text-sm font-medium">
                      Deliver to a saved address
                    </Label>
                    <Select
                      value={savedAddressId ?? undefined}
                      onValueChange={pickAddress}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a saved address…" />
                      </SelectTrigger>
                      <SelectContent>
                        {addresses?.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.label} — {a.street}, {a.city}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      {savedAddressId
                        ? "Edit any field below and we'll update this address in your account."
                        : "Picking one fills the details below automatically."}
                    </p>
                  </div>
                )}

                {isGhana && branches.length > 0 && (
                  <Field label="Deliver from branch" required className="mb-5">
                    {/* Cards rather than a dropdown: two taps-of-the-thumb
                        targets on a phone, and the address is visible without
                        opening anything. */}
                    <div className="grid gap-2 sm:grid-cols-2">
                      {branches.map((b) => {
                        const active = form.deliveryBranch === b.name;
                        return (
                          <button
                            key={b.id}
                            type="button"
                            onClick={() => set({ deliveryBranch: b.name })}
                            aria-pressed={active}
                            className={cn(
                              "flex items-start gap-3 rounded-lg border p-3 text-left transition-colors",
                              active
                                ? "border-primary bg-primary/5 ring-1 ring-primary"
                                : "border-border bg-card hover:border-primary/40",
                            )}
                          >
                            <span
                              className={cn(
                                "mt-0.5 grid size-8 shrink-0 place-items-center rounded-full",
                                active
                                  ? "bg-primary text-primary-foreground"
                                  : "bg-secondary text-primary",
                              )}
                            >
                              <Store className="size-4" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "truncate text-sm font-semibold",
                                    active ? "text-primary" : "text-foreground",
                                  )}
                                >
                                  {b.name}
                                </span>
                                {active && (
                                  <CheckCircle2 className="size-4 shrink-0 text-primary" />
                                )}
                              </span>
                              <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">
                                {b.address || b.city}
                              </span>
                              {b.phone && (
                                <span className="mt-1 block text-xs text-muted-foreground">
                                  {b.phone}
                                </span>
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      We dispatch from the branch closest to your address for
                      faster delivery.
                    </p>
                  </Field>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" required>
                    <Input
                      value={form.recipientName}
                      onChange={(e) => {
                        contactTouchedRef.current = true;
                        set({ recipientName: e.target.value });
                      }}
                      placeholder="e.g. Ama Owusu"
                    />
                  </Field>
                  <Field label="Phone" required>
                    <Input
                      value={form.phone}
                      onChange={(e) => {
                        contactTouchedRef.current = true;
                        set({ phone: e.target.value });
                      }}
                      placeholder="e.g. 024 000 0000"
                    />
                  </Field>
                  <Field label="Email" required className="sm:col-span-2">
                    <Input
                      type="email"
                      value={form.email}
                      onChange={(e) => set({ email: e.target.value })}
                      placeholder="you@example.com"
                    />
                  </Field>
                  <Field label="Country" required>
                    <Input
                      value={form.country}
                      onChange={(e) => set({ country: e.target.value })}
                      placeholder="Ghana"
                    />
                  </Field>
                  <Field label="Region / State" required>
                    {isGhana ? (
                      <Select
                        value={form.region}
                        onValueChange={(v) => set({ region: v })}
                      >
                        <SelectTrigger>
                          <SelectValue placeholder="Select region" />
                        </SelectTrigger>
                        <SelectContent>
                          {GHANA_REGIONS.map((r) => (
                            <SelectItem key={r} value={r}>
                              {r}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        value={form.region}
                        onChange={(e) => set({ region: e.target.value })}
                        placeholder="State / province"
                      />
                    )}
                  </Field>
                  <Field label="City" required>
                    <Input
                      value={form.city}
                      onChange={(e) => set({ city: e.target.value })}
                      placeholder="e.g. Accra"
                    />
                  </Field>
                  <Field label="Street address" required className="sm:col-span-2">
                    <AddressAutocomplete
                      value={form.street}
                      onChange={(v) => set({ street: v })}
                      onSelect={(s) =>
                        set({
                          street: s.street || s.label,
                          city: s.city || form.city,
                          region: s.region || form.region,
                          country: s.country || form.country,
                          digitalAddress: s.digitalAddress || form.digitalAddress,
                        })
                      }
                      countryBias={form.country}
                      placeholder="Start typing your address…"
                    />
                  </Field>
                  {isGhana && (
                    <Field label="GhanaPost GPS" className="sm:col-span-2">
                      <Input
                        value={form.digitalAddress}
                        onChange={(e) => set({ digitalAddress: e.target.value })}
                        placeholder="e.g. GA-123-4567"
                      />
                    </Field>
                  )}
                </div>

                {user && (
                  <>
                    <label className="mt-4 flex items-start gap-2 text-sm text-foreground">
                      <input
                        type="checkbox"
                        checked={saveAddress}
                        onChange={(e) => setSaveAddress(e.target.checked)}
                        className="mt-0.5 size-4 rounded border-border text-primary focus:ring-primary"
                      />
                      <span>
                        {isStaff
                          ? savedAddressId
                            ? "Keep my saved delivery address on this device in sync with these details."
                            : "Save this address on this device for faster checkout next time."
                          : savedAddressId
                            ? "Keep my saved address in sync with these details."
                            : "Save this address to my account for faster checkout next time."}
                      </span>
                    </label>
                    <p className="mt-2 text-xs text-muted-foreground">
                      Details are saved automatically as you fill them in.{" "}
                      <Link
                        to="/account/profile"
                        className="font-medium text-primary hover:underline"
                      >
                        Edit in profile settings
                      </Link>
                    </p>
                  </>
                )}
              </FieldGroup>

              <FieldGroup title="Delivery">
                <div className="flex flex-col gap-3 rounded-lg border border-border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                      <Truck className="size-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        {quote ? quote.provider : "Fetching courier…"}
                      </p>
                      <p className="text-sm text-muted-foreground">
                        {quote ? `${quote.service} · ${quote.eta}` : "Estimating delivery"}
                      </p>
                    </div>
                  </div>
                  <p className="text-sm font-medium text-foreground">
                    {shipping === 0 ? (
                      <span className="text-accent">Free</span>
                    ) : (
                      formatGHS(shipping)
                    )}
                  </p>
                </div>
              </FieldGroup>

              <FieldGroup title="Payment">
                <div className="rounded-lg border border-border bg-card p-4 sm:p-5">
                  <div className="flex items-start gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                      <Lock className="size-5" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-foreground">
                        Choose how you&apos;d like to pay
                      </p>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        Card and Mobile Money are secured by Stanbic Bank Ghana.
                        Cash is paid to the courier when your order arrives.
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    {paymentMethods.map((m) => {
                      const active = method === m.value;
                      // The bank hasn't provisioned wallets on this outlet yet:
                      // offering them would send the customer to a card-only page.
                      const isWallet = m.value !== "card" && m.value !== "cash";
                      const disabled = walletsBlocked && isWallet;
                      const hint = disabled
                        ? walletHint
                        : m.value === "card"
                          ? cardHint
                          : m.hint;
                      return (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setMethod(m.value)}
                          disabled={disabled}
                          aria-pressed={active}
                          aria-disabled={disabled}
                          className={cn(
                            "flex items-center gap-3.5 rounded-xl border p-4 text-left shadow-soft transition-all",
                            m.wide && "sm:col-span-2",
                            disabled && "cursor-not-allowed opacity-50",
                            active
                              ? "border-primary bg-primary/5 ring-1 ring-primary"
                              : "border-border bg-card",
                            !active &&
                              !disabled &&
                              "hover:border-primary/40 hover:bg-secondary/30",
                          )}
                        >
                          <span
                            className={cn(
                              "grid size-11 shrink-0 place-items-center rounded-full transition-colors",
                              active
                                ? "bg-primary text-primary-foreground"
                                : "bg-secondary text-primary",
                            )}
                          >
                            <m.icon className="size-5" />
                          </span>
                          <span className="min-w-0 flex-1">
                            <span
                              className={cn(
                                "block truncate text-[15px] font-semibold",
                                active ? "text-primary" : "text-foreground",
                              )}
                            >
                              {m.label}
                            </span>
                            <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                              {hint}
                            </span>
                          </span>
                          {active && (
                            <CheckCircle2 className="size-5 shrink-0 text-primary" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isMomo && (
                    <div className="mt-4">
                      <Field label="Mobile money number" required>
                        <Input
                          value={momoPhone}
                          onChange={(e) => setMomoPhone(e.target.value)}
                          inputMode="tel"
                          autoComplete="tel"
                          placeholder="e.g. 024 000 0000"
                        />
                      </Field>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        Use the number registered to the wallet you&apos;ll pay from.
                      </p>
                    </div>
                  )}

                  <p className="mt-4 flex items-start gap-1.5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
                    {method === "cash" ? (
                      <Banknote className="mt-0.5 size-3.5 shrink-0 text-accent" />
                    ) : (
                      <Lock className="mt-0.5 size-3.5 shrink-0 text-accent" />
                    )}
                    {method === "cash"
                      ? "Nothing is charged today. We'll confirm your order right away and you pay the courier in cash on delivery."
                      : walletsBlocked
                        ? "Card payment works today. Mobile money is being switched on by the bank — we'll show it here the moment it's live."
                        : isMomo
                          ? "Next you'll pick the wallet and approve with your PIN on the bank's secure page — JadeXpress never sees it."
                          : `Next you'll enter your card on the bank's 3D Secure page (${cardHint}).`}
                  </p>
                </div>
              </FieldGroup>
            </div>
          </Reveal>

          {/* Summary */}
          <div className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-lg border border-border bg-card p-5 shadow-soft">
              <h2 className="font-display text-lg font-semibold text-foreground">
                Order summary
              </h2>
              <ul className="mt-4 space-y-3">
                {items.map((i) => (
                  <li key={i.productId} className="flex gap-3">
                    <div className="size-14 shrink-0 overflow-hidden rounded-md border border-border bg-secondary">
                      <img
                        src={i.image}
                        alt={i.name}
                        crossOrigin="anonymous"
                        className="size-full object-cover"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
                          {i.name}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          Qty {i.quantity}
                        </p>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-sm font-medium text-foreground">
                        {formatGHS(i.price * i.quantity)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
              <Separator className="my-4" />
              <Row label="Subtotal" value={formatGHS(subtotal)} />
              <Row
                label={quote ? `Delivery · ${quote.provider}` : "Delivery"}
                value={shipping === 0 ? "Free" : formatGHS(shipping)}
              />
              <Separator className="my-4" />
              <Row label="Total" value={formatGHS(total)} strong />
              <Button
                size="lg"
                className="mt-5 w-full shadow-gold"
                disabled={placing || processing}
                onClick={reviewOrder}
              >
                {processing ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Confirming payment…
                  </>
                ) : placing ? (
                  "Placing order…"
                ) : method === "cash" ? (
                  `Review & place order ${formatGHS(total)}`
                ) : (
                  `Review & pay ${formatGHS(total)}`
                )}
              </Button>
              <p className="mt-1.5 text-center text-xs text-muted-foreground">
                {method === "cash"
                  ? "Cash on delivery · pay the courier when your order arrives."
                  : `${methodLabel} · you can still change everything before paying.`}
              </p>
              <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
                <Truck className="size-3.5 text-accent" />
                {shipping === 0
                  ? "You've unlocked free delivery"
                  : `Add ${formatGHS(SITE.freeShippingThreshold - subtotal)} for free delivery`}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Blocking progress — the gateway round-trip takes a few seconds and the
          page must never look dead between "Pay" and the bank's page. */}
      {(placing || processing || redirecting) && (
        <div
          role="status"
          aria-live="polite"
          className="fixed inset-0 z-[100] grid place-items-center bg-background/85 p-6 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-xl border border-border bg-card p-6 shadow-soft">
            <div className="flex items-start gap-3">
              <Loader2 className="mt-0.5 size-5 shrink-0 animate-spin text-primary" />
              <div>
                <p className="font-display text-base font-semibold text-foreground">
                  {redirecting
                    ? "Taking you to the bank…"
                    : processing
                      ? "Creating your payment link…"
                      : "Placing your order…"}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  This takes a few seconds.
                </p>
              </div>
            </div>

            <ul className="mt-5 space-y-2.5 text-sm">
              <ProgressStep
                label="Reserving your items"
                done={
                  method !== "cash" && (processing || redirecting)
                }
                active={placing && !processing}
              />
              {method === "cash" ? (
                <ProgressStep
                  label="Confirming your order"
                  done={false}
                  active={!placing}
                />
              ) : (
                <>
                  <ProgressStep
                    label="Secure payment link"
                    done={redirecting}
                    active={processing && !redirecting}
                  />
                  <ProgressStep
                    label="Stanbic Bank payment page"
                    done={false}
                    active={redirecting}
                  />
                </>
              )}
            </ul>

            <p className="mt-5 border-t border-border/70 pt-3 text-xs text-muted-foreground">
              {method === "cash"
                ? "No payment is needed now. You'll pay the courier in cash when your order arrives."
                : "Please keep this tab open. Nothing is charged until you approve on the bank's page."}
            </p>
            {redirecting && paymentUrl && (
              <a
                href={paymentUrl}
                className="mt-3 inline-block text-xs font-medium text-primary hover:underline"
              >
                Open the payment page manually
              </a>
            )}
          </div>
        </div>
      )}

      {/* Review gate — the last chance to catch a wrong phone number or
          address before stock is reserved and the bank page opens. */}
      <Dialog open={reviewOpen} onOpenChange={setReviewOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="font-display text-lg">Check your details</DialogTitle>
            <DialogDescription className="text-xs">
              {method === "cash"
                ? "Confirm these are right so your order goes to the right person and place. You'll pay the courier in cash on delivery."
                : "We'll open Stanbic Bank's secure page next. Confirm these are right so nothing goes to the wrong person or place."}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Contact
                </p>
                <button
                  type="button"
                  onClick={editFromReview}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="mt-2 space-y-0.5 rounded-lg border border-border bg-secondary/30 p-3 text-sm">
                <p className="font-medium text-foreground">{form.recipientName}</p>
                <p className="text-muted-foreground">{form.phone}</p>
                <p className="break-all text-muted-foreground">{form.email}</p>
                {user && form.email.trim().toLowerCase() !== (user.email ?? "").toLowerCase() && (
                  <p className="pt-1.5 text-xs text-amber-700 dark:text-amber-400">
                    This is different from your account email ({user.email}). Order
                    updates will go to the address above.
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Deliver to
                </p>
                <button
                  type="button"
                  onClick={editFromReview}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="mt-2 space-y-0.5 rounded-lg border border-border bg-secondary/30 p-3 text-sm">
                <p className="font-medium text-foreground">{form.street}</p>
                <p className="text-muted-foreground">
                  {[form.city, form.region, form.country].filter(Boolean).join(", ")}
                </p>
                {form.digitalAddress && (
                  <p className="text-xs text-muted-foreground">
                    GhanaPost {form.digitalAddress}
                  </p>
                )}
                {form.deliveryBranch && (
                  <p className="pt-1 text-xs text-muted-foreground">
                    Dispatched from {form.deliveryBranch}
                  </p>
                )}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                  Payment
                </p>
                <button
                  type="button"
                  onClick={editFromReview}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  Edit
                </button>
              </div>
              <div className="mt-2 space-y-0.5 rounded-lg border border-border bg-secondary/30 p-3 text-sm">
                <p className="font-medium text-foreground">{methodLabel}</p>
                {method === "cash" && (
                  <p className="text-muted-foreground">
                    Pay {formatGHS(total)} in cash when your order arrives
                  </p>
                )}
                {isMomo && <p className="text-muted-foreground">{momoPhone}</p>}
                <p className="text-muted-foreground">
                  {items.reduce((n, i) => n + i.quantity, 0)} item
                  {items.reduce((n, i) => n + i.quantity, 0) === 1 ? "" : "s"} ·{" "}
                  {shipping === 0 ? "free delivery" : `delivery ${formatGHS(shipping)}`} ·{" "}
                  <span className="font-medium text-foreground">{formatGHS(total)}</span>
                </p>
              </div>
            </div>
          </div>

          <DialogFooter className="mt-2 gap-2 sm:justify-between">
            <Button type="button" variant="outline" onClick={editFromReview}>
              Edit details
            </Button>
            <Button
              type="button"
              className="shadow-gold"
              onClick={() => {
                setReviewOpen(false);
                void placeOrder();
              }}
            >
              {method === "cash" ? (
                <>
                  <Banknote className="mr-2 size-4" />
                  Place order · pay {formatGHS(total)}
                </>
              ) : (
                <>
                  <Lock className="mr-2 size-4" />
                  Pay {formatGHS(total)}
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FieldGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <h2 className="font-display text-lg font-semibold text-foreground">
        {title}
      </h2>
      <div className="mt-4">{children}</div>
    </div>
  );
}

function Field({
  label,
  required,
  className,
  children,
}: {
  label: string;
  required?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <Label className="mb-1.5 block text-sm font-medium text-foreground">
        {label} {required && <span className="text-accent">*</span>}
      </Label>
      {children}
    </div>
  );
}

function Row({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-1">
      <span className={strong ? "font-medium text-foreground" : "text-sm text-muted-foreground"}>
        {label}
      </span>
      <span className={strong ? "font-display text-lg font-semibold text-foreground" : "text-sm font-medium text-foreground"}>
        {value}
      </span>
    </div>
  );
}

function ProgressStep({
  label,
  done,
  active,
}: {
  label: string;
  done: boolean;
  active?: boolean;
}) {
  return (
    <li className="flex items-center gap-2.5">
      {done ? (
        <CheckCircle2 className="size-4 shrink-0 text-primary" />
      ) : active ? (
        <Loader2 className="size-4 shrink-0 animate-spin text-accent" />
      ) : (
        <span className="size-4 shrink-0 rounded-full border border-border" />
      )}
      <span
        className={
          done || active ? "text-foreground" : "text-muted-foreground"
        }
      >
        {label}
      </span>
    </li>
  );
}
