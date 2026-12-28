import { useRef, useState } from 'react';
import { Camera, Loader2, Plus, Upload, X } from 'lucide-react';
import {
  ITEM_TYPE_META,
  type DamageAnalysisResult,
  type ItemType,
  type VehicleInfo,
} from '../types';
import { createId, formatBRL } from '../lib/calc';

interface DamagePhotoAnalyzerProps {
  veiculo: VehicleInfo;
  onAddItems: (
    items: Array<{
      id: string;
      tipo: ItemType;
      descricao: string;
      quantidade: number;
      valorUnitario: number;
      observacao?: string;
    }>,
    prazoSugerido?: number
  ) => void;
}

const GRAV_LABEL: Record<string, string> = {
  leve: 'Leve',
  media: 'Média',
  grave: 'Grave',
};

export function DamagePhotoAnalyzer({ veiculo, onAddItems }: DamagePhotoAnalyzerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [observacao, setObservacao] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DamageAnalysisResult | null>(null);
  const [selected, setSelected] = useState<Record<number, boolean>>({});

  const readFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Selecione um arquivo de imagem (JPG, PNG ou WebP).');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError('A imagem deve ter no máximo 15 MB.');
      return;
    }
    setError('');
    setResult(null);

    const reader = new FileReader();
    reader.onload = () => {
      const rawDataUrl = String(reader.result || '');
      const img = new Image();
      img.onload = () => {
        const maxSide = 1024;
        const needsResize = img.width > maxSide || img.height > maxSide;
        if (!needsResize && file.size <= 350 * 1024) {
          setMimeType(file.type || 'image/jpeg');
          setPreviewUrl(rawDataUrl);
          return;
        }
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setMimeType(file.type || 'image/jpeg');
          setPreviewUrl(rawDataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setMimeType('image/jpeg');
        setPreviewUrl(canvas.toDataURL('image/jpeg', 0.78));
      };
      img.onerror = () => {
        setMimeType(file.type || 'image/jpeg');
        setPreviewUrl(rawDataUrl);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handleAnalyze = async () => {
    if (!previewUrl) return;
    setLoading(true);
    setError('');

    try {
      const veiculoStr = [veiculo.marca, veiculo.modelo, veiculo.ano, veiculo.cor]
        .filter(Boolean)
        .join(' ');
      const res = await fetch('/api/analyze-damage', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType,
          veiculo: veiculoStr,
          observacao,
        }),
      });
      const rawText = await res.text();
      let data: { analysis?: DamageAnalysisResult; error?: string } = {};
      try {
        data = rawText ? (JSON.parse(rawText) as { analysis?: DamageAnalysisResult; error?: string }) : {};
      } catch {
        if (res.status === 413) {
          throw new Error('A foto ficou grande demais para envio (erro 413). Tente tirar ou escolher outra imagem mais leve.');
        }
        if (res.status === 504 || res.status === 502) {
          throw new Error(
            `O servidor demorou para responder (erro ${res.status}). Tente clicar em "Analisar avaria na foto" novamente.`
          );
        }
        if (res.status === 404) {
          throw new Error(
            'Rota de análise não encontrada no servidor (erro 404). Verifique se a pasta "api" foi publicada no GitHub/Vercel.'
          );
        }
        throw new Error(
          `Resposta inesperada do servidor (HTTP ${res.status}). Tente novamente em alguns instantes.`
        );
      }
      if (!res.ok) {
        throw new Error(data.error || `Falha ao analisar a imagem (HTTP ${res.status}).`);
      }
      if (!data.analysis) {
        throw new Error('A análise não retornou dados válidos. Tente novamente.');
      }
      const analysis = data.analysis;
      setResult(analysis);
      const initialSel: Record<number, boolean> = {};
      analysis.itensSugeridos.forEach((_, i) => {
        initialSel[i] = true;
      });
      setSelected(initialSel);
    } catch (err) {
      setError((err as Error).message || 'Erro ao comunicar com o servidor de análise.');
    } finally {
      setLoading(false);
    }
  };

  const handleInsertSelected = () => {
    if (!result) return;
    const chosen = result.itensSugeridos
      .filter((_, idx) => selected[idx])
      .map((item) => ({
        id: createId('ia'),
        tipo: item.tipo,
        descricao: item.descricao,
        quantidade: Math.max(1, Number(item.quantidade) || 1),
        valorUnitario: Math.max(0, Number(item.valorUnitarioSugerido) || 0),
        observacao: item.motivo,
      }));
    if (chosen.length > 0) {
      onAddItems(chosen, result.prazoSugeridoDias);
    }
  };

  const chosenCount = result
    ? result.itensSugeridos.filter((_, idx) => selected[idx]).length
    : 0;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Pré-orçamento por foto do dano
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Envie uma foto da área avariada para identificar peças afetadas e sugerir itens automaticamente.
          </p>
        </div>
        <span className="text-xs text-slate-500">
          Resultado editável · conferência presencial obrigatória
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Upload / preview column */}
        <div className="lg:col-span-5 flex flex-col gap-3">
          {!previewUrl ? (
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const file = e.dataTransfer.files?.[0];
                if (file) readFile(file);
              }}
              className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-slate-300 bg-[#F8FAFC] px-4 py-8 text-center transition-colors hover:border-slate-400"
            >
              <Upload className="h-6 w-6 text-slate-500" />
              <div>
                <p className="text-sm font-medium text-slate-800">
                  Envie uma foto ou tire na hora
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  JPG, PNG ou WebP · fotos grandes são otimizadas automaticamente
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => cameraInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C81E1E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#A61B1B] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Tirar foto
                </button>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Galeria / arquivo
                </button>
              </div>
            </div>
          ) : (
            <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900">
              <img
                src={previewUrl}
                alt="Foto da avaria enviada para avaliação"
                className="h-56 w-full object-contain bg-slate-950"
              />
              <button
                type="button"
                onClick={() => {
                  setPreviewUrl('');
                  setResult(null);
                  setError('');
                }}
                className="absolute right-2 top-2 rounded-lg bg-slate-900/80 p-1.5 text-white hover:bg-slate-900 transition-colors cursor-pointer"
                aria-label="Remover foto"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Gallery / file upload (no capture attribute) */}
          <input
            ref={inputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) readFile(file);
              e.target.value = '';
            }}
          />

          {/* Rear camera capture */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) readFile(file);
              e.target.value = '';
            }}
          />

          <input
            type="text"
            value={observacao}
            onChange={(e) => setObservacao(e.target.value)}
            placeholder="Observação rápida (ex: batida traseira em baixa velocidade)"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />

          <button
            type="button"
            disabled={!previewUrl || loading}
            onClick={handleAnalyze}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analisando imagem...
              </>
            ) : (
              <>
                <Camera className="h-4 w-4" />
                Analisar avaria na foto
              </>
            )}
          </button>

          {error && (
            <p className="rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800 border border-rose-200">
              {error}
            </p>
          )}
        </div>

        {/* Result column */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          {!result && !loading && (
            <div className="flex h-full min-h-[220px] flex-col items-center justify-center rounded-xl bg-[#F8FAFC] border border-slate-100 px-6 py-8 text-center">
              <p className="text-sm font-medium text-slate-700">
                Aguardando envio da foto para análise
              </p>
              <p className="mt-1 text-xs text-slate-500 max-w-sm">
                As peças detectadas e os serviços recomendados aparecerão aqui para você revisar e incluir no orçamento com um clique.
              </p>
            </div>
          )}

          {loading && (
            <div className="flex h-full min-h-[220px] flex-col gap-3 rounded-xl bg-[#F8FAFC] border border-slate-100 p-5 animate-pulse">
              <div className="h-4 w-2/3 rounded bg-slate-200" />
              <div className="h-3 w-full rounded bg-slate-200" />
              <div className="h-3 w-5/6 rounded bg-slate-200" />
              <div className="mt-3 space-y-2">
                <div className="h-10 rounded bg-slate-200" />
                <div className="h-10 rounded bg-slate-200" />
                <div className="h-10 rounded bg-slate-200" />
              </div>
            </div>
          )}

          {result && (
            <div className="flex flex-col gap-4">
              <div className="rounded-lg bg-[#F8FAFC] border border-slate-200 p-3.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600 mb-1.5">
                  <span className="font-semibold text-slate-900">
                    Gravidade {GRAV_LABEL[result.gravidade] || result.gravidade}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Prazo sugerido: {result.prazoSugeridoDias} dias úteis
                  </span>
                </div>
                <p className="text-sm text-slate-800">{result.resumo}</p>
                {result.observacoes && (
                  <p className="mt-1.5 text-xs text-slate-600">
                    Conferir na desmontagem: {result.observacoes}
                  </p>
                )}
              </div>

              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {result.itensSugeridos.map((item, idx) => (
                  <label
                    key={`${item.descricao}-${idx}`}
                    className="flex items-start gap-3 px-3.5 py-2.5 bg-white hover:bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={Boolean(selected[idx])}
                      onChange={(e) =>
                        setSelected((prev) => ({ ...prev, [idx]: e.target.checked }))
                      }
                      className="mt-1 h-4 w-4 rounded border-slate-300 accent-[#C81E1E]"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 truncate">
                          {item.descricao}
                        </p>
                        <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 shrink-0">
                          {formatBRL(item.valorUnitarioSugerido * (item.quantidade || 1))}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {ITEM_TYPE_META[item.tipo]?.short || item.tipo} · {item.quantidade}x ·{' '}
                        {item.motivo}
                      </p>
                    </div>
                  </label>
                ))}
              </div>

              <button
                type="button"
                disabled={chosenCount === 0}
                onClick={handleInsertSelected}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A61B1B] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                Inserir {chosenCount} {chosenCount === 1 ? 'item selecionado' : 'itens selecionados'} no orçamento
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
