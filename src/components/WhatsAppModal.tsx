import { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink, Images, Loader2, MessageSquareText, X } from 'lucide-react';
import type { QuoteRecord, WorkshopSettings } from '../types';
import { buildWhatsAppMessage, getSafePortfolioUrl, normalizePhoneForWhatsApp } from '../lib/calc';

interface WhatsAppModalProps {
  open: boolean;
  onClose: () => void;
  quote: QuoteRecord;
  settings: WorkshopSettings;
}

export function WhatsAppModal({ open, onClose, quote, settings }: WhatsAppModalProps) {
  const [target, setTarget] = useState<'cliente' | 'escritorio'>('cliente');
  const [includePayment, setIncludePayment] = useState(Boolean(settings.mostrarCondicoesPagamento));
  const [message, setMessage] = useState('');
  const [phone, setPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [improving, setImproving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setIncludePayment(Boolean(settings.mostrarCondicoesPagamento));
  }, [open, settings.mostrarCondicoesPagamento]);

  useEffect(() => {
    if (!open) return;
    setError('');
    setCopied(false);
    setMessage(buildWhatsAppMessage(quote, settings, target, includePayment));
    setPhone(
      target === 'cliente'
        ? normalizePhoneForWhatsApp(quote.cliente.telefone)
        : normalizePhoneForWhatsApp(settings.whatsappEscritorio || settings.telefone)
    );
  }, [open, target, includePayment, quote, settings]);

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError('Não foi possível copiar automaticamente. Selecione o texto e copie.');
    }
  };

  const handleImprove = async () => {
    setImproving(true);
    setError('');
    try {
      const res = await fetch('/api/improve-message', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensagem: message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao melhorar mensagem.');
      setMessage(data.mensagem);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setImproving(false);
    }
  };

  const waHref = phone
    ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;

  const portfolioUrl = getSafePortfolioUrl(settings.portfolioUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[2px]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whatsapp-modal-title"
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 id="whatsapp-modal-title" className="text-base font-semibold text-slate-900">
              Enviar orçamento pelo WhatsApp
            </h2>
            <p className="text-xs text-slate-500">
              {quote.numero} · revise o texto antes de abrir o aplicativo
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            aria-label="Fechar janela"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTarget('cliente')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  target === 'cliente'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Para o cliente
              </button>
              <button
                type="button"
                onClick={() => setTarget('escritorio')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  target === 'escritorio'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Para o escritório
              </button>
            </div>

            <button
              type="button"
              disabled={improving}
              onClick={handleImprove}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 cursor-pointer"
            >
              {improving ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <MessageSquareText className="h-3.5 w-3.5" />
              )}
              Refinar texto
            </button>
          </div>

          {target === 'cliente' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
              <input
                type="checkbox"
                checked={includePayment}
                onChange={(e) => setIncludePayment(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#C81E1E]"
              />
              Incluir chave PIX e condições de cartão nesta mensagem
            </label>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Número com DDD (opcional — abre direto na conversa)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, ''))}
              placeholder="5521999990000"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Mensagem pronta
            </label>
            <textarea
              rows={10}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2.5 text-xs leading-relaxed text-slate-900 focus:border-slate-900 focus:bg-white focus:outline-none"
            />
          </div>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800 border border-rose-200">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5">
          {portfolioUrl && (
            <a
              href={portfolioUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mr-auto inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:text-[#C81E1E] transition-colors"
            >
              <Images className="h-3.5 w-3.5" />
              Abrir portfólio
            </a>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
            {copied ? 'Copiado!' : 'Copiar texto'}
          </button>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#16A34A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#15803D] transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
            Abrir WhatsApp
          </a>
        </div>
      </div>
    </div>
  );
}
