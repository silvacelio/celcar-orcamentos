import {
  DEFAULT_CHECKLIST,
  ITEM_TYPE_META,
  type QuoteRecord,
  type WorkshopSettings,
} from '../types';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
}

export function formatDateBR(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('pt-BR');
}

export function formatDateTimeBR(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function addDaysBR(iso: string, days: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  d.setDate(d.getDate() + Math.max(0, days));
  return d.toLocaleDateString('pt-BR');
}

export function generateQuoteNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const seq = String(Math.floor(100 + Math.random() * 900));
  return `CC-${yy}${mm}-${seq}`;
}

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function createEmptyQuote(settings: WorkshopSettings): QuoteRecord {
  const now = new Date().toISOString();
  return {
    id: createId('orc'),
    numero: generateQuoteNumber(),
    createdAt: now,
    updatedAt: now,
    status: 'rascunho',
    cliente: {
      nome: '',
      telefone: '',
      documento: '',
      email: '',
      endereco: '',
    },
    veiculo: {
      marca: '',
      modelo: '',
      ano: '',
      placa: '',
      cor: '',
      codigoTinta: '',
      km: '',
      chassi: '',
      seguradora: '',
      sinistro: '',
    },
    itens: [],
    avarias: [],
    checklist: { ...DEFAULT_CHECKLIST },
    tipoAtendimento: 'particular',
    valorFranquia: 0,
    descontoTipo: 'valor',
    descontoValor: 0,
    prazoDias: 5,
    validadeDias: settings.validadeDiasPadrao || 10,
    formaPagamento: 'pix',
    parcelas: 1,
    garantia: settings.garantiaPadrao,
    observacoes: settings.condicoesPadrao,
    responsavel: settings.responsavelPadrao,
    assinaturaCliente: '',
    assinaturaResponsavel: '',
  };
}

export interface QuoteTotals {
  subtotalPecas: number;
  subtotalServicos: number;
  subtotalBruto: number;
  descontoReais: number;
  totalFinal: number;
  valorPixComDesconto: number;
  valorCoberturaSeguradora: number;
  valorClientePaga: number;
  qtdItens: number;
}

export function computeQuoteTotals(
  quote: QuoteRecord,
  descontoPixPercent = 0
): QuoteTotals {
  let subtotalPecas = 0;
  let subtotalServicos = 0;

  for (const item of quote.itens) {
    const qty = Math.max(0, Number(item.quantidade) || 0);
    const unit = Math.max(0, Number(item.valorUnitario) || 0);
    const sub = qty * unit;
    if (ITEM_TYPE_META[item.tipo]?.category === 'peca') {
      subtotalPecas += sub;
    } else {
      subtotalServicos += sub;
    }
  }

  const subtotalBruto = subtotalPecas + subtotalServicos;
  const rawDisc = Math.max(0, Number(quote.descontoValor) || 0);
  const descontoReais =
    quote.descontoTipo === 'percentual'
      ? Math.min(subtotalBruto, subtotalBruto * (Math.min(rawDisc, 100) / 100))
      : Math.min(subtotalBruto, rawDisc);

  const totalFinal = Math.max(0, subtotalBruto - descontoReais);
  const pixPct = Math.max(0, Math.min(30, descontoPixPercent));
  const valorPixComDesconto = totalFinal * (1 - pixPct / 100);

  const isSeguradora = quote.tipoAtendimento === 'seguradora';
  const franquia = Math.max(0, Number(quote.valorFranquia) || 0);
  const valorClientePaga = isSeguradora ? Math.min(totalFinal, franquia) : totalFinal;
  const valorCoberturaSeguradora = isSeguradora ? Math.max(0, totalFinal - franquia) : 0;

  return {
    subtotalPecas,
    subtotalServicos,
    subtotalBruto,
    descontoReais,
    totalFinal,
    valorPixComDesconto,
    valorCoberturaSeguradora,
    valorClientePaga,
    qtdItens: quote.itens.length,
  };
}

export function normalizePhoneForWhatsApp(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('55') && digits.length >= 12) return digits;
  if (digits.length === 10 || digits.length === 11) return `55${digits}`;
  return digits;
}

