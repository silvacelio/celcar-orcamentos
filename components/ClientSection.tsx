"use client";

import { useOrcamento } from "@/lib/orcamento-store";
import { Field } from "./Field";

export function ClientSection() {
  const { orcamento, updateClient } = useOrcamento();
  const client = orcamento.client;

  return (
    <section className="card">
      <div className="card-head">
        <div className="step">1</div>
        <div className="min-w-0">
          <h2 className="card-title">Cliente e veículo</h2>
          <p className="card-sub">Quem está pedindo o orçamento e qual é o carro.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-x-4 gap-y-3.5 p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Field
          label="Nome do cliente"
          htmlFor="cliente-nome"
          className="sm:col-span-2 lg:col-span-2"
        >
          <input
            id="cliente-nome"
            className="input"
            value={client.name}
            onChange={(event) => updateClient({ name: event.target.value })}
            placeholder="Nome completo do cliente"
            autoComplete="off"
          />
        </Field>

        <Field label="Telefone / WhatsApp" htmlFor="cliente-telefone">
          <input
            id="cliente-telefone"
            className="input tabular"
            inputMode="tel"
            value={client.phone}
            onChange={(event) => updateClient({ phone: event.target.value })}
            placeholder="(21) 99999-9999"
            autoComplete="off"
          />
        </Field>

        <Field label="Placa" htmlFor="cliente-placa">
          <input
            id="cliente-placa"
            className="input tabular uppercase"
            inputMode="text"
            maxLength={8}
            value={client.plate}
            onChange={(event) => updateClient({ plate: event.target.value.toUpperCase() })}
            placeholder="ABC1D23"
            autoComplete="off"
          />
        </Field>

        <Field label="Modelo e ano" htmlFor="cliente-veiculo">
          <input
            id="cliente-veiculo"
            className="input"
            value={client.vehicle}
            onChange={(event) => updateClient({ vehicle: event.target.value })}
            placeholder="Ex.: Chevrolet Onix 1.0 2020"
            autoComplete="off"
          />
        </Field>

        <Field label="Cor" htmlFor="cliente-cor">
          <input
            id="cliente-cor"
            className="input"
            value={client.color}
            onChange={(event) => updateClient({ color: event.target.value })}
            placeholder="Ex.: prata"
            autoComplete="off"
          />
        </Field>

        <Field
          label="Observação curta"
          optional
          htmlFor="cliente-obs"
          className="sm:col-span-2 lg:col-span-3"
          hint="Aparece no PDF e ajuda a lembrar do serviço."
        >
          <textarea
            id="cliente-obs"
            className="input"
            rows={2}
            maxLength={180}
            value={client.notes}
            onChange={(event) => updateClient({ notes: event.target.value })}
            placeholder="Ex.: amassado no para-choque e risco na porta direita"
          />
        </Field>
      </div>
    </section>
  );
}
