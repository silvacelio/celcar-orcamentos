"use client";

import { useEffect, useRef, useState } from "react";
import { FileDown, Loader2, MessageCircle, Printer } from "lucide-react";
import { useOrcamento } from "@/lib/orcamento-store";
import { brl } from "@/lib/money";
import { waTargets } from "@/lib/whatsapp";

interface ActionBarProps {
  busy: boolean;
  onGenerate: () => void;
  onPrint: () => void;
  onWhatsApp: (phone: string) => void;
}

export function ActionBar({ busy, onGenerate, onPrint, onWhatsApp }: ActionBarProps) {
  const { orcamento, totals } = useOrcamento();
  const [open, setOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const targets = waTargets(orcamento);

  useEffect(() => {
    if (!open) return;
    function handleClick(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  return (
    <div className="action-bar">
      <div className="mx-auto flex max-w-6xl flex-col gap-2.5 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-end justify-between gap-3 lg:justify-start">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Total do orçamento
            </div>
            <div className="text-[26px] font-extrabold leading-none tabular text-navy sm:text-[28px]">
              {brl(totals.totalCents)}
            </div>
          </div>
          <div className="text-right text-[11.5px] leading-snug text-muted lg:text-left">
            {totals.itemCount} {totals.itemCount === 1 ? "item" : "itens"}
            <br />
            {orcamento.prazoDias} dias de prazo
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            className="icon-btn"
            onClick={onPrint}
            disabled={busy}
            aria-label="Abrir PDF para impressão"
            title="Abrir PDF para impressão"
          >
            <Printer size={17} />
          </button>

          <button
            type="button"
            className="btn btn-primary btn-lg min-w-0 flex-1 sm:flex-none"
            onClick={onGenerate}
            disabled={busy}
          >
            {busy ? <Loader2 size={17} className="spin" /> : <FileDown size={17} />}
            <span className="hidden sm:inline">{busy ? "Gerando…" : "Gerar PDF / Imprimir"}</span>
            <span className="sm:hidden">{busy ? "Gerando…" : "Gerar PDF"}</span>
          </button>

          <div className="relative min-w-0 flex-1 sm:flex-none" ref={popoverRef}>
            <button
              type="button"
              className="btn btn-whatsapp btn-lg w-full"
              onClick={() => setOpen((value) => !value)}
              disabled={busy}
              aria-haspopup="menu"
              aria-expanded={open}
            >
              <MessageCircle size={17} className="flex-none" />
              <span className="hidden sm:inline">Enviar no WhatsApp</span>
              <span className="sm:hidden">WhatsApp</span>
            </button>

            {open ? (
              <div
                role="menu"
                className="absolute bottom-full right-0 z-50 mb-2 w-[270px] rounded-2xl border border-line bg-white p-1.5 shadow-[0_24px_50px_-24px_rgba(8,16,30,0.55)]"
              >
                <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Para quem?
                </p>
                {targets.length ? (
                  targets.map((target) => (
                    <button
                      key={target.phone}
                      type="button"
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left hover:bg-[#f5f8fc]"
                      onClick={() => {
                        setOpen(false);
                        onWhatsApp(target.phone);
                      }}
                    >
                      <MessageCircle size={16} className="flex-none text-[#0f7a4d]" />
                      <span className="min-w-0">
                        <span className="block text-[13.5px] font-semibold text-ink">
                          {target.label}
                        </span>
                        <span className="block truncate text-[11.5px] text-muted">
                          {target.detail}
                        </span>
                      </span>
                    </button>
                  ))
                ) : (
                  <p className="px-3 py-2 text-[12.5px] text-muted">
                    Preencha o telefone do cliente ou o WhatsApp da oficina nas configurações.
                  </p>
                )}
                <p className="border-t border-line px-3 pb-2 pt-2 text-[11px] leading-snug text-muted">
                  O texto vai pronto; o PDF completo você anexa na conversa.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
