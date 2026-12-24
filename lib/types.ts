export type ItemKind = "peca" | "funilaria" | "pintura" | "polimento";
export type ItemGroup = "peca" | "servico";
export type EstimateSource = "web" | "ia" | "tabela";

export interface KindOption {
  value: ItemKind;
  label: string;
  short: string;
  group: ItemGroup;
  helper: string;
}

export const ITEM_KINDS: KindOption[] = [
  {
    value: "peca",
    label: "Peça nova",
    short: "Peça",
    group: "peca",
    helper: "com estimativa de mercado",
  },
  {
    value: "funilaria",
    label: "Recuperação / Funilaria",
    short: "Funilaria",
    group: "servico",
    helper: "serviço de funilaria",
  },
  {
    value: "pintura",
    label: "Pintura",
    short: "Pintura",
    group: "servico",
    helper: "serviço de pintura",
  },
  {
    value: "polimento",
    label: "Polimento",
    short: "Polimento",
    group: "servico",
    helper: "serviço de polimento",
  },
];

export function kindMeta(kind: ItemKind): KindOption {
  return ITEM_KINDS.find((k) => k.value === kind) ?? ITEM_KINDS[0];
}

export function isPart(kind: ItemKind): boolean {
  return kindMeta(kind).group === "peca";
}

export interface PriceEstimate {
  minCents: number;
  maxCents: number;
  suggestedCents: number;
  source: EstimateSource;
  samples?: number;
  reference?: string;
  note?: string;
  searchedAt?: string;
}

export interface BudgetItem {
  id: string;
  kind: ItemKind;
  description: string;
  qty: number;
  /** valor unitário em centavos */
  unitCents: number;
  estimate: PriceEstimate | null;
}

export interface ClientData {
  name: string;
  phone: string;
  plate: string;
  vehicle: string;
  color: string;
  notes: string;
}

export interface CompanyData {
  name: string;
  address: string;
  whatsapp: string;
  cnpj: string;
}

export interface Signatures {
  client: string | null;
  shop: string | null;
}

export interface Orcamento {
  id: string;
  numero: string;
  createdAt: string;
  client: ClientData;
  items: BudgetItem[];
  discountCents: number;
  prazoDias: number;
  acceptance: boolean;
  signatures: Signatures;
  company: CompanyData;
}

export const DEFAULT_COMPANY: CompanyData = {
  name: "Cel-Car Funilaria & Pintura",
  address: "Rua José dos Reis, 2047 — Inhaúma, Rio de Janeiro, RJ — CEP 20760-245",
  whatsapp: "(21) 99469-6822",
  cnpj: "",
};

export const EMPTY_CLIENT: ClientData = {
  name: "",
  phone: "",
  plate: "",
  vehicle: "",
  color: "",
  notes: "",
};

export const EMPTY_SIGNATURES: Signatures = {
  client: null,
  shop: null,
};

export const DEFAULT_PRAZO_DIAS = 7;

export function newItem(kind: ItemKind = "peca"): BudgetItem {
  return {
    id: uid(),
    kind,
    description: "",
    qty: 1,
    unitCents: 0,
    estimate: null,
  };
}

export function onlyDigits(value: string): string {
  return value.replace(/\D/g, "");
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);
}

export function createEmptyOrcamento(numero: string, company: CompanyData): Orcamento {
  return {
    id: uid(),
    numero,
    createdAt: new Date().toISOString(),
    client: { ...EMPTY_CLIENT },
    items: [newItem("peca")],
    discountCents: 0,
    prazoDias: DEFAULT_PRAZO_DIAS,
    acceptance: false,
    signatures: { ...EMPTY_SIGNATURES },
    company: { ...company },
  };
}
