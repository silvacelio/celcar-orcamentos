import { useState } from 'react';
import { Check, Save } from 'lucide-react';
import { DEFAULT_SETTINGS, type WorkshopSettings } from '../types';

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
