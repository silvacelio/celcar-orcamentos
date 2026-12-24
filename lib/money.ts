const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const plainNumber = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formata centavos como moeda BRL (R$ 1.234,56). */
export function brl(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  return brlFormatter.format(safe / 100).replace(/\u00a0/g, " ");
}

/** Formata centavos sem o símbolo (1.234,56) — usado em CSV. */
export function brlPlain(cents: number): string {
  const safe = Number.isFinite(cents) ? Math.round(cents) : 0;
  return plainNumber.format(safe / 100);
}

/** Converte o texto digitado num campo de moeda para centavos. */
export function moneyInputToCents(text: string): number {
  const digits = text.replace(/\D/g, "");
  if (!digits) return 0;
  const value = Number(digits);
  return Number.isFinite(value) ? Math.round(value) : 0;
}

/** Arredonda para um valor "de loja": 5 em 5 até R$ 200, 10 em 10 acima. */
export function roundToStorePrice(cents: number): number {
  if (cents <= 0) return 0;
  const step = cents >= 20000 ? 1000 : 500;
  return Math.max(step, Math.round(cents / step) * step);
}

/** Soma total de um item (qty × valor unitário). */
export function itemSubtotal(item: { qty: number; unitCents: number }): number {
  const qty = Number.isFinite(item.qty) ? item.qty : 0;
  return Math.round(qty * item.unitCents);
}
