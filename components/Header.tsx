"use client";

import { AlertCircle, CarFront, History, Plus, Settings } from "lucide-react";
import { useOrcamento } from "@/lib/orcamento-store";

interface HeaderProps {
  onNew: () => void;
  onHistory: () => void;
  onSettings: () => void;
}

export function Header({ onNew, onHistory, onSettings }: HeaderProps) {
  const { settings } = useOrcamento();
  const cnpj = settings.cnpj.trim();
  const nameParts = settings.name.trim().split(/\s+/);
  const brandFirst = nameParts[0] || "Cel-Car";
  const brandRest = nameParts.slice(1).join(" ");

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <div className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent text-white shadow-[0_10px_20px_-12px_rgba(238,106,31,0.9)]">
            <CarFront size={21} />
          </div>
          <div className="min-w-0">
            <div className="min-w-0 sm:truncate">
              <span className="block text-[15px] font-bold leading-tight tracking-[-0.01em] sm:hidden">
                {brandFirst}
              </span>
              <span className="hidden text-[15px] font-bold leading-tight tracking-[-0.01em] sm:block">
                {settings.name}
              </span>
              {brandRest ? (
                <span className="mt-0.5 block truncate text-[10.5px] leading-none text-muted sm:hidden">
                  {brandRest}
                </span>
              ) : null}
            </div>
            <div className="hidden truncate text-[11.5px] text-muted sm:block">
              {settings.address}
            </div>
          </div>
        </div>

        <div className="flex flex-none items-center gap-2">
          {cnpj ? (
            <span className="badge badge-neutral hidden lg:inline-flex">CNPJ {cnpj}</span>
          ) : (
            <button
              type="button"
              onClick={onSettings}
              className="badge badge-warn hidden sm:inline-flex"
              title="Adicionar o CNPJ da oficina"
            >
              <AlertCircle size={13} />
              Adicionar CNPJ
            </button>
          )}
          <button
            type="button"
            className="icon-btn"
            onClick={onHistory}
            aria-label="Abrir histórico de orçamentos"
            title="Histórico"
          >
            <History size={18} />
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onSettings}
            aria-label="Abrir configurações da oficina"
            title="Configurações"
          >
            <Settings size={18} />
          </button>
          <button type="button" className="btn btn-outline btn-sm gap-1.5" onClick={onNew}>
            <Plus size={15} />
            <span className="hidden sm:inline">Novo orçamento</span>
            <span className="sm:hidden">Novo</span>
          </button>
        </div>
      </div>
    </header>
  );
}
