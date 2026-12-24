"use client";

import { useState } from "react";
import {
  AlertTriangle,
  Hammer,
  Loader2,
  Package,
  Paintbrush,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import type {
  BudgetItem,
  EstimateSource,
  ItemKind,
  PriceEstimate,
} from "@/lib/types";
import { ITEM_KINDS, kindMeta } from "@/lib/types";
import { brl, itemSubtotal } from "@/lib/money";
import { useOrcamento } from "@/lib/orcamento-store";
import { Field } from "./Field";
import { MoneyInput } from "./MoneyInput";

const KIND_ICONS: Record<ItemKind, typeof Package> = {
  peca: Package,
  funilaria: Hammer,
  pintura: Paintbrush,
  polimento: Sparkles,
};

const PLACEHOLDERS: Record<ItemKind, string> = {
  peca: "Ex.: para-choque dianteiro",
  funilaria: "Ex.: funilaria do para-choque dianteiro",
  pintura: "Ex.: pintura da porta dianteira direita",
  polimento: "Ex.: polimento do capô",
};

const SOURCE_LABELS: Record<EstimateSource, string> = {
  web: "anúncios de mercado",
  ia: "estimativa por IA",
  tabela: "tabela interna de referência",
};

interface ItemCardProps {
  item: BudgetItem;
  index: number;
  vehicle: string;
  canRemove: boolean;
  onChange: (patch: Partial<BudgetItem>) => void;
  onRemove: () => void;
  onApplyEstimate: (estimate: PriceEstimate) => void;
  onUseSuggested: () => void;
  onErrorFocus: () => void;
}

function ItemCard({
  item,
  index,
  vehicle,
  canRemove,
  onChange,
  onRemove,
  onApplyEstimate,
  onUseSuggested,
  onErrorFocus,
}: ItemCardProps) {
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const KindIcon = KIND_ICONS[item.kind];

  async function searchPrice() {
    const description = item.description.trim();
    if (!description || searching) return;
    setSearching(true);
    setError(null);
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      const response = await fetch("/api/market-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, vehicle, kind: item.kind }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!response.ok) throw new Error("Falha na consulta");
      const data = await response.json();
      if (!data?.ok || !data.suggestedCents) throw new Error("Sem estimativa");
      const estimate: PriceEstimate = {
        minCents: Math.round(data.minCents),
        maxCents: Math.round(data.maxCents),
        suggestedCents: Math.round(data.suggestedCents),
        source: data.source as EstimateSource,
        samples: data.samples,
        reference: data.reference,
        note: data.note,
        searchedAt: new Date().toISOString(),
      };
      onApplyEstimate(estimate);
    } catch {
      setError("Não foi possível consultar agora. Digite o valor manualmente.");
      onErrorFocus();
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className="item-card">
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-muted">
            <span className="text-ink-soft">Item {index + 1}</span>
            <span className="text-line">·</span>
            <KindIcon size={13} className="text-accent" />
            <span>{kindMeta(item.kind).label}</span>
          </div>
          <button
            type="button"
            className="icon-btn !h-8 !w-8"
            onClick={onRemove}
            disabled={!canRemove}
            title="Remover item"
            aria-label={`Remover item ${index + 1}`}
          >
            <Trash2 size={15} />
          </button>
        </div>

        <div className="grid gap-2 sm:grid-cols-[168px_minmax(0,1fr)]">
          <select
            className="input"
            value={item.kind}
            onChange={(event) => onChange({ kind: event.target.value as ItemKind })}
            aria-label="Tipo do item"
          >
            {ITEM_KINDS.map((kind) => (
              <option key={kind.value} value={kind.value}>
                {kind.label}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <input
              className="input min-w-0 flex-1"
              value={item.description}
              onChange={(event) => onChange({ description: event.target.value })}
              placeholder={PLACEHOLDERS[item.kind]}
              aria-label="Descrição do item"
            />
            <button
              type="button"
              className="btn btn-outline btn-sm flex-none px-3"
              onClick={searchPrice}
              disabled={!item.description.trim() || searching}
              aria-label="Buscar valor de mercado"
              title="Consultar uma faixa de preço estimada no mercado"
            >
              {searching ? (
                <Loader2 size={15} className="spin" />
              ) : (
                <Search size={15} />
              )}
              <span className="hidden sm:inline">{searching ? "Buscando…" : "Valor de mercado"}</span>
            </button>
          </div>
        </div>

        <div className="grid gap-2 sm:grid-cols-[86px_160px_minmax(0,1fr)] sm:items-end">
          <Field label="Qtd">
            <input
              className="input tabular"
              type="number"
              min={1}
              max={999}
              value={item.qty}
              onChange={(event) => onChange({ qty: Math.max(1, Math.round(Number(event.target.value) || 1)) })}
              aria-label="Quantidade"
            />
          </Field>
          <Field label="Valor unitário">
            <MoneyInput
              id={`unit-${item.id}`}
              cents={item.unitCents}
              onCents={(cents) => onChange({ unitCents: cents })}
              ariaLabel={`Valor unitário do item ${index + 1}`}
            />
          </Field>
          <div className="flex h-[42px] items-center justify-between gap-2 rounded-xl bg-[#f6f9fc] px-3 sm:justify-end">
            <span className="text-[11.5px] font-semibold text-muted">Subtotal</span>
            <span className="text-[15px] font-bold tabular text-ink">
              {brl(itemSubtotal(item))}
            </span>
          </div>
        </div>

        {error ? (
          <p className="flex items-start gap-1.5 text-[12px] text-danger">
            <AlertTriangle size={14} className="mt-0.5 flex-none" />
            {error}
          </p>
        ) : null}

        {item.estimate ? (
          <div className="estimate-banner">
            <Sparkles size={14} className="flex-none text-accent" />
            <span className="font-semibold">Estimativa de mercado</span>
            <span className="tabular">
              {brl(item.estimate.minCents)} – {brl(item.estimate.maxCents)}
            </span>
            <span className="text-[#8a6a45]">
              sugerido <strong className="tabular">{brl(item.estimate.suggestedCents)}</strong>
            </span>
            {item.unitCents !== item.estimate.suggestedCents ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm px-2 py-1 text-[11.5px]"
                onClick={onUseSuggested}
              >
                Usar sugerido
              </button>
            ) : null}
            <span className="badge badge-warn">sujeito a confirmação de estoque/fornecedor</span>
            <span className="w-full text-[11px] leading-snug text-[#8a6a45]">
              Fonte: {SOURCE_LABELS[item.estimate.source]}
              {item.estimate.samples ? ` · ${item.estimate.samples} referências` : ""}. Você pode
              digitar outro valor.
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function ItemsSection() {
  const { orcamento, addItem, updateItem, removeItem, applyEstimate, useSuggestedPrice } =
    useOrcamento();

  function focusUnitPrice(id: string) {
    const el = document.getElementById(`unit-${id}`);
    if (el instanceof HTMLElement) el.focus();
  }

  return (
    <section className="card">
      <div className="card-head">
        <div className="step">2</div>
        <div className="min-w-0 flex-1">
          <h2 className="card-title">Itens do orçamento</h2>
          <p className="card-sub">
            Peças, funilaria, pintura e polimento. O subtotal é calculado sozinho.
          </p>
        </div>
        <span className="badge badge-neutral hidden sm:inline-flex">
          {orcamento.items.length} {orcamento.items.length === 1 ? "item" : "itens"}
        </span>
      </div>

      <div className="space-y-2.5 p-4">
        {orcamento.items.map((item, index) => (
          <ItemCard
            key={item.id}
            item={item}
            index={index}
            vehicle={orcamento.client.vehicle}
            canRemove={orcamento.items.length > 1}
            onChange={(patch) => {
              if (
                "description" in patch &&
                (patch.description ?? "").trim() !== item.description.trim()
              ) {
                updateItem(item.id, { ...patch, estimate: null });
              } else {
                updateItem(item.id, patch);
              }
            }}
            onRemove={() => removeItem(item.id)}
            onApplyEstimate={(estimate) => applyEstimate(item.id, estimate)}
            onUseSuggested={() => useSuggestedPrice(item.id)}
            onErrorFocus={() => focusUnitPrice(item.id)}
          />
        ))}

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <span className="text-[12px] font-medium text-muted">Adicionar:</span>
          {ITEM_KINDS.map((kind) => {
            const Icon = KIND_ICONS[kind.value];
            return (
              <button
                key={kind.value}
                type="button"
                className="btn btn-outline btn-sm gap-1.5"
                onClick={() => addItem(kind.value)}
              >
                <Plus size={14} />
                <Icon size={14} className="text-accent" />
                {kind.short}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
