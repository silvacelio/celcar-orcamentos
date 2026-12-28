import { useState } from 'react';
import { Check, ExternalLink, Save } from 'lucide-react';
import { DEFAULT_SETTINGS, type WorkshopSettings } from '../types';
import { getSafePortfolioUrl } from '../lib/calc';

interface SettingsViewProps {
  settings: WorkshopSettings;
  onSave: (next: WorkshopSettings) => void;
}

export function SettingsView({ settings, onSave }: SettingsViewProps) {
  const [form, setForm] = useState<WorkshopSettings>(settings);
  const [saved, setSaved] = useState(false);

  const update = <K extends keyof WorkshopSettings>(key: K, value: WorkshopSettings[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            Dados da oficina
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Essas informações aparecem automaticamente no cabeçalho do PDF A4 e nas mensagens de WhatsApp.
          </p>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#A61B1B] transition-colors cursor-pointer"
        >
          {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
          {saved ? 'Salvo!' : 'Salvar configurações'}
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
          Identificação e contato
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Nome fantasia
            </label>
            <input
              type="text"
              value={form.nome}
              onChange={(e) => update('nome', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Razão social
            </label>
            <input
              type="text"
              value={form.razaoSocial}
              onChange={(e) => update('razaoSocial', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              CNPJ
            </label>
            <input
              type="text"
              value={form.cnpj}
              onChange={(e) => update('cnpj', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Responsável padrão
            </label>
            <input
              type="text"
              value={form.responsavelPadrao}
              onChange={(e) => update('responsavelPadrao', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Telefone exibido
            </label>
            <input
              type="text"
              value={form.telefone}
              onChange={(e) => update('telefone', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              WhatsApp do escritório (só números com 55)
            </label>
            <input
              type="text"
              value={form.whatsappEscritorio}
              onChange={(e) => update('whatsappEscritorio', e.target.value.replace(/\D/g, ''))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Endereço completo
            </label>
            <input
              type="text"
              value={form.endereco}
              onChange={(e) => update('endereco', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Horário de atendimento
            </label>
            <input
              type="text"
              value={form.horarioAtendimento}
              onChange={(e) => update('horarioAtendimento', e.target.value)}
              placeholder="Seg à Sex, 8h30 às 17h30"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Prazo de retorno no atendimento
            </label>
            <input
              type="text"
              value={form.prazoRetorno}
              onChange={(e) => update('prazoRetorno', e.target.value)}
              placeholder="Retorno em até 24h úteis"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">E-mail</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => update('email', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Instagram</label>
            <input
              type="text"
              value={form.instagram}
              onChange={(e) => update('instagram', e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-medium text-slate-600">
                Link do portfólio / álbum de fotos (público)
              </label>
              {getSafePortfolioUrl(form.portfolioUrl) && (
                <a
                  href={getSafePortfolioUrl(form.portfolioUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#C81E1E] hover:underline"
                >
                  Testar link
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
            <input
              type="url"
              value={form.portfolioUrl}
              onChange={(e) => update('portfolioUrl', e.target.value)}
              placeholder="https://photos.app.goo.gl/..."
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            {form.portfolioUrl.includes('photos.google.com/search/') ? (
              <p className="mt-1.5 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                Atenção: links <span className="font-mono">/search/</span> do Google Fotos são privados da sua conta e não abrem para o cliente. Crie um álbum em <strong>Compartilhar → Criar link</strong> (<span className="font-mono">photos.app.goo.gl/...</span>) para funcionar em qualquer celular.
              </p>
            ) : (
              <p className="mt-1 text-xs text-slate-500">
                Cole o link compartilhado do álbum (ex.: Google Fotos). Ele habilita o botão <strong>Portfólio</strong> e entra automaticamente nas mensagens de WhatsApp para o cliente.
              </p>
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <h3 className="text-sm font-semibold text-slate-900 border-b border-slate-100 pb-2.5">
          Regras comerciais, PIX e garantia
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 mb-1">Chave PIX</label>
            <input
              type="text"
              value={form.chavePix}
              onChange={(e) => update('chavePix', e.target.value)}
              placeholder="21994696822"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Desconto PIX (%)
            </label>
            <input
              type="number"
              min={0}
              max={30}
              value={form.descontoPixPercent}
              onChange={(e) => update('descontoPixPercent', Number(e.target.value) || 0)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Parcelas sem juros
            </label>
            <input
              type="number"
              min={0}
              max={12}
              value={form.parcelasSemJuros}
              onChange={(e) => update('parcelasSemJuros', Math.max(0, Number(e.target.value) || 0))}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Validade padrão (dias)
            </label>
            <input
              type="number"
              min={1}
              max={90}
              value={form.validadeDiasPadrao}
              onChange={(e) => update('validadeDiasPadrao', Number(e.target.value) || 10)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono tabular-nums text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <label className="sm:col-span-2 lg:col-span-3 flex items-start gap-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(form.mostrarCondicoesPagamento)}
              onChange={(e) => update('mostrarCondicoesPagamento', e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[#C81E1E] shrink-0"
            />
            <span>
              <strong className="font-semibold text-slate-900">
                Mostrar opções de PIX e cartão automaticamente
              </strong>
              <span className="block text-slate-500 mt-0.5">
                Desmarcado por padrão: o orçamento, o PDF e o WhatsApp mostram só o valor cheio. Se o cliente perguntar, você pode abrir com um clique na tela do orçamento ou no modal do WhatsApp.
              </span>
            </span>
          </label>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Texto padrão de condições
          </label>
          <textarea
            rows={2}
            value={form.condicoesPadrao}
            onChange={(e) => update('condicoesPadrao', e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Texto padrão de garantia
          </label>
          <textarea
            rows={2}
            value={form.garantiaPadrao}
            onChange={(e) => update('garantiaPadrao', e.target.value)}
            className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setForm(DEFAULT_SETTINGS);
              setSaved(false);
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-900 cursor-pointer"
          >
            Restaurar padrão inicial
          </button>
        </div>
      </div>
    </form>
  );
}
