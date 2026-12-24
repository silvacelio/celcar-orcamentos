"use client";

import { useEffect, useState } from "react";
import { FileText, Trash2, X, Download } from "lucide-react";
import type { Orcamento } from "@/lib/types";
import { brl } from "@/lib/money";
import { computeTotals } from "@/lib/calcs";
import { formatDateBR } from "@/lib/whatsapp";
import {
  deleteFromHistory,
  exportHistoryCsv,
  exportHistoryJson,
  fetchHistory,
} from "@/lib/history";

interface HistoryDrawerProps {
  open: boolean;
  onClose: () => void;
  onLoad: (orcamento: Orcamento) => void;
}

export function HistoryDrawer({ open, onClose, onLoad }: HistoryDrawerProps) {
  const [list, setList] = useState<Orcamento[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    setLoading(true);
    setError(null);
    fetchHistory()
      .then((data) => {
        if (alive) setList(data);
      })
      .catch(() => {
        if (alive) setError("Não foi possível carregar o histórico agora.");
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  async function handleDelete(id: string) {
    const ok = await deleteFromHistory(id);
    if (ok) {
      setList((current) => current.filter((item) => item.id !== id));
      setPendingDelete(null);
    } else {
      setError("Não foi possível excluir. Tente novamente.");
    }
  }

  return (
    <>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Histórico de orçamentos">
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-[17px] font-bold tracking-[-0.01em]">Histórico</h2>
            <p className="text-[12px] text-muted">
              Orçamentos salvos quando o PDF foi gerado.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar histórico">
            <X size={18} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-1">
          {loading ? (
            <p className="px-3 py-8 text-center text-[13px] text-muted">Carregando histórico…</p>
          ) : null}

          {error && !loading ? (
            <p className="px-3 py-6 text-center text-[12.5px] text-danger">{error}</p>
          ) : null}

          {!loading && !error && list.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-[13.5px] font-semibold">Nenhum orçamento salvo ainda</p>
              <p className="mt-1 text-[12.5px] leading-snug text-muted">
                Gere o PDF de um orçamento e ele aparecerá aqui, com assinaturas e valores.
              </p>
            </div>
          ) : null}

          {!loading
            ? list.map((orcamento) => {
                const totals = computeTotals(orcamento.items, orcamento.discountCents);
                const isDeleting = pendingDelete === orcamento.id;
                return (
                  <div key={orcamento.id} className="history-row">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-[13px] font-bold tabular">{orcamento.numero}</span>
                        <span className="text-[11px] text-muted">
                          {formatDateBR(orcamento.createdAt)}
                        </span>
                      </div>
                      <p className="truncate text-[12.5px] text-ink-soft">
                        {orcamento.client.name || "Sem cliente"}
                        {orcamento.client.vehicle ? ` · ${orcamento.client.vehicle}` : ""}
                        {orcamento.client.plate ? ` · ${orcamento.client.plate.toUpperCase()}` : ""}
                      </p>
                      <p className="text-[13px] font-semibold tabular">
                        {brl(totals.totalCents)}
                        <span className="ml-1.5 text-[11px] font-normal text-muted">
                          {totals.itemCount} {totals.itemCount === 1 ? "item" : "itens"}
                        </span>
                      </p>
                    </div>

                    <div className="flex flex-none items-center gap-1.5">
                      {isDeleting ? (
                        <>
                          <button
                            type="button"
                            className="btn btn-ghost btn-sm text-danger"
                            onClick={() => handleDelete(orcamento.id)}
                          >
                            Excluir
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm"
                            onClick={() => setPendingDelete(null)}
                          >
                            Não
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="btn btn-outline btn-sm gap-1"
                            onClick={() => onLoad(orcamento)}
                            title="Abrir este orçamento no editor"
                          >
                            <FileText size={14} />
                            Abrir
                          </button>
                          <button
                            type="button"
                            className="icon-btn !h-8 !w-8"
                            onClick={() => setPendingDelete(orcamento.id)}
                            aria-label={`Excluir ${orcamento.numero}`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            : null}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3.5">
          <span className="text-[11.5px] text-muted">
            {list.length} {list.length === 1 ? "orçamento" : "orçamentos"}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="btn btn-ghost btn-sm gap-1.5"
              onClick={() => exportHistoryJson(list)}
              disabled={!list.length}
            >
              <Download size={14} />
              JSON
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm gap-1.5"
              onClick={() => exportHistoryCsv(list)}
              disabled={!list.length}
            >
              <Download size={14} />
              CSV
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
