"use client";

import { useRef, useState } from "react";
import { cn } from "@/lib/utils";

interface PinFieldProps {
  value: string;
  onChange: (v: string) => void;
  autoFocus?: boolean;
  /**
   * How many slots to show while the PIN is still empty or under 5 digits.
   * Storefront PINs are 4 digits by default; typing a 5th digit expands the
   * row to 6 so 6-digit PINs can still be entered without a mode switch.
   */
  suggestedLength?: 4 | 6;
  invalid?: boolean;
  disabled?: boolean;
  id?: string;
  "aria-describedby"?: string;
}

const MAX_PIN = 6;

export function PinField({
  value,
  onChange,
  autoFocus,
  suggestedLength = 4,
  invalid = false,
  disabled = false,
  id,
  "aria-describedby": describedBy,
}: PinFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  // Four boxes first; once a 5th digit arrives, jump straight to six so it is
  // obvious the account uses a 6-digit PIN (5 is never a valid length).
  const slots = value.length > 4 ? 6 : suggestedLength;

  return (
    <div className="relative select-none">
      <div
        className={cn(
          "grid gap-2 sm:gap-2.5",
          invalid && "animate-jx-pin-shake",
        )}
        style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }}
        aria-hidden="true"
      >
        {Array.from({ length: slots }).map((_, i) => {
          const filled = i < value.length;
          const active = focused && !disabled && i === value.length;
          return (
            <div
              key={i}
              className={cn(
                "flex h-14 items-center justify-center rounded-xl border bg-card transition-all duration-150",
                invalid
                  ? "border-destructive/70 bg-destructive/5"
                  : active
                    ? "border-primary bg-card ring-4 ring-primary/10 shadow-soft"
                    : filled
                      ? "border-primary/50 bg-primary/[0.06]"
                      : "border-border bg-secondary/40",
                disabled && "opacity-50",
              )}
            >
              <span
                className={cn(
                  "size-2.5 rounded-full transition-all duration-150",
                  filled ? "scale-100 opacity-100" : "scale-0 opacity-0",
                  invalid ? "bg-destructive" : "bg-foreground/85",
                )}
              />
            </div>
          );
        })}
      </div>

      {/* The real input sits invisibly over the slots: it owns keyboard
          handling, paste, backspace and mobile numeric entry. */}
      <input
        ref={inputRef}
        id={id}
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        autoCorrect="off"
        spellCheck={false}
        maxLength={MAX_PIN}
        value={value}
        disabled={disabled}
        autoFocus={autoFocus}
        aria-label="PIN"
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onChange={(e) => {
          const digits = e.target.value.replace(/[^0-9]/g, "").slice(0, MAX_PIN);
          onChange(digits);
        }}
        onClick={() => inputRef.current?.focus()}
        className="absolute inset-0 h-full w-full cursor-text opacity-0 disabled:cursor-not-allowed"
      />
    </div>
  );
}
