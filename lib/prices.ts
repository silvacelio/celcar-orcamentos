/**
 * Tabela de referência usada quando a busca online e a IA falham.
 * Valores aproximados do mercado brasileiro (peça instalada/entregue), em reais.
 * Serve apenas como faixa inicial — nunca como preço final.
 */

interface Range {
  keys: string[];
  min: number;
  max: number;
}

const PART_RANGES: Range[] = [
  { keys: ["parachoque traseiro", "para-choque traseiro", "parachoque tras"], min: 280, max: 900 },
  { keys: ["parachoque", "para-choque", "para choque"], min: 300, max: 950 },
  { keys: ["capo", "capô"], min: 550, max: 2000 },
  { keys: ["porta"], min: 400, max: 1500 },
  { keys: ["paralama", "para-lama", "para lama"], min: 300, max: 1100 },
  { keys: ["farol de milha", "milha"], min: 90, max: 320 },
  { keys: ["farol"], min: 180, max: 750 },
  { keys: ["lanterna"], min: 90, max: 380 },
  { keys: ["retrovisor", "espelho"], min: 80, max: 350 },
  { keys: ["grade"], min: 150, max: 600 },
  { keys: ["parabrisa", "para-brisa", "para brisa"], min: 250, max: 900 },
  { keys: ["vidro"], min: 120, max: 600 },
  { keys: ["palanca", "alavanca"], min: 60, max: 250 },
  { keys: ["filtro de oleo", "filtro de óleo"], min: 25, max: 70 },
  { keys: ["filtro de ar", "filtro"], min: 40, max: 120 },
  { keys: ["pastilha"], min: 80, max: 250 },
  { keys: ["disco de freio", "disco"], min: 120, max: 400 },
  { keys: ["amortecedor"], min: 180, max: 550 },
  { keys: ["pneu", "pneu aro"], min: 250, max: 900 },
  { keys: ["bateria"], min: 250, max: 650 },
  { keys: ["radiador"], min: 200, max: 700 },
  { keys: ["condensador", "ar condicionado"], min: 250, max: 900 },
  { keys: ["bomba de combustivel", "bomba de combustível"], min: 200, max: 700 },
  { keys: ["sensor"], min: 80, max: 300 },
];

const SERVICE_RANGES: Range[] = [
  { keys: ["polimento"], min: 120, max: 350 },
  { keys: ["pintura"], min: 350, max: 900 },
  { keys: ["funilaria"], min: 250, max: 700 },
];

const LUXURY_BRANDS = [
  "bmw",
  "mercedes",
  "audi",
  "volvo",
  "land rover",
  "porsche",
  "lexus",
  "jaguar",
  "ferrari",
];

export interface LocalEstimate {
  minCents: number;
  maxCents: number;
  suggestedCents: number;
  note: string;
}

function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function vehicleMultiplier(vehicle: string): number {
  const normalized = normalize(vehicle);
  return LUXURY_BRANDS.some((brand) => normalized.includes(brand)) ? 1.8 : 1;
}

function roundToStore(cents: number): number {
  if (cents <= 0) return 0;
  const step = cents >= 20000 ? 1000 : 500;
  return Math.max(step, Math.round(cents / step) * step);
}

export function localEstimate(
  description: string,
  vehicle: string,
  kind: string
): LocalEstimate {
  const normalized = normalize(description);
  const table = kind === "peca" ? PART_RANGES : SERVICE_RANGES;
  let min = kind === "peca" ? 150 : 180;
  let max = kind === "peca" ? 800 : 600;

  for (const entry of table) {
    if (entry.keys.some((key) => normalized.includes(key))) {
      min = entry.min;
      max = entry.max;
      break;
    }
  }

  const multiplier = vehicleMultiplier(vehicle);
  min = Math.round(min * multiplier);
  max = Math.round(max * multiplier);

  const midCents = Math.round(((min + max) / 2) * 100);
  return {
    minCents: Math.round(min * 100),
    maxCents: Math.round(max * 100),
    suggestedCents: roundToStore(midCents),
    note: "Faixa de referência interna. Confirme o valor com o fornecedor antes de fechar.",
  };
}

export function roundToStoreCents(cents: number): number {
  return roundToStore(cents);
}
