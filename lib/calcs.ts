import type { BudgetItem } from "./types";
import { isPart } from "./types";
import { itemSubtotal } from "./money";

export interface Totals {
  partsCents: number;
  servicesCents: number;
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  itemCount: number;
}

export function computeTotals(
  items: BudgetItem[],
  discountCentsInput: number
): Totals {
  let partsCents = 0;
  let servicesCents = 0;

  for (const item of items) {
    if (!item.description.trim() || item.unitCents <= 0) continue;
    const subtotal = itemSubtotal(item);
    if (isPart(item.kind)) partsCents += subtotal;
    else servicesCents += subtotal;
  }

  const subtotalCents = partsCents + servicesCents;
  const discountCents = Math.min(Math.max(0, Math.round(discountCentsInput || 0)), subtotalCents);
  const totalCents = Math.max(0, subtotalCents - discountCents);

  return {
    partsCents,
    servicesCents,
    subtotalCents,
    discountCents,
    totalCents,
    itemCount: items.filter((i) => i.description.trim() && i.unitCents > 0).length,
  };
}

export function effectiveDiscountLabel(discountCentsInput: number, subtotalCents: number): number {
  return Math.min(Math.max(0, Math.round(discountCentsInput || 0)), subtotalCents);
}
