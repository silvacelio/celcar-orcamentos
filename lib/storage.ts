import type { CompanyData, Orcamento } from "./types";
import { DEFAULT_COMPANY } from "./types";

const DRAFT_KEY = "celcar.orcamento.rascunho.v1";
const SETTINGS_KEY = "celcar.orcamento.ajustes.v1";
const SEQ_KEY = "celcar.orcamento.sequencia.v1";

function isBrowser(): boolean {
  return typeof window !== "undefined" && !!window.localStorage;
}

export function readJson<T>(key: string, fallback: T): T {
  if (!isBrowser()) return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage cheio ou bloqueado: o app segue funcionando */
  }
}

export function removeKey(key: string): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    /* ignore */
  }
}

/* ---------- número do orçamento ---------- */

function yearMonth(): { yymm: string } {
  const now = new Date();
  const yymm = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  return { yymm };
}

/** Gera o próximo número no formato OC-2612-0001. */
export function nextNumero(): string {
  const { yymm } = yearMonth();
  const seq = readJson<Record<string, number>>(SEQ_KEY, {});
  const next = (seq[yymm] ?? 0) + 1;
  seq[yymm] = next;
  writeJson(SEQ_KEY, seq);
  return `OC-${yymm}-${String(next).padStart(4, "0")}`;
}

/* ---------- rascunho ---------- */

export interface DraftEnvelope {
  orcamento: Orcamento;
  savedAt: string;
}

export function saveDraft(orcamento: Orcamento): void {
  writeJson(DRAFT_KEY, { orcamento, savedAt: new Date().toISOString() });
}

export function loadDraft(): Orcamento | null {
  const data = readJson<DraftEnvelope | null>(DRAFT_KEY, null);
  if (!data?.orcamento) return null;
  return data.orcamento;
}

export function loadDraftSavedAt(): string | null {
  const data = readJson<DraftEnvelope | null>(DRAFT_KEY, null);
  return data?.savedAt ?? null;
}

export function clearDraft(): void {
  removeKey(DRAFT_KEY);
}

/* ---------- dados da empresa ---------- */

export function loadSettings(): CompanyData {
  const stored = readJson<Partial<CompanyData>>(SETTINGS_KEY, {});
  return { ...DEFAULT_COMPANY, ...stored };
}

export function saveSettings(settings: CompanyData): void {
  writeJson(SETTINGS_KEY, settings);
}

export function resetSettings(): CompanyData {
  removeKey(SETTINGS_KEY);
  return { ...DEFAULT_COMPANY };
}
