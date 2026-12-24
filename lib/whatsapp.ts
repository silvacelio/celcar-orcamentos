import type { Orcamento } from "./types";
import { kindMeta, onlyDigits } from "./types";
import { brl } from "./money";
import { computeTotals } from "./calcs";

export interface WaTarget {
  label: string;
  phone: string;
  detail: string;
}

export function waDigits(phone: string): string | null {
  let digits = onlyDigits(phone);
  if (!digits) return null;
  if (digits.startsWith("55") && digits.length >= 12) digits = digits.slice(2);
  if (digits.length === 10) digits = `9${digits}`;
  if (digits.length < 10 || digits.length > 11) return null;
  return `55${digits}`;
}

export function buildMessage(orcamento: Orcamento): string {
  const totals = computeTotals(orcamento.items, orcamento.discountCents);
  const lines: string[] = [];

  lines.push(`*Orçamento ${orcamento.numero}* — ${orcamento.company.name}`);

  const client = [
    orcamento.client.name,
    orcamento.client.vehicle,
    orcamento.client.plate ? `placa ${orcamento.client.plate.toUpperCase()}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (client) lines.push(`Cliente: ${client}`);

  lines.push("Itens:");
  for (const item of orcamento.items) {
    if (!item.description.trim() || item.unitCents <= 0) continue;
    const meta = kindMeta(item.kind).short;
    lines.push(
      `• ${meta}: ${item.description.trim()} — ${item.qty}x — ${brl(
        Math.round(item.qty * item.unitCents)
      )}`
    );
  }

  if (totals.discountCents > 0) {
    lines.push(`Desconto: ${brl(totals.discountCents)}`);
  }
  lines.push(`Total: *${brl(totals.totalCents)}*`);
  lines.push(`Prazo estimado: ${orcamento.prazoDias} dias`);

  if (orcamento.items.some((i) => i.estimate)) {
    lines.push(
      "Valores com estimativa de mercado estão sujeitos a confirmação de estoque/fornecedor."
    );
  }

  lines.push("O PDF completo do orçamento segue em anexo.");
  return lines.join("\n");
}

export function waLink(phone: string, message: string): string {
  return `https://wa.me/${onlyDigits(phone)}?text=${encodeURIComponent(message)}`;
}

/** Destinatários possíveis: cliente (se o telefone for válido) e a oficina. */
export function waTargets(orcamento: Orcamento): WaTarget[] {
  const targets: WaTarget[] = [];
  const clientDigits = waDigits(orcamento.client.phone);
  if (clientDigits) {
    targets.push({
      label: "Enviar para o cliente",
      phone: clientDigits,
      detail: orcamento.client.phone,
    });
  }
  const shopDigits = waDigits(orcamento.company.whatsapp);
  if (shopDigits) {
    targets.push({
      label: "Enviar para a oficina",
      phone: shopDigits,
      detail: orcamento.company.whatsapp,
    });
  }
  return targets;
}

export function formatDateBR(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR").format(new Date(iso));
  } catch {
    return "";
  }
}

export function formatDateTimeBR(iso: string): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}
