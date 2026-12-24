import type { Orcamento } from "./types";
import { computeTotals } from "./calcs";

export interface Validation {
  errors: string[];
  warnings: string[];
}

export function validateOrcamento(
  orcamento: Orcamento,
  mode: "pdf" | "whatsapp"
): Validation {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (!orcamento.client.name.trim()) {
    errors.push("Informe o nome do cliente.");
  }

  const totals = computeTotals(orcamento.items, orcamento.discountCents);
  if (totals.itemCount === 0) {
    errors.push("Adicione ao menos um item com descrição e valor.");
  }

  if (mode === "pdf") {
    if (!orcamento.acceptance) {
      warnings.push("O aceite do cliente ainda não foi marcado.");
    }
    if (!orcamento.signatures.client) {
      warnings.push("Falta a assinatura do cliente.");
    }
    if (!orcamento.signatures.shop) {
      warnings.push("Falta a assinatura do responsável pela oficina.");
    }
  }

  return { errors, warnings };
}
