import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Images,
  Loader2,
  MessageCircle,
  Plus,
  Save,
  Search,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_SETTINGS,
  ITEM_TYPE_META,
  STATUS_META,
  type BillingType,
  type InspectionChecklist,
  type ItemType,
  type PaymentMethod,
  type QuoteItem,
  type QuoteRecord,
  type QuoteStatus,
  type WorkshopSettings,
} from './types';
import { SERVICE_KITS } from './lib/prices';
import {
  addDaysBR,
  computeQuoteTotals,
  createEmptyQuote,
  createId,
  formatBRL,
  formatDateTimeBR,
  generateQuoteNumber,
  getSafePortfolioUrl,
} from './lib/calc';
import { generateQuotePDF } from './lib/pdf';
import { SignaturePad } from './components/SignaturePad';
import { VehicleDiagram } from './components/VehicleDiagram';
import { DamagePhotoAnalyzer } from './components/DamagePhotoAnalyzer';
import { WhatsAppModal } from './components/WhatsAppModal';
import { HistoryView } from './components/HistoryView';
import { DashboardView } from './components/DashboardView';
import { SettingsView } from './components/SettingsView';
import { AtendimentoView } from './components/AtendimentoView';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type TabKey = 'orcamento' | 'vistoria' | 'atendimento' | 'historico' | 'painel' | 'oficina';

const LS_DRAFT = 'celcar_orcamento_draft_v2';
const LS_SETTINGS = 'celcar_settings_v2';
const LS_HISTORY = 'celcar_history_v2';

const CHECKLIST_ITEMS: Array<{ key: Exclude<keyof InspectionChecklist, 'combustivel' | 'observacoesEntrada'>; label: string }> = [
  { key: 'estepe', label: 'Estepe' },
  { key: 'macacoChaveRoda', label: 'Macaco e chave de roda' },
  { key: 'trianguloExtintor', label: 'Triângulo / extintor' },
  { key: 'manualChaveReserva', label: 'Manual e chave reserva' },
  { key: 'documentos', label: 'CRLV / documentos' },
  { key: 'somMultimidia', label: 'Som / multimídia' },
  { key: 'tapetes', label: 'Jogo de tapetes' },
  { key: 'pertencesRetirados', label: 'Pertences pessoais retirados' },
];

