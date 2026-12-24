import type { Orcamento } from "./types";
import { kindMeta } from "./types";
import { brlPlain } from "./money";
import { computeTotals } from "./calcs";
import { formatDateBR } from "./whatsapp";

export async function fetchHistory(): Promise<Orcamento[]> {
  const res = await fetch("/api/orcamentos", { cache: "no-store" });
  if (!res.ok) throw new Error("Falha ao carregar o histórico");
  const data = (await res.json()) as { orcamentos?: Orcamento[] };
  return data.orcamentos ?? [];
}

export async function saveToHistory(orcamento: Orcamento): Promise<Orcamento | null> {
  try {
    const res = await fetch("/api/orcamentos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orcamento }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { orcamento?: Orcamento };
    return data.orcamento ?? null;
  } catch {
    return null;
  }
}

export async function deleteFromHistory(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/orcamentos?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    return res.ok;
  } catch {
    return false;
  }
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportHistoryJson(list: Orcamento[]): void {
  const blob = new Blob([JSON.stringify(list, null, 2)], { type: "application/json" });
  downloadBlob(blob, `celcar-orcamentos-${new Date().toISOString().slice(0, 10)}.json`);
}

function csvCell(value: string): string {
  const needsQuote = /[",\n;]/.test(value);
  const escaped = value.replace(/"/g, '""');
  return needsQuote ? `"${escaped}"` : escaped;
}

export function historyToCsv(list: Orcamento[]): string {
  const header = [
    "numero",
    "data",
    "cliente",
    "telefone",
    "veiculo",
    "placa",
    "itens",
    "subtotal_pecas",
    "subtotal_servicos",
    "desconto",
    "total",
    "prazo_dias",
    "aceite",
    "assinaturas",
  ];
  const rows = list.map((o) => {
    const totals = computeTotals(o.items, o.discountCents);
    const itens = o.items
      .filter((i) => i.description.trim())
      .map(
        (i) =>
          `${kindMeta(i.kind).short}: ${i.description.trim()} (${i.qty}x ${brlPlain(i.unitCents)})`
      )
      .join(" | ");
    return [
      o.numero,
      formatDateBR(o.createdAt),
      o.client.name,
      o.client.phone,
      o.client.vehicle,
      o.client.plate,
      itens,
      brlPlain(totals.partsCents),
      brlPlain(totals.servicesCents),
      brlPlain(totals.discountCents),
      brlPlain(totals.totalCents),
      String(o.prazoDias),
      o.acceptance ? "sim" : "nao",
      [o.signatures.client ? "cliente" : "", o.signatures.shop ? "oficina" : ""]
        .filter(Boolean)
        .join(" + ") || "nenhuma",
    ].map(csvCell).join(";");
  });
  return [header.join(";"), ...rows].join("\r\n");
}

export function exportHistoryCsv(list: Orcamento[]): void {
  const blob = new Blob(["\ufeff" + historyToCsv(list)], {
    type: "text/csv;charset=utf-8",
  });
  downloadBlob(blob, `celcar-orcamentos-${new Date().toISOString().slice(0, 10)}.csv`);
}
