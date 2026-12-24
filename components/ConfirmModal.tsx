"use client";

import { useEffect } from "react";
import { AlertTriangle, X, XCircle } from "lucide-react";

export interface ConfirmState {
  title: string;
  description?: string;
  items?: string[];
  tone?: "warn" | "error";
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
}

interface ConfirmModalProps {
  state: ConfirmState | null;
  onClose: () => void;
}

export function ConfirmModal({ state, onClose }: ConfirmModalProps) {
  useEffect(() => {
    if (!state) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [state, onClose]);

  if (!state) return null;

  const isError = state.tone === "error";
  const Icon = isError ? XCircle : AlertTriangle;

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div className="modal !max-w-[440px]" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
        <div className="flex items-start gap-3 px-5 pt-5">
          <div
            className={`flex h-10 w-10 flex-none items-center justify-center rounded-xl ${
              isError ? "bg-[#fdf0ef] text-danger" : "bg-[#fdf3e7] text-[#a4560b]"
            }`}
          >
            <Icon size={20} />
          </div>
          <div className="min-w-0">
            <h2 id="confirm-title" className="text-[16.5px] font-bold leading-snug tracking-[-0.01em]">
              {state.title}
            </h2>
            {state.description ? (
              <p className="mt-1 text-[12.5px] leading-relaxed text-muted">{state.description}</p>
            ) : null}
          </div>
          <button type="button" className="icon-btn ml-auto" onClick={onClose} aria-label="Fechar">
            <X size={17} />
          </button>
        </div>

        {state.items?.length ? (
          <ul className="mt-3 space-y-1.5 px-5">
            {state.items.map((text) => (
              <li key={text} className="flex items-start gap-2 text-[13px] leading-snug text-ink-soft">
                <span className="mt-[7px] h-1 w-1 flex-none rounded-full bg-[#c2cddd]" />
                {text}
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex justify-end gap-2 px-5 pb-5 pt-5">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            {state.cancelLabel ?? "Voltar"}
          </button>
          <button
            type="button"
            className={isError ? "btn btn-navy" : "btn btn-primary"}
            onClick={() => {
              state.onConfirm();
            }}
          >
            {state.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
