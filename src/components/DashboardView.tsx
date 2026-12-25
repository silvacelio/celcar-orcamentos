import { useMemo } from 'react';
import { ArrowRight } from 'lucide-react';
import { STATUS_META, type QuoteRecord, type QuoteStatus, type WorkshopSettings } from '../types';
import { computeQuoteTotals, formatBRL, formatDateBR } from '../lib/calc';

interface DashboardViewProps {
  quotes: QuoteRecord[];
  settings: WorkshopSettings;
  onEdit: (quote: QuoteRecord) => void;
  onStatusChange: (id: string, status: QuoteStatus) => void;
  onNewQuote: () => void;
}

export function DashboardView({
  quotes,
  settings,
  onEdit,
  onStatusChange,
  onNewQuote,
}: DashboardViewProps) {
  const stats = useMemo(() => {
    let totalOrcado = 0;
    let totalAprovadoOuMais = 0;
    let qtdAprovadoOuMais = 0;
    let qtdEmPatio = 0;
    let qtdAguardando = 0;
    let qtdDecididos = 0;

    const byStatus: Record<QuoteStatus, { count: number; total: number }> = {
      rascunho: { count: 0, total: 0 },
      aguardando: { count: 0, total: 0 },
      aprovado: { count: 0, total: 0 },
      em_servico: { count: 0, total: 0 },
      pronto: { count: 0, total: 0 },
      entregue: { count: 0, total: 0 },
      recusado: { count: 0, total: 0 },
    };

    for (const q of quotes) {
      const t = computeQuoteTotals(q, settings.descontoPixPercent).totalFinal;
      totalOrcado += t;
      byStatus[q.status].count += 1;
      byStatus[q.status].total += t;

      if (['aprovado', 'em_servico', 'pronto', 'entregue'].includes(q.status)) {
        totalAprovadoOuMais += t;
        qtdAprovadoOuMais += 1;
        qtdDecididos += 1;
      } else if (q.status === 'recusado') {
        qtdDecididos += 1;
      }

      if (q.status === 'em_servico' || q.status === 'pronto') {
        qtdEmPatio += 1;
      }
      if (q.status === 'aguardando') {
        qtdAguardando += 1;
      }
    }

    const ticketMedio = quotes.length > 0 ? totalOrcado / quotes.length : 0;
    const taxaAprovacao = qtdDecididos > 0 ? (qtdAprovadoOuMais / qtdDecididos) * 100 : 0;

    return {
      totalOrcado,
      totalAprovadoOuMais,
      ticketMedio,
      taxaAprovacao,
      qtdEmPatio,
      qtdAguardando,
      byStatus,
    };
  }, [quotes, settings.descontoPixPercent]);

  const activeQuotes = quotes.filter((q) =>
    ['aguardando', 'aprovado', 'em_servico', 'pronto'].includes(q.status)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Painel da oficina
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Acompanhamento em tempo real baseado nos orçamentos salvos no sistema.
          </p>
        </div>
        <button
          type="button"
          onClick={onNewQuote}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E1E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#A61B1B] transition-colors cursor-pointer"
        >
          Novo orçamento
        </button>
      </div>

      {/* 4-column summary strip */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 sm:grid-cols-2 lg:grid-cols-4">
        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Total orçado</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(stats.totalOrcado)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {quotes.length} orçamento{quotes.length === 1 ? '' : 's'} registrado
            {quotes.length === 1 ? '' : 's'}
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Fechados / aprovados</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(stats.totalAprovadoOuMais)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            Taxa de aprovação: {stats.taxaAprovacao.toFixed(0)}%
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Veículos no pátio</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {stats.qtdEmPatio}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.qtdAguardando} aguardando aprovação
          </p>
        </div>

        <div className="bg-white p-5">
          <p className="text-xs font-medium text-slate-500">Ticket médio</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {formatBRL(stats.ticketMedio)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Média geral dos orçamentos salvos
          </p>
        </div>
      </div>

      {/* Funnel + active vehicles */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-4">
            Distribuição por etapa
          </h3>
          <div className="space-y-3.5">
            {(Object.keys(STATUS_META) as QuoteStatus[]).map((st) => {
              const info = stats.byStatus[st];
              const pct = quotes.length > 0 ? (info.count / quotes.length) * 100 : 0;
              return (
                <div key={st} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700">{STATUS_META[st].label}</span>
                    <span className="font-mono tabular-nums text-slate-600">
                      {info.count} · {formatBRL(info.total)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor:
                          st === 'em_servico'
                            ? '#C81E1E'
                            : st === 'pronto'
                            ? '#16A34A'
                            : st === 'aprovado'
                            ? '#2563EB'
                            : st === 'aguardando'
                            ? '#D97706'
                            : '#64748B',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900">
              Andamento ativo ({activeQuotes.length})
            </h3>
            <span className="text-xs text-slate-500">
              Aguardando, aprovados, em serviço e prontos
            </span>
          </div>

          {activeQuotes.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-medium text-slate-700">
                Nenhum veículo em andamento no momento
              </p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs">
                Altere o status de um orçamento para “Aguardando aprovação”, “Aprovado” ou “Em serviço” para acompanhá-lo nesta fila.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {activeQuotes.slice(0, 8).map((q) => {
                const total = computeQuoteTotals(q, settings.descontoPixPercent).totalFinal;
                const veic = [q.veiculo.marca, q.veiculo.modelo].filter(Boolean).join(' ');
                return (
                  <li key={q.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {q.numero}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span className="text-sm font-medium text-slate-900 truncate">
                          {q.cliente.nome || 'Cliente'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {veic || 'Veículo não informado'} ·{' '}
                        <span className="font-mono uppercase">{q.veiculo.placa || '—'}</span> ·{' '}
                        {formatDateBR(q.updatedAt)}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Etapa de ${q.numero}`}
                        value={q.status}
                        onChange={(e) => onStatusChange(q.id, e.target.value as QuoteStatus)}
                        className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 cursor-pointer"
                      >
                        {(Object.keys(STATUS_META) as QuoteStatus[]).map((st) => (
                          <option key={st} value={st}>
                            {STATUS_META[st].label}
                          </option>
                        ))}
                      </select>
                      <span className="font-mono tabular-nums text-xs font-semibold text-slate-900 w-24 text-right">
                        {formatBRL(total)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onEdit(q)}
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                        aria-label={`Abrir ${q.numero}`}
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
