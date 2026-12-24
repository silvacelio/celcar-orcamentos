"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type {
  BudgetItem,
  CompanyData,
  ClientData,
  ItemKind,
  Orcamento,
  PriceEstimate,
  Signatures,
} from "@/lib/types";
import { DEFAULT_COMPANY, DEFAULT_PRAZO_DIAS, createEmptyOrcamento, newItem } from "@/lib/types";
import { computeTotals, type Totals } from "@/lib/calcs";
import {
  clearDraft,
  loadDraft,
  loadSettings,
  nextNumero,
  saveDraft,
  saveSettings,
} from "@/lib/storage";

interface OrcamentoContextValue {
  ready: boolean;
  orcamento: Orcamento;
  settings: CompanyData;
  totals: Totals;
  updateClient: (patch: Partial<ClientData>) => void;
  addItem: (kind?: ItemKind) => string;
  updateItem: (id: string, patch: Partial<BudgetItem>) => void;
  removeItem: (id: string) => void;
  applyEstimate: (id: string, estimate: PriceEstimate) => void;
  useSuggestedPrice: (id: string) => void;
  setDiscount: (cents: number) => void;
  setPrazo: (days: number) => void;
  setAcceptance: (value: boolean) => void;
  setSignature: (which: keyof Signatures, data: string | null) => void;
  newOrcamento: () => void;
  loadOrcamento: (orcamento: Orcamento) => void;
  updateCompany: (patch: Partial<CompanyData>) => void;
  resetCompany: () => void;
}

const OrcamentoContext = createContext<OrcamentoContextValue | null>(null);

const PLACEHOLDER = createEmptyOrcamento("", DEFAULT_COMPANY);

export function OrcamentoProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [settings, setSettings] = useState<CompanyData>(DEFAULT_COMPANY);
  const [orcamento, setOrcamento] = useState<Orcamento | null>(null);

  useEffect(() => {
    const storedSettings = loadSettings();
    setSettings(storedSettings);
    const draft = loadDraft();
    if (draft && Array.isArray(draft.items)) {
      setOrcamento({ ...draft, company: storedSettings });
    } else {
      setOrcamento(createEmptyOrcamento(nextNumero(), storedSettings));
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready || !orcamento) return;
    const timer = setTimeout(() => saveDraft(orcamento), 400);
    return () => clearTimeout(timer);
  }, [orcamento, ready]);

  const totals = useMemo(
    () => computeTotals(orcamento?.items ?? [], orcamento?.discountCents ?? 0),
    [orcamento?.items, orcamento?.discountCents]
  );

  const patchOrcamento = useCallback((fn: (o: Orcamento) => Orcamento) => {
    setOrcamento((current) => (current ? fn(current) : current));
  }, []);

  const updateClient = useCallback(
    (patch: Partial<ClientData>) => {
      patchOrcamento((o) => ({ ...o, client: { ...o.client, ...patch } }));
    },
    [patchOrcamento]
  );

  const addItem = useCallback(
    (kind: ItemKind = "peca") => {
      const item = newItem(kind);
      setOrcamento((current) =>
        current ? { ...current, items: [...current.items, item] } : current
      );
      return item.id;
    },
    []
  );

  const updateItem = useCallback(
    (id: string, patch: Partial<BudgetItem>) => {
      patchOrcamento((o) => ({
        ...o,
        items: o.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }));
    },
    [patchOrcamento]
  );

  const removeItem = useCallback(
    (id: string) => {
      patchOrcamento((o) => {
        const items = o.items.filter((item) => item.id !== id);
        return { ...o, items: items.length ? items : [newItem("peca")] };
      });
    },
    [patchOrcamento]
  );

  const applyEstimate = useCallback(
    (id: string, estimate: PriceEstimate) => {
      patchOrcamento((o) => ({
        ...o,
        items: o.items.map((item) =>
          item.id === id
            ? {
                ...item,
                estimate,
                unitCents: item.unitCents > 0 ? item.unitCents : estimate.suggestedCents,
              }
            : item
        ),
      }));
    },
    [patchOrcamento]
  );

  const useSuggestedPrice = useCallback(
    (id: string) => {
      patchOrcamento((o) => ({
        ...o,
        items: o.items.map((item) =>
          item.id === id && item.estimate
            ? { ...item, unitCents: item.estimate.suggestedCents }
            : item
        ),
      }));
    },
    [patchOrcamento]
  );

  const setDiscount = useCallback(
    (cents: number) => {
      patchOrcamento((o) => ({
        ...o,
        discountCents: Math.max(0, Math.round(cents || 0)),
      }));
    },
    [patchOrcamento]
  );

  const setPrazo = useCallback(
    (days: number) => {
      patchOrcamento((o) => ({
        ...o,
        prazoDias: Math.min(365, Math.max(1, Math.round(days || DEFAULT_PRAZO_DIAS))),
      }));
    },
    [patchOrcamento]
  );

  const setAcceptance = useCallback(
    (value: boolean) => {
      patchOrcamento((o) => ({ ...o, acceptance: value }));
    },
    [patchOrcamento]
  );

  const setSignature = useCallback(
    (which: keyof Signatures, data: string | null) => {
      patchOrcamento((o) => ({
        ...o,
        signatures: { ...o.signatures, [which]: data },
      }));
    },
    [patchOrcamento]
  );

  const newOrcamento = useCallback(() => {
    clearDraft();
    setOrcamento(createEmptyOrcamento(nextNumero(), settings));
  }, [settings]);

  const loadOrcamento = useCallback(
    (incoming: Orcamento) => {
      setOrcamento({ ...incoming, company: settings });
    },
    [settings]
  );

  const updateCompany = useCallback((patch: Partial<CompanyData>) => {
    setSettings((current) => {
      const next = { ...current, ...patch };
      saveSettings(next);
      return next;
    });
    patchOrcamento((o) => ({ ...o, company: { ...o.company, ...patch } }));
  }, [patchOrcamento]);

  const resetCompany = useCallback(() => {
    setSettings((current) => {
      const next = { ...DEFAULT_COMPANY };
      saveSettings(next);
      return next;
    });
    patchOrcamento((o) => ({ ...o, company: { ...DEFAULT_COMPANY } }));
  }, [patchOrcamento]);

  const value = useMemo<OrcamentoContextValue>(() => {
    const current = orcamento ?? PLACEHOLDER;
    return {
      ready,
      orcamento: current,
      settings,
      totals,
      updateClient,
      addItem,
      updateItem,
      removeItem,
      applyEstimate,
      useSuggestedPrice,
      setDiscount,
      setPrazo,
      setAcceptance,
      setSignature,
      newOrcamento,
      loadOrcamento,
      updateCompany,
      resetCompany,
    };
  }, [
    ready,
    orcamento,
    settings,
    totals,
    updateClient,
    addItem,
    updateItem,
    removeItem,
    applyEstimate,
    useSuggestedPrice,
    setDiscount,
    setPrazo,
    setAcceptance,
    setSignature,
    newOrcamento,
    loadOrcamento,
    updateCompany,
    resetCompany,
  ]);

  return (
    <OrcamentoContext.Provider value={value}>
      {children}
    </OrcamentoContext.Provider>
  );
}

export function useOrcamento(): OrcamentoContextValue {
  const context = useContext(OrcamentoContext);
  if (!context) {
    throw new Error("useOrcamento deve ser usado dentro de OrcamentoProvider");
  }
  return context;
}
