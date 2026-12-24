"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { useOrcamento } from "@/lib/orcamento-store";
import { DEFAULT_COMPANY, type CompanyData } from "@/lib/types";
import { Field } from "./Field";

function maskCnpj(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 14);
  return digits
    .replace(/(\d{2})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
}

export function SettingsModal({ open, onClose }: SettingsModalProps) {
  const { settings, updateCompany, resetCompany } = useOrcamento();
  const [form, setForm] = useState<CompanyData>(settings);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    if (open) {
      setForm(settings);
      setFeedback("");
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const save = () => {
    updateCompany({
      name: form.name.trim() || settings.name,
      address: form.address.trim(),
      whatsapp: form.whatsapp.trim(),
      cnpj: form.cnpj.trim(),
    });
    setFeedback("Dados salvos neste aparelho.");
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="flex items-start justify-between gap-4 px-5 pt-5">
          <div>
            <h2 id="settings-title" className="text-[18px] font-bold tracking-[-0.01em]">
              Dados da oficina
            </h2>
            <p className="mt-1 text-[12.5px] leading-snug text-muted">
              Estes dados aparecem no cabeçalho do PDF e nas mensagens. Ficam salvos neste
              aparelho.
            </p>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
            <X size={18} />
          </button>
        </div>

        <div className="grid gap-3 px-5 py-4">
          <Field label="Nome da empresa" htmlFor="empresa-nome">
            <input
              id="empresa-nome"
              className="input"
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
          </Field>
          <Field label="Endereço completo" htmlFor="empresa-endereco">
            <input
              id="empresa-endereco"
              className="input"
              value={form.address}
              onChange={(event) => setForm({ ...form, address: event.target.value })}
            />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="WhatsApp" htmlFor="empresa-whatsapp" hint="Com DDD, ex.: (21) 99999-9999">
              <input
                id="empresa-whatsapp"
                className="input tabular"
                inputMode="tel"
                value={form.whatsapp}
                onChange={(event) => setForm({ ...form, whatsapp: event.target.value })}
              />
            </Field>
            <Field label="CNPJ" htmlFor="empresa-cnpj" hint="Opcional; aparece no rodapé do orçamento.">
              <input
                id="empresa-cnpj"
                className="input tabular"
                inputMode="numeric"
                value={form.cnpj}
                onChange={(event) => setForm({ ...form, cnpj: maskCnpj(event.target.value) })}
                placeholder="00.000.000/0000-00"
              />
            </Field>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-4">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              resetCompany();
              setForm({ ...DEFAULT_COMPANY });
              setFeedback("Dados restaurados para o padrão.");
            }}
          >
            Restaurar padrão
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={save}>
              Salvar dados
            </button>
          </div>
        </div>
        {feedback ? (
          <p className="px-5 pb-4 text-[11.5px] text-muted">{feedback}</p>
        ) : null}
      </div>
    </div>
  );
}
