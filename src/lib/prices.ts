import type { ItemType, MarketPriceEstimate } from '../types.js';

interface RefEntry {
  keywords: string[];
  label: string;
  min: number;
  max: number;
}

const SERVICE_TABLE: Record<Exclude<ItemType, 'peca'>, RefEntry[]> = {
  pintura: [
    { keywords: ['para-choque', 'parachoque', 'choque'], label: 'Pintura de para-choque (peça)', min: 450, max: 780 },
    { keywords: ['capo', 'capô'], label: 'Pintura de capô (peça)', min: 550, max: 980 },
    { keywords: ['teto'], label: 'Pintura de teto (peça)', min: 700, max: 1250 },
    { keywords: ['porta-malas', 'tampa traseira', 'tampa'], label: 'Pintura de tampa traseira', min: 500, max: 850 },
    { keywords: ['porta'], label: 'Pintura de porta (unidade)', min: 480, max: 820 },
    { keywords: ['para-lama', 'paralama'], label: 'Pintura de para-lama (unidade)', min: 420, max: 720 },
    { keywords: ['lateral', 'caixa de ar'], label: 'Pintura de lateral traseira', min: 550, max: 950 },
    { keywords: ['retrovisor', 'espelho', 'capa'], label: 'Pintura de capa de retrovisor', min: 140, max: 280 },
    { keywords: ['roda'], label: 'Pintura / reforma de roda (unidade)', min: 180, max: 360 },
    { keywords: ['alongamento', 'degrade', 'esfumado'], label: 'Alongamento / difusão de cor', min: 220, max: 420 },
  ],
  funilaria: [
    { keywords: ['para-choque', 'parachoque', 'recupera'], label: 'Recuperação de para-choque plástico', min: 280, max: 620 },
    { keywords: ['capo', 'capô'], label: 'Funilaria / alinhamento de capô', min: 380, max: 880 },
    { keywords: ['teto', 'granizo'], label: 'Funilaria de teto', min: 550, max: 1300 },
    { keywords: ['porta-malas', 'tampa'], label: 'Recuperação de tampa traseira', min: 350, max: 790 },
    { keywords: ['porta'], label: 'Funilaria de porta (unidade)', min: 320, max: 780 },
    { keywords: ['para-lama', 'paralama'], label: 'Funilaria de para-lama', min: 280, max: 680 },
    { keywords: ['lateral', 'longarina', 'painel'], label: 'Funilaria de lateral / painel', min: 480, max: 1200 },
    { keywords: ['martelinho', 'desamassar'], label: 'Martelinho de ouro (por peça)', min: 180, max: 420 },
  ],
  polimento: [
    { keywords: ['vitrifica'], label: 'Vitrificação cerâmica completa', min: 850, max: 1800 },
    { keywords: ['cristaliza'], label: 'Cristalização / selante de pintura', min: 380, max: 720 },
    { keywords: ['farol', 'farois', 'lente'], label: 'Revitalização de faróis (par)', min: 140, max: 280 },
    { keywords: ['tecnico', 'completo', 'geral', 'espelhamento'], label: 'Polimento técnico completo', min: 480, max: 980 },
    { keywords: ['comercial', 'higieniza'], label: 'Polimento comercial / simples', min: 280, max: 520 },
  ],
  mao_de_obra: [
    { keywords: ['desmontagem', 'montagem'], label: 'Desmontagem e montagem de peças', min: 180, max: 450 },
    { keywords: ['alinhamento', 'frente'], label: 'Alinhamento de frente / painel', min: 320, max: 780 },
    { keywords: ['solda', 'estiramento', 'ciborg'], label: 'Trabalho de esticador / solda MIG', min: 450, max: 1100 },
    { keywords: ['vedacao', 'infiltra'], label: 'Vedação e regulagem de porta', min: 160, max: 360 },
  ],
};

const DEFAULT_SERVICE_RANGE: Record<Exclude<ItemType, 'peca'>, { label: string; min: number; max: number }> = {
  pintura: { label: 'Pintura por peça/painel (ref.)', min: 450, max: 820 },
  funilaria: { label: 'Funilaria / recuperação por peça (ref.)', min: 320, max: 750 },
  polimento: { label: 'Polimento por peça / serviço (ref.)', min: 180, max: 520 },
  mao_de_obra: { label: 'Mão de obra especializada (ref.)', min: 220, max: 540 },
};

