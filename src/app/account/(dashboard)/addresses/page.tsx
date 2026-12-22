"use client";

import { AddressBook } from "@/components/account/AddressBook";

export default function Addresses() {
  return (
    <div className="space-y-6">
      <div>
        <span className="eyebrow">Account</span>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-foreground">
          Addresses
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Save delivery addresses to fill checkout automatically next time.
        </p>
      </div>
      <AddressBook />
    </div>
  );
}
