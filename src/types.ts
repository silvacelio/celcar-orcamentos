export type ItemType = 'peca' | 'funilaria' | 'pintura' | 'polimento' | 'mao_de_obra';

export type QuoteStatus =
  | 'rascunho'
  | 'aguardando'
  | 'aprovado'
  | 'em_servico'
  | 'pronto'
  | 'entregue'
  | 'recusado';

export type BillingType = 'particular' | 'seguradora';

export type PaymentMethod = 'pix' | 'cartao' | 'dinheiro' | 'transferencia' | 'faturado';

export type DamageKind = 'amassado' | 'risco' | 'quebrado' | 'repintura';

export type DamageSeverity = 'leve' | 'media' | 'grave';

export interface MarketSource {
  url: string;
  title?: string;
}

export interface MarketPriceEstimate {
  min: number;
  max: number;
  suggested: number;
  source: 'mercado' | 'tabela';
  label: string;
  note?: string;
  sources?: MarketSource[];
  fetchedAt: string;
}

export interface QuoteItem {
  id: string;
  tipo: ItemType;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  origemPainel?: string;
  observacao?: string;
  estimativa?: MarketPriceEstimate;
}

export interface VehicleDamage {
  panelId: string;
  panelLabel: string;
  kind: DamageKind;
  severity: DamageSeverity;
  note?: string;
}

export interface InspectionChecklist {
  estepe: boolean;
  macacoChaveRoda: boolean;
  manualChaveReserva: boolean;
  documentos: boolean;
  somMultimidia: boolean;
  tapetes: boolean;
  trianguloExtintor: boolean;
  pertencesRetirados: boolean;
  combustivel: 'reserva' | '1/4' | '1/2' | '3/4' | 'cheio';
  observacoesEntrada: string;
}

export interface ClientInfo {
  nome: string;
  telefone: string;
  documento: string; // CPF or CNPJ
  email: string;
  endereco: string;
}

export interface VehicleInfo {
  marca: string;
  modelo: string;
  ano: string;
  placa: string;
  cor: string;
  codigoTinta: string;
  km: string;
  chassi: string;
  seguradora: string;
  sinistro: string;
}

export interface WorkshopSettings {
  nome: string;
  razaoSocial: string;
  cnpj: string;
  telefone: string;
  whatsappEscritorio: string;
  endereco: string;
  horarioAtendimento: string;
  prazoRetorno: string;
  email: string;
  instagram: string;
  portfolioUrl: string;
  chavePix: string;
  responsavelPadrao: string;
  validadeDiasPadrao: number;
  descontoPixPercent: number;
  parcelasSemJuros: number;
  mostrarCondicoesPagamento: boolean;
  garantiaPadrao: string;
  condicoesPadrao: string;
}

export interface QuoteRecord {
  id: string;
  numero: string;
  createdAt: string;
  updatedAt: string;
  status: QuoteStatus;
  cliente: ClientInfo;
  veiculo: VehicleInfo;
  itens: QuoteItem[];
  avarias: VehicleDamage[];
  checklist: InspectionChecklist;
  tipoAtendimento: BillingType;
  valorFranquia: number;
  descontoTipo: 'valor' | 'percentual';
  descontoValor: number;
  prazoDias: number;
  validadeDias: number;
  formaPagamento: PaymentMethod;
  parcelas: number;
  garantia: string;
  observacoes: string;
  responsavel: string;
  assinaturaCliente: string; // data URL
  assinaturaResponsavel: string; // data URL
  dataAssinatura?: string;
}

export interface DamageAnalysisResult {
  resumo: string;
  gravidade: DamageSeverity;
  prazoSugeridoDias: number;
  observacoes: string;
  itensSugeridos: Array<{
    tipo: ItemType;
    descricao: string;
    quantidade: number;
    valorUnitarioSugerido: number;
    motivo: string;
  }>;
}

export const ITEM_TYPE_META: Record<
  ItemType,
  { label: string; short: string; category: 'peca' | 'servico'; color: string }
