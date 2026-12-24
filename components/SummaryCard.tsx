"use client";

import { useOrcamento } from "@/lib/orcamento-store";
import { brl } from "@/lib/money";
import { formatDateBR } from "@/lib/whatsapp";
import { Field } from "./Field";
import { MoneyInput } from "./MoneyInput";

export function SummaryCard() {
  const { orcamento, totals, setDiscount, setPrazo } = useOrcamento();
  const discountExceeds = orcamento.discountCents > totals.subtotalCents;
  const validUntil = new Date(
    new Date(orcamento.createdAt).getTime() + orcamento.prazoDias * 86400000
  );

  return (
    <section className="card flex h-full flex-col">
      <div className="card-head">
        <div className="step">3</div>
        <div className="min-w-0">
          <h2 className="card-title">Resumo</h2>
          <p className="card-sub">Peças, serviços, desconto e prazo.</p>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-2.5 p-4">
        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-muted">Subtotal de peças</span>
          <span className="text-[14px] font-medium tabular">{brl(totals.partsCents)}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-muted">Subtotal de serviços</span>
          <span className="text-[14px] font-medium tabular">{brl(totals.servicesCents)}</span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <span className="text-[13px] text-muted">Desconto</span>
          <div className="w-[150px]">
            <MoneyInput
              cents={orcamento.discountCents}
              onCents={setDiscount}
              ariaLabel="Desconto em reais"
              placeholder="R$ 0,00"
              className="py-2 text-right"
            />
          </div>
        </div>
        {discountExceeds ? (
          <p className="text-right text-[11.5px] text-danger">
            O desconto foi limitado ao subtotal ({brl(totals.discountCents)}).
          </p>
        ) : null}

        <div className="my-1 h-px bg-line" />

        <div className="flex items-end justify-between gap-3">
          <span className="text-[14px] font-semibold">Total geral</span>
          <span className="text-[28px] font-extrabold leading-none tabular text-navy">
            {brl(totals.totalCents)}
          </span>
        </div>

        <div className="mt-1 grid grid-cols-[minmax(0,1fr)_52px] items-end gap-2">
          <Field label="Prazo estimado" className="col-span-1" htmlFor="prazo-dias">
            <input
              id="prazo-dias"
              className="input tabular"
              type="number"
              min={1}
              max={365}
              value={orcamento.prazoDias}
              onChange={(event) => setPrazo(Number(event.target.value))}
            />
          </Field>
          <span className="pb-2.5 text-[13px] text-muted">dias</span>
        </div>

        <p className="text-[11.5px] leading-snug text-muted">
          Orçamento válido até <strong className="tabular">{formatDateBR(validUntil.toISOString())}</strong>.
          {totals.itemCount === 0
            ? " Adicione itens com valor para calcular o total."
            : ` ${totals.itemCount} ${totals.itemCount === 1 ? "item" : "itens"} no orçamento.`}
        </p>
      </div>
    </section>
  );
}
