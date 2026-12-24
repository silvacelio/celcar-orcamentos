"use client";

import { useId } from "react";
import { brl, moneyInputToCents } from "@/lib/money";

interface MoneyInputProps {
  cents: number;
  onCents: (cents: number) => void;
  id?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export function MoneyInput({
  cents,
  onCents,
  id,
  placeholder = "R$ 0,00",
  disabled,
  className,
  ariaLabel,
}: MoneyInputProps) {
  const generatedId = useId();
  return (
    <input
      id={id ?? generatedId}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      className={`input tabular ${className ?? ""}`}
      value={cents > 0 ? brl(cents) : ""}
      placeholder={placeholder}
      disabled={disabled}
      aria-label={ariaLabel ?? "Valor em reais"}
      onChange={(event) => onCents(moneyInputToCents(event.target.value))}
    />
  );
}