> = {
  peca: {
    label: 'Peça nova',
    short: 'Peça',
    category: 'peca',
    color: 'text-slate-700',
  },
  funilaria: {
    label: 'Recuperação / Funilaria',
    short: 'Funilaria',
    category: 'servico',
    color: 'text-amber-800',
  },
  pintura: {
    label: 'Pintura',
    short: 'Pintura',
    category: 'servico',
    color: 'text-blue-800',
  },
  polimento: {
    label: 'Polimento / Estética',
    short: 'Polimento',
    category: 'servico',
    color: 'text-emerald-800',
  },
  mao_de_obra: {
    label: 'Mão de obra / Desmontagem',
    short: 'Mão de obra',
    category: 'servico',
    color: 'text-slate-700',
  },
};

export const STATUS_META: Record<
  QuoteStatus,
  { label: string; dotColor: string; textColor: string; bgColor: string }
> = {
  rascunho: {
    label: 'Rascunho',
    dotColor: 'bg-slate-400',
    textColor: 'text-slate-700',
    bgColor: 'bg-slate-100',
  },
  aguardando: {
    label: 'Aguardando aprovação',
    dotColor: 'bg-amber-500',
    textColor: 'text-amber-800',
    bgColor: 'bg-amber-50',
  },
  aprovado: {
    label: 'Aprovado',
    dotColor: 'bg-blue-600',
    textColor: 'text-blue-800',
    bgColor: 'bg-blue-50',
  },
  em_servico: {
    label: 'Em serviço',
    dotColor: 'bg-[#C81E1E]',
    textColor: 'text-[#991B1B]',
    bgColor: 'bg-red-50',
  },
  pronto: {
    label: 'Pronto para retirada',
    dotColor: 'bg-emerald-600',
    textColor: 'text-emerald-800',
    bgColor: 'bg-emerald-50',
  },
  entregue: {
    label: 'Entregue',
    dotColor: 'bg-slate-700',
    textColor: 'text-slate-800',
    bgColor: 'bg-slate-100',
  },
  recusado: {
    label: 'Recusado',
    dotColor: 'bg-rose-400',
    textColor: 'text-rose-800',
    bgColor: 'bg-rose-50',
  },
};

export const DEFAULT_SETTINGS: WorkshopSettings = {
  nome: 'Cel-Car Funilaria & Pintura',
  razaoSocial: 'Cel-Car Oficina de Funilaria e Pintura Ltda.',
  cnpj: '35.497.152/0001-26',
  telefone: '(21) 99469-6822',
  whatsappEscritorio: '5521994696822',
  endereco: 'Rua José dos Reis, 2047 — Inhaúma, RJ',
  horarioAtendimento: 'Seg à Sex, 8h30 às 17h30',
  prazoRetorno: 'Retorno em até 24h úteis',
  email: 'contato@celcarfunilaria.com.br',
  instagram: '@celcarfunilaria',
  portfolioUrl: '',
  chavePix: '21994696822',
  responsavelPadrao: 'Celio Evangelista',
  validadeDiasPadrao: 10,
  descontoPixPercent: 0,
  parcelasSemJuros: 3,
  mostrarCondicoesPagamento: false,
  garantiaPadrao:
    'Garantia de 12 meses para serviços de pintura e funilaria contra defeitos de aplicação (exceto novas avarias, batidas, produtos químicos agressivos ou desgaste natural). Peças novas seguem a garantia do fabricante.',
  condicoesPadrao:
    'Prazo contado em dias úteis após aprovação do orçamento e chegada das peças. Valores de peças sujeitos a confirmação de estoque e fornecedor no momento da compra.',
};

export const DEFAULT_CHECKLIST: InspectionChecklist = {
  estepe: true,
  macacoChaveRoda: true,
  manualChaveReserva: false,
  documentos: false,
  somMultimidia: true,
  tapetes: true,
  trianguloExtintor: true,
  pertencesRetirados: true,
  combustivel: '1/2',
  observacoesEntrada: '',
};