function loadSettings(): WorkshopSettings {
  try {
    const raw = localStorage.getItem(LS_SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WorkshopSettings>;
    const merged: WorkshopSettings = { ...DEFAULT_SETTINGS, ...parsed };
    if (merged.responsavelPadrao === 'Marcelo Silva') {
      merged.responsavelPadrao = 'Celio Evangelista';
    }
    if (merged.endereco === 'Rua da Oficina, 120 — Centro') {
      merged.endereco = DEFAULT_SETTINGS.endereco;
    }
    if (merged.telefone === '(11) 99999-0000') {
      merged.telefone = DEFAULT_SETTINGS.telefone;
    }
    if (merged.whatsappEscritorio === '5511999990000') {
      merged.whatsappEscritorio = DEFAULT_SETTINGS.whatsappEscritorio;
    }
    if (merged.cnpj === '00.000.000/0001-00') {
      merged.cnpj = DEFAULT_SETTINGS.cnpj;
    }
    if (
      merged.chavePix === '00.000.000/0001-00' ||
      merged.chavePix === '35.497.152/0001-26'
    ) {
      merged.chavePix = DEFAULT_SETTINGS.chavePix;
    }
    if (parsed.mostrarCondicoesPagamento === undefined) {
      merged.mostrarCondicoesPagamento = false;
      if (merged.descontoPixPercent === 5) {
        merged.descontoPixPercent = 0;
      }
    }
    return merged;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

function loadDraft(settings: WorkshopSettings): QuoteRecord {
  try {
    const raw = localStorage.getItem(LS_DRAFT);
    if (!raw) return createEmptyQuote(settings);
    const parsed = JSON.parse(raw) as QuoteRecord;
    if (!parsed || !parsed.id || !Array.isArray(parsed.itens)) {
      return createEmptyQuote(settings);
    }
    if (parsed.responsavel === 'Marcelo Silva') {
      parsed.responsavel = 'Celio Evangelista';
    }
    return parsed;
  } catch {
    return createEmptyQuote(settings);
  }
}

function loadLocalHistory(): QuoteRecord[] {
  try {
    const raw = localStorage.getItem(LS_HISTORY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<TabKey>('orcamento');
  const [settings, setSettings] = useState<WorkshopSettings>(loadSettings);
  const [quote, setQuote] = useState<QuoteRecord>(() => loadDraft(loadSettings()));
  const [history, setHistory] = useState<QuoteRecord[]>(loadLocalHistory);
  const [storageMode, setStorageMode] = useState<string>('local');
  const [saving, setSaving] = useState(false);
  const [lookingUpId, setLookingUpId] = useState<string | null>(null);
  const [whatsAppQuote, setWhatsAppQuote] = useState<QuoteRecord | null>(null);
  const [showPaymentOptions, setShowPaymentOptions] = useState<boolean>(false);
  const [toast, setToast] = useState<{ msg: string; kind: 'ok' | 'info' | 'err' } | null>(null);
  const [lastDraftSavedAt, setLastDraftSavedAt] = useState<string>('');

  const priceInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const showToast = (msg: string, kind: 'ok' | 'info' | 'err' = 'ok') => {
    setToast({ msg, kind });
    window.setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3200);
  };

  // Load history from server on boot
  useEffect(() => {
    fetch('/api/orcamentos')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data.orcamentos)) {
          setHistory(data.orcamentos);
          localStorage.setItem(LS_HISTORY, JSON.stringify(data.orcamentos));
        }
        if (typeof data.storageMode === 'string') {
          setStorageMode(data.storageMode);
        }
      })
      .catch(() => {
        // Keep localStorage history when server is unreachable
      });
  }, []);

  // Auto-save draft to localStorage
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        localStorage.setItem(LS_DRAFT, JSON.stringify(quote));
        setLastDraftSavedAt(
          new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
        );
      } catch {
        // storage quota full
      }
    }, 450);
    return () => window.clearTimeout(timer);
  }, [quote]);

  const totals = useMemo(
    () => computeQuoteTotals(quote, settings.descontoPixPercent),
    [quote, settings.descontoPixPercent]
  );

  const portfolioUrl = useMemo(
    () => getSafePortfolioUrl(settings.portfolioUrl),
    [settings.portfolioUrl]
  );

  const handleSaveSettings = (next: WorkshopSettings) => {
    setSettings(next);
    localStorage.setItem(LS_SETTINGS, JSON.stringify(next));
    showToast('Configurações da oficina atualizadas.');
  };

  const handleNewQuote = () => {
    const fresh = createEmptyQuote(settings);
    setQuote(fresh);
    setActiveTab('orcamento');
    showToast(`Novo orçamento ${fresh.numero} iniciado.`, 'info');
  };

  const handleSaveQuote = async () => {
    setSaving(true);
    const updated: QuoteRecord = {
      ...quote,
      updatedAt: new Date().toISOString(),
      status: quote.status === 'rascunho' ? 'aguardando' : quote.status,
      dataAssinatura:
        quote.assinaturaCliente || quote.assinaturaResponsavel
          ? quote.dataAssinatura || new Date().toISOString()
          : undefined,
    };

    try {
      const res = await fetch('/api/orcamentos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updated),
      });
      if (!res.ok) throw new Error('Falha ao gravar no servidor');
      const data = await res.json();
      const savedQuote = (data.orcamento as QuoteRecord) || updated;
      setQuote(savedQuote);
      setHistory((prev) => {
        const next = [savedQuote, ...prev.filter((q) => q.id !== savedQuote.id)];
        localStorage.setItem(LS_HISTORY, JSON.stringify(next));
        return next;
      });
      showToast(`Orçamento ${savedQuote.numero} salvo no histórico.`);
    } catch {
      // Fallback to localStorage mirror so work is never lost
      setQuote(updated);
      setHistory((prev) => {
        const next = [updated, ...prev.filter((q) => q.id !== updated.id)];
        localStorage.setItem(LS_HISTORY, JSON.stringify(next));
        return next;
      });
      showToast(`Orçamento ${updated.numero} salvo localmente neste navegador.`, 'info');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id: string, status: QuoteStatus) => {
    setHistory((prev) => {
      const next = prev.map((q) =>
        q.id === id ? { ...q, status, updatedAt: new Date().toISOString() } : q
      );
      localStorage.setItem(LS_HISTORY, JSON.stringify(next));
      return next;
    });
    if (quote.id === id) {
      setQuote((prev) => ({ ...prev, status }));
    }
    try {
      await fetch(`/api/orcamentos/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
    } catch {
      // local mirror already updated
    }
    showToast(`Status alterado para ${STATUS_META[status].label}.`, 'info');
  };

  const handleDeleteQuote = async (id: string) => {
    setHistory((prev) => {
      const next = prev.filter((q) => q.id !== id);
      localStorage.setItem(LS_HISTORY, JSON.stringify(next));
      return next;
    });
    try {
      await fetch(`/api/orcamentos/${id}`, { method: 'DELETE' });
    } catch {
      // local mirror updated
    }
    showToast('Orçamento removido do histórico.', 'info');
  };

  const handleDuplicateQuote = (source: QuoteRecord) => {
    const now = new Date().toISOString();
    const copy: QuoteRecord = {
      ...source,
      id: createId('orc'),
      numero: generateQuoteNumber(),
      createdAt: now,
      updatedAt: now,
      status: 'rascunho',
      assinaturaCliente: '',
      assinaturaResponsavel: '',
      dataAssinatura: undefined,
      itens: source.itens.map((it) => ({ ...it, id: createId('it') })),
    };
    setQuote(copy);
    setActiveTab('orcamento');
    showToast(`Cópia criada como ${copy.numero}.`, 'info');
  };

  const handleAddItem = (tipo: ItemType = 'peca') => {
    const nextItem: QuoteItem = {
      id: createId('it'),
      tipo,
      descricao: '',
      quantidade: 1,
      valorUnitario: 0,
    };
    setQuote((prev) => ({ ...prev, itens: [...prev.itens, nextItem] }));
  };

  const handleUpdateItem = (id: string, patch: Partial<QuoteItem>) => {
    setQuote((prev) => ({
      ...prev,
      itens: prev.itens.map((it) => (it.id === id ? { ...it, ...patch } : it)),
    }));
  };

  const handleRemoveItem = (id: string) => {
    setQuote((prev) => ({
      ...prev,
      itens: prev.itens.filter((it) => it.id !== id),
    }));
  };

  const handleApplyKit = (kitId: string) => {
    const kit = SERVICE_KITS.find((k) => k.id === kitId);
    if (!kit) return;
    const newItems: QuoteItem[] = kit.itens.map((it) => ({
      id: createId('kit'),
      tipo: it.tipo,
      descricao: it.descricao,
      quantidade: it.quantidade,
      valorUnitario: it.valorUnitario,
    }));
    setQuote((prev) => ({
      ...prev,
      itens: [...prev.itens, ...newItems],
      prazoDias: Math.max(prev.prazoDias, kit.prazoDias),
    }));
    showToast(`Kit “${kit.nome}” adicionado (${newItems.length} itens).`);
  };

  const handleMarketPriceLookup = async (item: QuoteItem) => {
    if (!item.descricao.trim()) {
      showToast('Preencha a descrição do item antes de consultar o preço.', 'info');
      return;
    }
    setLookingUpId(item.id);
    try {
      const veiculoStr = [quote.veiculo.marca, quote.veiculo.modelo, quote.veiculo.ano]
        .filter(Boolean)
        .join(' ');
      const res = await fetch('/api/market-price', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tipo: item.tipo,
          descricao: item.descricao,
          veiculo: veiculoStr,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.estimativa) {
        throw new Error(data.error || 'Consulta indisponível');
      }
      handleUpdateItem(item.id, {
        estimativa: data.estimativa,
        valorUnitario:
          item.valorUnitario > 0 ? item.valorUnitario : data.estimativa.suggested,
      });
      showToast(
        data.estimativa.source === 'mercado'
          ? 'Faixa de mercado consultada com sucesso.'
          : 'Faixa sugerida pela tabela interna de referência.',
        'info'
      );
    } catch {
      // Never block quote creation: focus manual price input
      priceInputRefs.current[item.id]?.focus();
      showToast('Não foi possível consultar agora. Digite o valor manualmente.', 'err');
    } finally {
      setLookingUpId(null);
    }
  };

  const handleInsertExternalItems = (items: QuoteItem[], prazoSugerido?: number) => {
    setQuote((prev) => ({
      ...prev,
      itens: [...prev.itens, ...items],
      prazoDias:
        prazoSugerido && prazoSugerido > 0
          ? Math.max(prev.prazoDias, prazoSugerido)
          : prev.prazoDias,
    }));
    setActiveTab('orcamento');
    showToast(`${items.length} item(ns) inserido(s) no orçamento.`);
  };

  const navItems: Array<{ key: TabKey; label: string }> = [
    { key: 'orcamento', label: 'Orçamento' },
    { key: 'vistoria', label: 'Vistoria' },
    { key: 'atendimento', label: 'Atendimento' },
    { key: 'historico', label: 'Histórico' },
    { key: 'painel', label: 'Painel' },
    { key: 'oficina', label: 'Oficina' },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7F9] text-slate-900 flex flex-col">
      {/* Top Bar Contract: exactly 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-sm no-print">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('orcamento')}
            className="font-display text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Cel-Car
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav
            aria-label="Navegação principal"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {navItems.map((nav) => {
              const active = activeTab === nav.key;
              return (
                <button
                  key={nav.key}
                  type="button"
                  onClick={() => setActiveTab(nav.key)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'text-[#C81E1E] font-semibold'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {nav.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[15px] h-[2px] bg-[#C81E1E]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={handleNewQuote}
              className="rounded-lg bg-[#C81E1E] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A61B1B] whitespace-nowrap shrink-0 cursor-pointer"
            >
              Novo orçamento
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="flex md:hidden items-center gap-1 overflow-x-auto border-t border-slate-100 px-3 py-2">
          {navItems.map((nav) => {
            const active = activeTab === nav.key;
            return (
              <button
                key={nav.key}
                type="button"
                onClick={() => setActiveTab(nav.key)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {nav.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main content */}
      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 sm:px-6 sm:py-8">
        {/* === ORÇAMENTO TAB === */}
        {activeTab === 'orcamento' && (
          <div className="space-y-6">
            {/* Quote header & quick actions toolbar */}
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
              <div>
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                  <span className="font-mono font-semibold text-slate-900">{quote.numero}</span>
                  <span aria-hidden="true">·</span>
                  <span>Validade: {addDaysBR(quote.updatedAt, quote.validadeDias)}</span>
                  {lastDraftSavedAt && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Rascunho salvo às {lastDraftSavedAt}</span>
                    </>
                  )}
                </div>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  Orçamento de funilaria e pintura
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Status do orçamento"
                  value={quote.status}
                  onChange={(e) =>
                    setQuote((prev) => ({ ...prev, status: e.target.value as QuoteStatus }))
                  }
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none cursor-pointer"
                >
                  {(Object.keys(STATUS_META) as QuoteStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {STATUS_META[st].label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveQuote}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {saving ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Salvar
                </button>

                <button
                  type="button"
                  onClick={() => setWhatsAppQuote(quote)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageCircle className="h-3.5 w-3.5 text-[#16A34A]" />
                  WhatsApp
                </button>

                {portfolioUrl && (
                  <a
                    href={portfolioUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Images className="h-3.5 w-3.5 text-[#C81E1E]" />
                    Portfólio
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => {
                    generateQuotePDF(quote, settings);
                    showToast(`PDF A4 de ${quote.numero} gerado.`);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E1E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A61B1B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Gerar PDF A4
                </button>

                <PWAInstallButton compact />
              </div>
            </div>

            {/* 01. Cliente e Veículo */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-slate-900">
                  01. Cliente e veículo
                </h2>
                <div className="inline-flex rounded-lg bg-slate-100 p-1">
                  {(['particular', 'seguradora'] as BillingType[]).map((tipo) => (
                    <button
                      key={tipo}
                      type="button"
                      onClick={() => setQuote((prev) => ({ ...prev, tipoAtendimento: tipo }))}
                      className={`rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        quote.tipoAtendimento === tipo
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tipo === 'particular' ? 'Particular' : 'Seguradora'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                {/* Cliente */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-500">Dados do cliente</p>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">Nome completo</label>
                      <input
                        type="text"
                        value={quote.cliente.nome}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            cliente: { ...prev.cliente, nome: e.target.value },
                          }))
                        }
                        placeholder="Ex: João da Silva"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">
                        Telefone / WhatsApp
                      </label>
                      <input
                        type="tel"
                        value={quote.cliente.telefone}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            cliente: { ...prev.cliente, telefone: e.target.value },
                          }))
                        }
                        placeholder="(21) 99999-0000"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">CPF / CNPJ</label>
                      <input
                        type="text"
                        value={quote.cliente.documento}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            cliente: { ...prev.cliente, documento: e.target.value },
                          }))
                        }
                        placeholder="000.000.000-00"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">E-mail</label>
                      <input
                        type="email"
                        value={quote.cliente.email}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            cliente: { ...prev.cliente, email: e.target.value },
                          }))
                        }
                        placeholder="cliente@email.com"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Endereço</label>
                      <input
                        type="text"
                        value={quote.cliente.endereco}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            cliente: { ...prev.cliente, endereco: e.target.value },
                          }))
                        }
                        placeholder="Rua, nº, bairro"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Veículo */}
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-slate-500">Dados do veículo</p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Marca</label>
                      <input
                        type="text"
                        value={quote.veiculo.marca}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, marca: e.target.value },
                          }))
                        }
                        placeholder="Ex: Chevrolet"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Modelo</label>
                      <input
                        type="text"
                        value={quote.veiculo.modelo}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, modelo: e.target.value },
                          }))
                        }
                        placeholder="Ex: Onix LTZ"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Ano</label>
                      <input
                        type="text"
                        value={quote.veiculo.ano}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, ano: e.target.value },
                          }))
                        }
                        placeholder="2023"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Placa</label>
                      <input
                        type="text"
                        value={quote.veiculo.placa}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, placa: e.target.value.toUpperCase() },
                          }))
                        }
                        placeholder="ABC1D23"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono uppercase text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Cor</label>
                      <input
                        type="text"
                        value={quote.veiculo.cor}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, cor: e.target.value },
                          }))
                        }
                        placeholder="Prata Switchblade"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Cód. tinta</label>
                      <input
                        type="text"
                        value={quote.veiculo.codigoTinta}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, codigoTinta: e.target.value },
                          }))
                        }
                        placeholder="GAN"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-slate-600 mb-1">Quilometragem</label>
                      <input
                        type="text"
                        value={quote.veiculo.km}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, km: e.target.value },
                          }))
                        }
                        placeholder="48.000 km"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs text-slate-600 mb-1">Chassi (opcional)</label>
                      <input
                        type="text"
                        value={quote.veiculo.chassi}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            veiculo: { ...prev.veiculo, chassi: e.target.value.toUpperCase() },
                          }))
                        }
                        placeholder="9BG..."
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono uppercase text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>

                    {quote.tipoAtendimento === 'seguradora' && (
                      <>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Seguradora</label>
                          <input
                            type="text"
                            value={quote.veiculo.seguradora}
                            onChange={(e) =>
                              setQuote((prev) => ({
                                ...prev,
                                veiculo: { ...prev.veiculo, seguradora: e.target.value },
                              }))
                            }
                            placeholder="Ex: Porto Seguro"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">Nº do sinistro</label>
                          <input
                            type="text"
                            value={quote.veiculo.sinistro}
                            onChange={(e) =>
                              setQuote((prev) => ({
                                ...prev,
                                veiculo: { ...prev.veiculo, sinistro: e.target.value },
                              }))
                            }
                            placeholder="2026-000123"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs text-slate-600 mb-1">
                            Franquia (R$)
                          </label>
                          <input
                            type="number"
                            min={0}
                            step="10"
                            value={quote.valorFranquia || ''}
                            onChange={(e) =>
                              setQuote((prev) => ({
                                ...prev,
                                valorFranquia: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            placeholder="2200"
                            className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm focus:border-slate-900 focus:outline-none"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* 02. Itens e serviços */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    02. Peças e serviços ({quote.itens.length})
                  </h2>
                  <p className="text-xs text-slate-500">
                    Adicione itens manualmente, use um pacote rápido ou importe da aba Vistoria.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveTab('vistoria')}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Abrir vistoria / foto IA
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddItem('peca')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Adicionar item
                  </button>
                </div>
              </div>

              {/* Quick kits */}
              <div className="flex flex-wrap items-center gap-2 pt-1 pb-2 border-b border-slate-100">
                <span className="text-xs font-medium text-slate-500">Kits rápidos:</span>
                {SERVICE_KITS.map((kit) => (
                  <button
                    key={kit.id}
                    type="button"
                    onClick={() => handleApplyKit(kit.id)}
                    title={kit.resumo}
                    className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-slate-400 hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    + {kit.nome}
                  </button>
                ))}
              </div>

              {/* Items list */}
              {quote.itens.length === 0 ? (
                <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-slate-200 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-slate-700">
                    Nenhum item lançado neste orçamento
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Clique em “Adicionar item”, selecione um kit rápido acima ou marque as avarias na aba Vistoria.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {quote.itens.map((item) => {
                    const subtotal = (Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0);
                    const isLoading = lookingUpId === item.id;
                    return (
                      <div key={item.id} className="py-3.5 space-y-2">
                        <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-12 lg:items-center">
                          {/* Type */}
                          <div className="lg:col-span-2">
                            <select
                              aria-label="Tipo de item"
                              value={item.tipo}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  tipo: e.target.value as ItemType,
                                  estimativa: undefined,
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:bg-white focus:outline-none cursor-pointer"
                            >
                              {(Object.keys(ITEM_TYPE_META) as ItemType[]).map((t) => (
                                <option key={t} value={t}>
                                  {ITEM_TYPE_META[t].short}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Description */}
                          <div className="lg:col-span-4">
                            <input
                              type="text"
                              value={item.descricao}
                              onChange={(e) =>
                                handleUpdateItem(item.id, { descricao: e.target.value })
                              }
                              placeholder={
                                item.tipo === 'peca'
                                  ? 'Ex: Para-choque dianteiro'
                                  : 'Ex: Pintura de porta dianteira'
                              }
                              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                            />
                          </div>

                          {/* Qty */}
                          <div className="grid grid-cols-3 gap-2 lg:col-span-4 lg:grid-cols-12 lg:items-center">
                            <div className="lg:col-span-3">
                              <input
                                type="number"
                                aria-label="Quantidade"
                                min={1}
                                value={item.quantidade}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, {
                                    quantidade: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-center font-mono tabular-nums text-sm focus:border-slate-900 focus:outline-none"
                              />
                            </div>

                            {/* Unit price */}
                            <div className="lg:col-span-5">
                              <input
                                ref={(el) => {
                                  priceInputRefs.current[item.id] = el;
                                }}
                                type="number"
                                aria-label="Valor unitário em reais"
                                min={0}
                                step="1"
                                value={item.valorUnitario || ''}
                                onChange={(e) =>
                                  handleUpdateItem(item.id, {
                                    valorUnitario: Math.max(0, Number(e.target.value) || 0),
                                  })
                                }
                                placeholder="R$ 0,00"
                                className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-right font-mono tabular-nums text-sm focus:border-slate-900 focus:outline-none"
                              />
                            </div>

                            {/* Subtotal */}
                            <div className="flex items-center justify-end lg:col-span-4">
                              <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                                {formatBRL(subtotal)}
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center justify-end gap-1 lg:col-span-2">
                            <button
                              type="button"
                              disabled={isLoading}
                              onClick={() => handleMarketPriceLookup(item)}
                              title={
                                item.tipo === 'peca'
                                  ? 'Consultar faixa de mercado na web (fallback tabela interna)'
                                  : 'Consultar faixa de referência por peça/painel'
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              {isLoading ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Search className="h-3.5 w-3.5" />
                              )}
                              Mercado
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoveItem(item.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-[#C81E1E] cursor-pointer"
                              aria-label="Remover item"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {/* Market estimate strip (clean unboxed text) */}
                        {item.estimativa && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-1 text-xs text-slate-600">
                            <span className="font-medium text-slate-800">
                              Faixa sugerida:{' '}
                              <span className="font-mono tabular-nums">
                                {formatBRL(item.estimativa.min)} – {formatBRL(item.estimativa.max)}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                handleUpdateItem(item.id, {
                                  valorUnitario: item.estimativa!.suggested,
                                })
                              }
                              className="font-mono tabular-nums font-semibold text-[#C81E1E] hover:underline cursor-pointer"
                            >
                              Usar {formatBRL(item.estimativa.suggested)}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span className="text-slate-500">
                              {item.estimativa.source === 'mercado'
                                ? 'Pesquisa web'
                                : 'Tabela interna'}
                              {' — '}
                              Estimativa — sujeito a confirmação de estoque/fornecedor
                            </span>
                            {item.estimativa.sources && item.estimativa.sources.length > 0 && (
                              <span className="inline-flex items-center gap-2">
                                {item.estimativa.sources.slice(0, 3).map((src, i) => (
                                  <a
                                    key={src.url}
                                    href={src.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-blue-700 hover:underline"
                                  >
                                    Fonte {i + 1}
                                    <ExternalLink className="h-2.5 w-2.5" />
                                  </a>
                                ))}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                <span className="text-xs text-slate-500 mr-1">Adicionar rápido:</span>
                {(['peca', 'funilaria', 'pintura', 'polimento', 'mao_de_obra'] as ItemType[]).map(
                  (t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleAddItem(t)}
                      className="rounded-lg px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      + {ITEM_TYPE_META[t].short}
                    </button>
                  )
                )}
              </div>
            </section>

            {/* 03. Resumo financeiro e condições */}
            <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
              {/* Left: Terms, prazo, pagamento */}
              <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
                <h2 className="text-base font-semibold text-slate-900">
                  03. Condições, prazo e pagamento
                </h2>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Prazo (dias úteis)</label>
                    <input
                      type="number"
                      min={1}
                      value={quote.prazoDias}
                      onChange={(e) =>
                        setQuote((prev) => ({
                          ...prev,
                          prazoDias: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Validade (dias)</label>
                    <input
                      type="number"
                      min={1}
                      value={quote.validadeDias}
                      onChange={(e) =>
                        setQuote((prev) => ({
                          ...prev,
                          validadeDias: Math.max(1, Number(e.target.value) || 1),
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Pagamento</label>
                    <select
                      value={quote.formaPagamento}
                      onChange={(e) =>
                        setQuote((prev) => ({
                          ...prev,
                          formaPagamento: e.target.value as PaymentMethod,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-slate-900 focus:outline-none cursor-pointer"
                    >
                      <option value="pix">PIX</option>
                      <option value="cartao">Cartão</option>
                      <option value="dinheiro">Dinheiro</option>
                      <option value="transferencia">Transferência</option>
                      <option value="faturado">Faturado</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Parcelas</label>
                    <select
                      value={quote.parcelas}
                      disabled={quote.formaPagamento !== 'cartao'}
                      onChange={(e) =>
                        setQuote((prev) => ({ ...prev, parcelas: Number(e.target.value) || 1 }))
                      }
                      className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 font-mono text-sm disabled:bg-slate-50 disabled:text-slate-400 focus:border-slate-900 focus:outline-none cursor-pointer"
                    >
                      {[1, 2, 3, 4, 6, 8, 10, 12].map((p) => (
                        <option key={p} value={p}>
                          {p}x
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Responsável</label>
                    <input
                      type="text"
                      value={quote.responsavel}
                      onChange={(e) =>
                        setQuote((prev) => ({ ...prev, responsavel: e.target.value }))
                      }
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end gap-2">
                    <div className="flex-1">
                      <label className="block text-xs text-slate-600 mb-1">Desconto</label>
                      <input
                        type="number"
                        min={0}
                        value={quote.descontoValor || ''}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            descontoValor: Math.max(0, Number(e.target.value) || 0),
                          }))
                        }
                        placeholder="0"
                        className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <select
                      aria-label="Tipo de desconto"
                      value={quote.descontoTipo}
                      onChange={(e) =>
                        setQuote((prev) => ({
                          ...prev,
                          descontoTipo: e.target.value as 'valor' | 'percentual',
                        }))
                      }
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm focus:border-slate-900 focus:outline-none cursor-pointer"
                    >
                      <option value="valor">R$</option>
                      <option value="percentual">%</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-slate-600 mb-1">
                    Observações e condições
                  </label>
                  <textarea
                    rows={2}
                    value={quote.observacoes}
                    onChange={(e) =>
                      setQuote((prev) => ({ ...prev, observacoes: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs leading-relaxed focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              {/* Right: Summary ledger */}
              <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <h3 className="text-base font-semibold text-slate-900">Resumo do orçamento</h3>
                  <dl className="space-y-2 text-sm">
                    <div className="flex justify-between text-slate-600">
                      <dt>Subtotal de peças</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900">
                        {formatBRL(totals.subtotalPecas)}
                      </dd>
                    </div>
                    <div className="flex justify-between text-slate-600">
                      <dt>Subtotal de serviços</dt>
                      <dd className="font-mono tabular-nums font-medium text-slate-900">
                        {formatBRL(totals.subtotalServicos)}
                      </dd>
                    </div>
                    {totals.descontoReais > 0 && (
                      <div className="flex justify-between text-[#C81E1E]">
                        <dt>
                          Desconto
                          {quote.descontoTipo === 'percentual'
                            ? ` (${quote.descontoValor}%)`
                            : ''}
                        </dt>
                        <dd className="font-mono tabular-nums font-medium">
                          -{formatBRL(totals.descontoReais)}
                        </dd>
                      </div>
                    )}
                  </dl>

                  <div className="border-t border-slate-200 pt-3 flex items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">Total geral</span>
                    <span className="font-mono tabular-nums text-3xl font-bold tracking-tight text-slate-900">
                      {formatBRL(totals.totalFinal)}
                    </span>
                  </div>

                  {/* Payment simulation / insurance split */}
                  {quote.tipoAtendimento === 'seguradora' ? (
                    <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 p-3 space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-slate-600">Franquia (cliente paga)</span>
                        <span className="font-mono tabular-nums font-semibold text-[#C81E1E]">
                          {formatBRL(totals.valorClientePaga)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">Cobertura seguradora</span>
                        <span className="font-mono tabular-nums font-medium text-slate-900">
                          {formatBRL(totals.valorCoberturaSeguradora)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    totals.totalFinal > 0 && (
                      <div className="space-y-2">
                        {!settings.mostrarCondicoesPagamento && (
                          <button
                            type="button"
                            onClick={() => setShowPaymentOptions((v) => !v)}
                            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
                          >
                            {showPaymentOptions ? (
                              <>
                                <EyeOff className="h-3.5 w-3.5" />
                                Ocultar opções de PIX / cartão
                              </>
                            ) : (
                              <>
                                <Eye className="h-3.5 w-3.5" />
                                Mostrar opções de PIX / cartão
                              </>
                            )}
                          </button>
                        )}
                        {(settings.mostrarCondicoesPagamento || showPaymentOptions) && (
                          <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 p-3 space-y-1.5 text-xs">
                            {settings.chavePix && (
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-slate-600">Chave PIX</span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await navigator.clipboard.writeText(settings.chavePix);
                                      showToast('Chave PIX copiada!', 'info');
                                    } catch {
                                      showToast(`Chave PIX: ${settings.chavePix}`, 'info');
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 font-mono tabular-nums font-medium text-slate-900 hover:text-[#C81E1E] cursor-pointer"
                                  title="Copiar chave PIX"
                                >
                                  {settings.chavePix}
                                  <Copy className="h-3 w-3" />
                                </button>
                              </div>
                            )}
                            {settings.descontoPixPercent > 0 && (
                              <div className="flex justify-between">
                                <span className="text-slate-600">
                                  À vista no PIX (-{settings.descontoPixPercent}%)
                                </span>
                                <span className="font-mono tabular-nums font-semibold text-emerald-700">
                                  {formatBRL(totals.valorPixComDesconto)}
                                </span>
                              </div>
                            )}
                            <div className="flex justify-between">
                              <span className="text-slate-600">
                                Cartão em{' '}
                                {quote.parcelas > 1
                                  ? `${quote.parcelas}x`
                                  : settings.parcelasSemJuros > 1
                                  ? `${settings.parcelasSemJuros}x sem juros`
                                  : '1x'}
                              </span>
                              <span className="font-mono tabular-nums font-medium text-slate-900">
                                {formatBRL(
                                  totals.totalFinal /
                                    (quote.parcelas > 1
                                      ? quote.parcelas
                                      : settings.parcelasSemJuros > 1
                                      ? settings.parcelasSemJuros
                                      : 1)
                                )}
                                /mês
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </div>

                <p className="text-[11px] text-slate-500">
                  Emitido em {formatDateTimeBR(quote.updatedAt)} · Avarias marcadas na vistoria:{' '}
                  {quote.avarias.length}
                </p>
              </div>
            </section>

            {/* 04. Assinaturas na tela */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  04. Assinaturas digitais
                </h2>
                <p className="text-xs text-slate-500">
                  As assinaturas aparecem lado a lado no PDF A4 gerado para o cliente.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <SignaturePad
                  label="Assinatura do cliente"
                  signerName={quote.cliente.nome || 'Autorização do serviço'}
                  value={quote.assinaturaCliente}
                  onChange={(assinaturaCliente) =>
                    setQuote((prev) => ({ ...prev, assinaturaCliente }))
                  }
                />
                <SignaturePad
                  label="Responsável pela oficina"
                  signerName={quote.responsavel || settings.responsavelPadrao}
                  value={quote.assinaturaResponsavel}
                  onChange={(assinaturaResponsavel) =>
                    setQuote((prev) => ({ ...prev, assinaturaResponsavel }))
                  }
                />
              </div>
            </section>
          </div>
        )}

        {/* === VISTORIA TAB === */}
        {activeTab === 'vistoria' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Vistoria técnica e avaliação de danos
              </h1>
              <p className="text-sm text-slate-500 mt-0.5">
                Marque avarias no mapa, analise fotos do veículo e preencha o checklist de entrada antes de iniciar o serviço.
              </p>
            </div>

            <DamagePhotoAnalyzer
              veiculo={quote.veiculo}
              onAddItems={(items, prazo) => handleInsertExternalItems(items, prazo)}
            />

            <VehicleDiagram
              avarias={quote.avarias}
              onChange={(avarias) => setQuote((prev) => ({ ...prev, avarias }))}
              onAddSuggestedItems={(items) => handleInsertExternalItems(items)}
            />

            {/* Entry checklist */}
            <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Checklist de entrada do veículo
                  </h3>
                  <p className="text-xs text-slate-500">
                    Registrado automaticamente no PDF A4 para segurança da oficina e do cliente.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-medium text-slate-600">Combustível:</span>
                  <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
                    {(['reserva', '1/4', '1/2', '3/4', 'cheio'] as InspectionChecklist['combustivel'][]).map(
                      (lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() =>
                            setQuote((prev) => ({
                              ...prev,
                              checklist: { ...prev.checklist, combustivel: lvl },
                            }))
                          }
                          className={`rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                            quote.checklist.combustivel === lvl
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {lvl}
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {CHECKLIST_ITEMS.map(({ key, label }) => {
                  const checked = quote.checklist[key];
                  return (
                    <label
                      key={key}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-sm transition-colors cursor-pointer ${
                        checked
                          ? 'border-slate-900 bg-slate-50 text-slate-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-600'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setQuote((prev) => ({
                            ...prev,
                            checklist: { ...prev.checklist, [key]: e.target.checked },
                          }))
                        }
                        className="h-4 w-4 accent-[#C81E1E]"
                      />
                      {label}
                    </label>
                  );
                })}
              </div>

              <div>
                <label className="block text-xs text-slate-600 mb-1">
                  Observações de entrada (riscos antigos, luzes no painel, etc.)
                </label>
                <input
                  type="text"
                  value={quote.checklist.observacoesEntrada}
                  onChange={(e) =>
                    setQuote((prev) => ({
                      ...prev,
                      checklist: { ...prev.checklist, observacoesEntrada: e.target.value },
                    }))
                  }
                  placeholder="Ex: Pequeno risco já existente no retrovisor direito."
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
            </section>
          </div>
        )}

        {/* === HISTÓRICO TAB === */}
        {activeTab === 'historico' && (
          <HistoryView
            quotes={history}
            settings={settings}
            storageMode={storageMode}
            onEdit={(q) => {
              setQuote(q);
              setActiveTab('orcamento');
              showToast(`Orçamento ${q.numero} carregado para edição.`, 'info');
            }}
            onDuplicate={handleDuplicateQuote}
            onDelete={handleDeleteQuote}
            onStatusChange={handleStatusChange}
            onOpenWhatsApp={(q) => setWhatsAppQuote(q)}
            onNewQuote={handleNewQuote}
          />
        )}

        {/* === ATENDIMENTO TAB === */}
        {activeTab === 'atendimento' && (
          <AtendimentoView
            settings={settings}
            onStartQuoteFromChat={(suggestedItems) => {
              if (suggestedItems.length > 0) {
                setQuote((prev) => ({
                  ...prev,
                  itens: [...prev.itens, ...suggestedItems],
                }));
                showToast(
                  `${suggestedItems.length} item(ns) sugerido(s) do atendimento adicionado(s).`
                );
              } else {
                showToast('Aba de orçamento aberta para preenchimento.', 'info');
              }
              setActiveTab('orcamento');
            }}
          />
        )}

        {/* === PAINEL TAB === */}
        {activeTab === 'painel' && (
          <DashboardView
            quotes={history}
            settings={settings}
            onEdit={(q) => {
              setQuote(q);
              setActiveTab('orcamento');
            }}
            onStatusChange={handleStatusChange}
            onNewQuote={handleNewQuote}
          />
        )}

        {/* === OFICINA TAB === */}
        {activeTab === 'oficina' && (
          <SettingsView settings={settings} onSave={handleSaveSettings} />
        )}
      </main>

      {/* Quiet minimal footer */}
      <footer className="border-t border-slate-200 bg-white py-5 px-4 sm:px-6 no-print">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            {settings.nome} · CNPJ {settings.cnpj}
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {portfolioUrl && (
              <a
                href={portfolioUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-slate-700 hover:text-[#C81E1E] transition-colors"
              >
                Portfólio de serviços
              </a>
            )}
            <span>
              {settings.endereco} · {settings.telefone}
            </span>
            <PWAInstallButton compact />
          </div>
        </div>
      </footer>

      <OfflineIndicator />

      {/* WhatsApp share modal */}
      {whatsAppQuote && (
        <WhatsAppModal
          open={Boolean(whatsAppQuote)}
          onClose={() => setWhatsAppQuote(null)}
          quote={whatsAppQuote}
          settings={settings}
        />
      )}

      {/* Subtle toast notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium shadow-lg transition-all ${
            toast.kind === 'err'
              ? 'border-rose-200 bg-rose-50 text-rose-900'
              : toast.kind === 'info'
              ? 'border-slate-200 bg-white text-slate-900'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {toast.kind === 'ok' && <Check className="h-4 w-4 text-emerald-600" />}
          <span>{toast.msg}</span>
        </div>
      )}
    </div>
  );
}