export function getSafePortfolioUrl(raw?: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function buildWhatsAppMessage(
  quote: QuoteRecord,
  settings: WorkshopSettings,
  target: 'cliente' | 'escritorio',
  includePaymentDetails = settings.mostrarCondicoesPagamento
): string {
  const totals = computeQuoteTotals(quote, settings.descontoPixPercent);
  const veiculoStr = [quote.veiculo.marca, quote.veiculo.modelo, quote.veiculo.ano]
    .filter(Boolean)
    .join(' ');
  const placa = quote.veiculo.placa ? quote.veiculo.placa.toUpperCase() : 'Não informada';
  const validadeData = addDaysBR(quote.updatedAt || quote.createdAt, quote.validadeDias);

  const header =
    target === 'cliente'
      ? `Olá, ${quote.cliente.nome || 'cliente'}! Segue o orçamento da *${settings.nome}*.`
      : `*CÓPIA INTERNA — ORÇAMENTO ${quote.numero}*\nCliente: ${quote.cliente.nome || 'Não informado'} (${quote.cliente.telefone || 'sem tel.'})`;

  const lines: string[] = [
    header,
    '',
    `*Orçamento:* ${quote.numero}`,
    `*Veículo:* ${veiculoStr || 'Não informado'}${quote.veiculo.cor ? ` (${quote.veiculo.cor})` : ''}`,
    `*Placa:* ${placa}`,
  ];

  if (quote.tipoAtendimento === 'seguradora') {
    lines.push(
      `*Atendimento:* Seguradora${quote.veiculo.seguradora ? ` — ${quote.veiculo.seguradora}` : ''}${quote.veiculo.sinistro ? ` (Sinistro: ${quote.veiculo.sinistro})` : ''}`
    );
  }

  lines.push('', '*Itens do orçamento:*');
  if (quote.itens.length === 0) {
    lines.push('• Nenhum item lançado.');
  } else {
    quote.itens.forEach((it, idx) => {
      const sub = (Number(it.quantidade) || 0) * (Number(it.valorUnitario) || 0);
      lines.push(
        `${idx + 1}. [${ITEM_TYPE_META[it.tipo].short}] ${it.descricao} — ${it.quantidade}x ${formatBRL(it.valorUnitario)} = *${formatBRL(sub)}*`
      );
    });
  }

  lines.push('', '*Resumo:*');
  if (totals.subtotalPecas > 0) {
    lines.push(`Peças: ${formatBRL(totals.subtotalPecas)}`);
  }
  if (totals.subtotalServicos > 0) {
    lines.push(`Serviços: ${formatBRL(totals.subtotalServicos)}`);
  }
  if (totals.descontoReais > 0) {
    lines.push(`Desconto: -${formatBRL(totals.descontoReais)}`);
  }
  lines.push(`*Total geral: ${formatBRL(totals.totalFinal)}*`);

  if (quote.tipoAtendimento === 'seguradora') {
    lines.push(`Franquia (cliente): *${formatBRL(totals.valorClientePaga)}*`);
    lines.push(`Cobertura seguradora: ${formatBRL(totals.valorCoberturaSeguradora)}`);
  } else if (includePaymentDetails && settings.descontoPixPercent > 0 && totals.totalFinal > 0) {
    lines.push(
      `PIX à vista (${settings.descontoPixPercent}% desc.): *${formatBRL(totals.valorPixComDesconto)}*`
    );
  }

  if (includePaymentDetails && quote.tipoAtendimento !== 'seguradora' && settings.parcelasSemJuros > 1 && totals.totalFinal > 0) {
    const parc = quote.parcelas > 1 ? quote.parcelas : settings.parcelasSemJuros;
    lines.push(
      `Cartão em até ${parc}x${parc <= settings.parcelasSemJuros ? ' sem juros' : ''}: ${formatBRL(totals.totalFinal / parc)}/mês`
    );
  }

  lines.push(
    '',
    `*Prazo estimado:* ${quote.prazoDias} dias úteis`,
    `*Validade:* ${quote.validadeDias} dias (até ${validadeData})`
  );

  if (target === 'cliente' && includePaymentDetails && settings.chavePix) {
    lines.push(`*Chave PIX:* ${settings.chavePix}`);
  }

  const portfolioUrl = target === 'cliente' ? getSafePortfolioUrl(settings.portfolioUrl) : '';
  if (portfolioUrl) {
    lines.push('', `*Veja alguns de nossos trabalhos:* ${portfolioUrl}`);
  }

  lines.push(
    '',
    target === 'cliente'
      ? `Qualquer dúvida estamos à disposição! — ${settings.nome} · ${settings.telefone}`
      : `Responsável: ${quote.responsavel || settings.responsavelPadrao}`
  );

  return lines.join('\n');
}

export function exportQuotesJSON(quotes: QuoteRecord[]): void {
  const blob = new Blob([JSON.stringify(quotes, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `celcar-orcamentos-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function exportQuotesCSV(quotes: QuoteRecord[]): void {
  const headers = [
    'Numero',
    'Data',
    'Status',
    'Cliente',
    'Telefone',
    'Veiculo',
    'Placa',
    'TipoAtendimento',
    'SubtotalPecas',
    'SubtotalServicos',
    'Desconto',
    'TotalFinal',
    'PrazoDias',
  ];

  const escapeCSV = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = quotes.map((q) => {
    const t = computeQuoteTotals(q);
    return [
      q.numero,
      formatDateBR(q.createdAt),
      q.status,
      q.cliente.nome,
      q.cliente.telefone,
      [q.veiculo.marca, q.veiculo.modelo, q.veiculo.ano].filter(Boolean).join(' '),
      q.veiculo.placa,
      q.tipoAtendimento,
      t.subtotalPecas.toFixed(2).replace('.', ','),
      t.subtotalServicos.toFixed(2).replace('.', ','),
      t.descontoReais.toFixed(2).replace('.', ','),
      t.totalFinal.toFixed(2).replace('.', ','),
      q.prazoDias,
    ]
      .map(escapeCSV)
      .join(';');
  });

  const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `celcar-orcamentos-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}