const PARTS_TABLE: RefEntry[] = [
  { keywords: ['para-choque dianteiro', 'parachoque dianteiro'], label: 'Para-choque dianteiro (reposição)', min: 380, max: 1150 },
  { keywords: ['para-choque traseiro', 'parachoque traseiro'], label: 'Para-choque traseiro (reposição)', min: 340, max: 980 },
  { keywords: ['para-choque', 'parachoque'], label: 'Para-choque (reposição)', min: 350, max: 1050 },
  { keywords: ['farol milha', 'neblina'], label: 'Farol de milha / neblina (un.)', min: 140, max: 420 },
  { keywords: ['farol'], label: 'Farol principal (unidade)', min: 380, max: 1450 },
  { keywords: ['lanterna'], label: 'Lanterna traseira (unidade)', min: 220, max: 860 },
  { keywords: ['capo', 'capô'], label: 'Capô novo (chapa reposição)', min: 780, max: 1950 },
  { keywords: ['para-lama', 'paralama'], label: 'Para-lama dianteiro (unidade)', min: 320, max: 890 },
  { keywords: ['porta'], label: 'Folha / porta completa (reposição)', min: 850, max: 2400 },
  { keywords: ['grade'], label: 'Grade frontal / inferior', min: 160, max: 620 },
  { keywords: ['retrovisor'], label: 'Retrovisor completo (unidade)', min: 210, max: 780 },
  { keywords: ['para-brisa', 'parabrisa'], label: 'Para-brisa com instalação', min: 650, max: 1650 },
  { keywords: ['alma'], label: 'Alma / reforço de para-choque', min: 260, max: 780 },
  { keywords: ['guia', 'suporte'], label: 'Guia / suporte de para-choque', min: 45, max: 180 },
  { keywords: ['radiador', 'condensador'], label: 'Radiador / condensador', min: 420, max: 1200 },
  { keywords: ['friso', 'emblema', 'moldura'], label: 'Friso / moldura / acabamento', min: 65, max: 290 },
  { keywords: ['tinta', 'verniz', 'primer', 'material'], label: 'Material de pintura / verniz', min: 180, max: 520 },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function lookupReferencePrice(tipo: ItemType, descricao: string): MarketPriceEstimate {
  const norm = normalize(descricao);
  const now = new Date().toISOString();

  if (tipo === 'peca') {
    const match = PARTS_TABLE.find((entry) =>
      entry.keywords.some((kw) => norm.includes(normalize(kw)))
    );
    const min = match ? match.min : 180;
    const max = match ? match.max : 680;
    const suggested = Math.round(((min + max) / 2) / 10) * 10;
    return {
      min,
      max,
      suggested,
      source: 'tabela',
      label: match ? match.label : 'Tabela interna de peças (estimativa geral)',
      note: 'Estimativa — sujeito a confirmação de estoque/fornecedor',
      fetchedAt: now,
    };
  }

  const list = SERVICE_TABLE[tipo];
  const match = list.find((entry) =>
    entry.keywords.some((kw) => norm.includes(normalize(kw)))
  );
  const range = match ?? DEFAULT_SERVICE_RANGE[tipo];
  const suggested = Math.round(((range.min + range.max) / 2) / 10) * 10;

  return {
    min: range.min,
    max: range.max,
    suggested,
    source: 'tabela',
    label: range.label,
    note: 'Estimativa — sujeito a confirmação de estoque/fornecedor',
    fetchedAt: now,
  };
}

export interface ServiceKit {
  id: string;
  nome: string;
  resumo: string;
  prazoDias: number;
  itens: Array<{
    tipo: ItemType;
    descricao: string;
    quantidade: number;
    valorUnitario: number;
  }>;
}

export const SERVICE_KITS: ServiceKit[] = [
  {
    id: 'parachoque-completo',
    nome: 'Para-choque + Pintura',
    resumo: 'Recuperação plástica, preparação, pintura automotiva e montagem.',
    prazoDias: 3,
    itens: [
      { tipo: 'funilaria', descricao: 'Recuperação de para-choque plástico', quantidade: 1, valorUnitario: 340 },
      { tipo: 'pintura', descricao: 'Pintura de para-choque com verniz alto sólidos', quantidade: 1, valorUnitario: 580 },
      { tipo: 'mao_de_obra', descricao: 'Desmontagem, alinhamento e montagem do para-choque', quantidade: 1, valorUnitario: 180 },
    ],
  },
  {
    id: 'lateral-2-pecas',
    nome: 'Reparo Lateral (2 peças)',
    resumo: 'Funilaria e pintura combinada para porta e para-lama com difusão de cor.',
    prazoDias: 5,
    itens: [
      { tipo: 'funilaria', descricao: 'Funilaria / alinhamento de porta', quantidade: 1, valorUnitario: 420 },
      { tipo: 'pintura', descricao: 'Pintura de porta + para-lama (par)', quantidade: 2, valorUnitario: 540 },
      { tipo: 'pintura', descricao: 'Alongamento / difusão de cor para tonalização', quantidade: 1, valorUnitario: 260 },
      { tipo: 'polimento', descricao: 'Polimento de acabamento e nivelamento', quantidade: 1, valorUnitario: 180 },
    ],
  },
  {
    id: 'polimento-vitrificacao',
    nome: 'Polimento Técnico + Vitrificação',
    resumo: 'Descontaminação, correção de verniz em etapas e proteção cerâmica.',
    prazoDias: 2,
    itens: [
      { tipo: 'polimento', descricao: 'Polimento técnico em 3 etapas com descontaminação', quantidade: 1, valorUnitario: 680 },
      { tipo: 'polimento', descricao: 'Vitrificação cerâmica de pintura', quantidade: 1, valorUnitario: 890 },
    ],
  },
  {
    id: 'revitalizacao-farois',
    nome: 'Revitalização de Faróis + Polimento',
    resumo: 'Lixamento técnico, verniz UV nos faróis e cristalização rápida.',
    prazoDias: 1,
    itens: [
      { tipo: 'polimento', descricao: 'Revitalização de faróis com proteção UV (par)', quantidade: 1, valorUnitario: 220 },
      { tipo: 'polimento', descricao: 'Cristalização / selante de pintura', quantidade: 1, valorUnitario: 460 },
    ],
  },
];
