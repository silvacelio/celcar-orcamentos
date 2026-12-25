import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  FileDown,
  FileText,
  MessageCircle,
  Search,
  Trash2,
} from 'lucide-react';
import {
  STATUS_META,
  type QuoteRecord,
  type QuoteStatus,
  type WorkshopSettings,
} from '../types';
import {
  computeQuoteTotals,
  exportQuotesCSV,
  exportQuotesJSON,
  formatBRL,
  formatDateBR,
} from '../lib/calc';
import { generateQuotePDF } from '../lib/pdf';

interface HistoryViewProps {
  quotes: QuoteRecord[];
  settings: WorkshopSettings;
  storageMode: string;
  onEdit: (quote: QuoteRecord) => void;
  onDuplicate: (quote: QuoteRecord) => void;
  onDelete: (id: string) => void;
  onStatusChange: (id: string, status: QuoteStatus) => void;
  onOpenWhatsApp: (quote: QuoteRecord) => void;
  onNewQuote: () => void;
}

export function HistoryView({
  quotes,
  settings,
  storageMode,
  onEdit,
  onDuplicate,
  onDelete,
  onStatusChange,
  onOpenWhatsApp,
  onNewQuote,
}: HistoryViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'todos' | QuoteStatus>('todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return quotes.filter((item) => {
      if (statusFilter !== 'todos' && item.status !== statusFilter) return false;
      if (!q) return true;
      const hay = [
        item.numero,
        item.cliente.nome,
        item.cliente.telefone,
        item.veiculo.marca,
        item.veiculo.modelo,
        item.veiculo.placa,
        item.veiculo.seguradora,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [quotes, search, statusFilter]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Histórico de orçamentos
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {quotes.length} registro{quotes.length === 1 ? '' : 's'} salvo
            {quotes.length === 1 ? '' : 's'} · armazenamento:{' '}
            {storageMode === 'tmp'
              ? 'temporário (/tmp) + navegador'
              : storageMode === 'DATA_DIR'
              ? 'DATA_DIR + navegador'
              : 'arquivo local (.data) + navegador'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={quotes.length === 0}
            onClick={() => exportQuotesCSV(filtered)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </button>
          <button
            type="button"
            disabled={quotes.length === 0}
            onClick={() => exportQuotesJSON(filtered)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileDown className="h-3.5 w-3.5" />
            Exportar JSON
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por cliente, placa, modelo ou nº..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setStatusFilter('todos')}
            className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              statusFilter === 'todos'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Todos ({quotes.length})
          </button>
          {(['aguardando', 'aprovado', 'em_servico', 'pronto', 'entregue'] as QuoteStatus[]).map(
            (st) => {
              const count = quotes.filter((q) => q.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {STATUS_META[st].label} ({count})
                </button>
              );
            }
          )}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="text-sm font-semibold text-slate-800">
              {quotes.length === 0
                ? 'Nenhum orçamento salvo no histórico'
                : 'Nenhum resultado para o filtro atual'}
            </p>
            <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
              {quotes.length === 0
                ? 'Preencha um orçamento na aba principal e clique em “Salvar orçamento” para acompanhá-lo aqui.'
                : 'Tente limpar a busca ou selecionar outro status.'}
            </p>
            {quotes.length === 0 && (
              <button
                type="button"
                onClick={onNewQuote}
                className="mt-4 rounded-lg bg-[#C81E1E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#A61B1B] cursor-pointer"
              >
                Criar primeiro orçamento
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pl-4 pr-3 whitespace-nowrap">Orçamento</th>
                  <th className="py-3 px-3">Cliente</th>
                  <th className="py-3 px-3">Veículo / Placa</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3 text-right whitespace-nowrap">Total</th>
                  <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((q) => {
                  const totals = computeQuoteTotals(q, settings.descontoPixPercent);
                  const veic = [q.veiculo.marca, q.veiculo.modelo, q.veiculo.ano]
                    .filter(Boolean)
                    .join(' ');
                  return (
                    <tr key={q.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 pl-4 pr-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onEdit(q)}
                          className="font-mono text-xs font-semibold text-slate-900 hover:text-[#C81E1E] hover:underline cursor-pointer"
                        >
                          {q.numero}
                        </button>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {formatDateBR(q.updatedAt)}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="font-medium text-slate-900 truncate max-w-[200px]">
                          {q.cliente.nome || 'Sem nome'}
                        </p>
                        <p className="text-xs text-slate-500 font-mono">
                          {q.cliente.telefone || '—'}
                        </p>
                      </td>
                      <td className="py-3 px-3">
                        <p className="text-slate-800 truncate max-w-[200px]">
                          {veic || 'Não informado'}
                        </p>
                        <p className="text-xs text-slate-500">
                          <span className="font-mono uppercase">
                            {q.veiculo.placa || 'SEM PLACA'}
                          </span>
                          {' · '}
                          {q.tipoAtendimento === 'seguradora' ? 'Seguradora' : 'Particular'}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          aria-label={`Status do orçamento ${q.numero}`}
                          value={q.status}
                          onChange={(e) => onStatusChange(q.id, e.target.value as QuoteStatus)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none cursor-pointer"
                        >
                          {(Object.keys(STATUS_META) as QuoteStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {STATUS_META[st].label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <p className="font-mono tabular-nums font-semibold text-slate-900">
                          {formatBRL(totals.totalFinal)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {totals.qtdItens} {totals.qtdItens === 1 ? 'item' : 'itens'}
                        </p>
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onEdit(q)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                          >
                            Abrir
                          </button>
                          <button
                            type="button"
                            onClick={() => generateQuotePDF(q, settings)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            title="Baixar PDF A4"
                            aria-label="Baixar PDF A4"
                          >
                            <FileText className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenWhatsApp(q)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                            title="Enviar por WhatsApp"
                            aria-label="Enviar por WhatsApp"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDuplicate(q)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            title="Duplicar orçamento"
                            aria-label="Duplicar orçamento"
                          >
                            <Copy className="h-4 w-4" />
                          </button>
                          {confirmDeleteId === q.id ? (
                            <button
                              type="button"
                              onClick={() => {
                                onDelete(q.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded-lg bg-[#C81E1E] px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Confirmar
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(q.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-[#C81E1E] cursor-pointer"
                              title="Excluir"
                              aria-label="Excluir orçamento"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
