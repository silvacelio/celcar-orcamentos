import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type { DamageKind, DamageSeverity, ItemType, VehicleDamage } from '../types';
import { lookupReferencePrice } from '../lib/prices';
import { createId, formatBRL } from '../lib/calc';

interface PanelDef {
  id: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rx?: number;
}

// Top-down automotive blueprint panels
const CAR_PANELS: PanelDef[] = [
  { id: 'parachoque_diant', label: 'Para-choque dianteiro', x: 95, y: 18, w: 130, h: 28, rx: 12 },
  { id: 'farol_esq', label: 'Farol esquerdo', x: 88, y: 48, w: 28, h: 16, rx: 4 },
  { id: 'farol_dir', label: 'Farol direito', x: 204, y: 48, w: 28, h: 16, rx: 4 },
  { id: 'capo', label: 'Capô', x: 112, y: 50, w: 96, h: 66, rx: 8 },
  { id: 'paralama_diant_esq', label: 'Para-lama diant. esq.', x: 70, y: 56, w: 36, h: 66, rx: 8 },
  { id: 'paralama_diant_dir', label: 'Para-lama diant. dir.', x: 214, y: 56, w: 36, h: 66, rx: 8 },
  { id: 'parabrisa', label: 'Para-brisa', x: 108, y: 120, w: 104, h: 32, rx: 6 },
  { id: 'retrovisor_esq', label: 'Retrovisor esq.', x: 46, y: 138, w: 22, h: 14, rx: 4 },
  { id: 'retrovisor_dir', label: 'Retrovisor dir.', x: 252, y: 138, w: 22, h: 14, rx: 4 },
  { id: 'porta_diant_esq', label: 'Porta diant. esq.', x: 70, y: 128, w: 32, h: 62, rx: 4 },
  { id: 'porta_diant_dir', label: 'Porta diant. dir.', x: 218, y: 128, w: 32, h: 62, rx: 4 },
  { id: 'teto', label: 'Teto', x: 108, y: 158, w: 104, h: 98, rx: 8 },
  { id: 'porta_tras_esq', label: 'Porta tras. esq.', x: 70, y: 194, w: 32, h: 62, rx: 4 },
  { id: 'porta_tras_dir', label: 'Porta tras. dir.', x: 218, y: 194, w: 32, h: 62, rx: 4 },
  { id: 'vidro_tras', label: 'Vidro traseiro', x: 108, y: 262, w: 104, h: 28, rx: 6 },
  { id: 'lateral_tras_esq', label: 'Lateral tras. esq.', x: 70, y: 260, w: 36, h: 64, rx: 8 },
  { id: 'lateral_tras_dir', label: 'Lateral tras. dir.', x: 214, y: 260, w: 36, h: 64, rx: 8 },
  { id: 'tampa_traseira', label: 'Porta-malas / Tampa', x: 112, y: 294, w: 96, h: 42, rx: 6 },
  { id: 'lanterna_esq', label: 'Lanterna esq.', x: 86, y: 326, w: 26, h: 14, rx: 4 },
  { id: 'lanterna_dir', label: 'Lanterna dir.', x: 208, y: 326, w: 26, h: 14, rx: 4 },
  { id: 'parachoque_tras', label: 'Para-choque traseiro', x: 95, y: 342, w: 130, h: 26, rx: 10 },
];

const KIND_META: Record<DamageKind, { label: string; fill: string; stroke: string; badge: string }> = {
  amassado: { label: 'Amassado', fill: '#FEF3C7', stroke: '#D97706', badge: 'text-amber-800' },
  risco: { label: 'Risco', fill: '#DBEAFE', stroke: '#2563EB', badge: 'text-blue-800' },
  quebrado: { label: 'Quebrado / Troca', fill: '#FEE2E2', stroke: '#C81E1E', badge: 'text-[#991B1B]' },
  repintura: { label: 'Repintura', fill: '#DCFCE7', stroke: '#16A34A', badge: 'text-emerald-800' },
};

const SEVERITY_LABEL: Record<DamageSeverity, string> = {
  leve: 'Leve',
  media: 'Média',
  grave: 'Grave',
};

interface SuggestedItemPayload {
  id: string;
  tipo: ItemType;
  descricao: string;
  quantidade: number;
  valorUnitario: number;
  origemPainel: string;
}

interface VehicleDiagramProps {
  avarias: VehicleDamage[];
  onChange: (next: VehicleDamage[]) => void;
  onAddSuggestedItems: (items: SuggestedItemPayload[]) => void;
}

export function VehicleDiagram({
  avarias,
  onChange,
  onAddSuggestedItems,
}: VehicleDiagramProps) {
  const [activeKind, setActiveKind] = useState<DamageKind>('amassado');
  const [activeSeverity, setActiveSeverity] = useState<DamageSeverity>('media');
  const [selectedPanelId, setSelectedPanelId] = useState<string | null>(null);

  const damageMap = new Map(avarias.map((a) => [a.panelId, a]));

  const handlePanelClick = (panel: PanelDef) => {
    setSelectedPanelId(panel.id);
    const existing = damageMap.get(panel.id);
    if (existing && existing.kind === activeKind && existing.severity === activeSeverity) {
      onChange(avarias.filter((a) => a.panelId !== panel.id));
      return;
    }

    const updated: VehicleDamage = {
      panelId: panel.id,
      panelLabel: panel.label,
      kind: activeKind,
      severity: activeSeverity,
    };

    if (existing) {
      onChange(avarias.map((a) => (a.panelId === panel.id ? updated : a)));
    } else {
      onChange([...avarias, updated]);
    }
  };

  const buildItemsFromDamage = (damage: VehicleDamage): SuggestedItemPayload[] => {
    const out: SuggestedItemPayload[] = [];
    const severityFactor =
      damage.severity === 'leve' ? 0.85 : damage.severity === 'grave' ? 1.25 : 1;

    const round10 = (v: number) => Math.round(v / 10) * 10;

    if (damage.kind === 'quebrado') {
      const partRef = lookupReferencePrice('peca', damage.panelLabel);
      out.push({
        id: createId('it'),
        tipo: 'peca',
        descricao: `${damage.panelLabel} (nova / reposição)`,
        quantidade: 1,
        valorUnitario: round10(partRef.suggested * severityFactor),
        origemPainel: damage.panelId,
      });
      if (!damage.panelId.includes('farol') && !damage.panelId.includes('lanterna') && !damage.panelId.includes('parabrisa') && !damage.panelId.includes('vidro')) {
        const paintRef = lookupReferencePrice('pintura', damage.panelLabel);
        out.push({
          id: createId('it'),
          tipo: 'pintura',
          descricao: `Pintura de ${damage.panelLabel.toLowerCase()}`,
          quantidade: 1,
          valorUnitario: round10(paintRef.suggested),
          origemPainel: damage.panelId,
        });
      }
    } else if (damage.kind === 'amassado') {
      const funRef = lookupReferencePrice('funilaria', damage.panelLabel);
      out.push({
        id: createId('it'),
        tipo: 'funilaria',
        descricao: `Funilaria / recuperação — ${damage.panelLabel}`,
        quantidade: 1,
        valorUnitario: round10(funRef.suggested * severityFactor),
        origemPainel: damage.panelId,
      });
      if (damage.severity !== 'leve') {
        const paintRef = lookupReferencePrice('pintura', damage.panelLabel);
        out.push({
          id: createId('it'),
          tipo: 'pintura',
          descricao: `Pintura de ${damage.panelLabel.toLowerCase()}`,
          quantidade: 1,
          valorUnitario: round10(paintRef.suggested),
          origemPainel: damage.panelId,
        });
      }
    } else if (damage.kind === 'risco') {
      if (damage.severity === 'leve') {
        out.push({
          id: createId('it'),
          tipo: 'polimento',
          descricao: `Polimento técnico localizado — ${damage.panelLabel}`,
          quantidade: 1,
          valorUnitario: 180,
          origemPainel: damage.panelId,
        });
      } else {
        const paintRef = lookupReferencePrice('pintura', damage.panelLabel);
        out.push({
          id: createId('it'),
          tipo: 'pintura',
          descricao: `Repintura — ${damage.panelLabel}`,
          quantidade: 1,
          valorUnitario: round10(paintRef.suggested * severityFactor),
          origemPainel: damage.panelId,
        });
      }
    } else {
      const paintRef = lookupReferencePrice('pintura', damage.panelLabel);
      out.push({
        id: createId('it'),
        tipo: 'pintura',
        descricao: `Pintura completa — ${damage.panelLabel}`,
        quantidade: 1,
        valorUnitario: round10(paintRef.suggested * severityFactor),
        origemPainel: damage.panelId,
      });
    }

    return out;
  };

  const handleGenerateAllItems = () => {
    const items = avarias.flatMap((d) => buildItemsFromDamage(d));
    if (items.length > 0) {
      onAddSuggestedItems(items);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
      {/* Left: Interactive SVG Car Map */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Mapa visual de avarias</h3>
            <p className="text-xs text-slate-500">
              Escolha o tipo de dano e clique nas peças do veículo para marcar ou desmarcar.
            </p>
          </div>
          {avarias.length > 0 && (
            <button
              type="button"
              onClick={() => onChange([])}
              className="text-xs font-medium text-slate-500 hover:text-[#C81E1E] transition-colors cursor-pointer"
            >
              Limpar mapa
            </button>
          )}
        </div>

        {/* Damage kind selector */}
        <div className="mb-3 flex flex-wrap gap-1.5">
          {(Object.keys(KIND_META) as DamageKind[]).map((kind) => {
            const active = activeKind === kind;
            return (
              <button
                key={kind}
                type="button"
                onClick={() => setActiveKind(kind)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm border"
                  style={{
                    backgroundColor: KIND_META[kind].fill,
                    borderColor: KIND_META[kind].stroke,
                  }}
                />
                {KIND_META[kind].label}
              </button>
            );
          })}
        </div>

        {/* Severity selector */}
        <div className="mb-4 flex items-center gap-2 text-xs text-slate-600">
          <span className="font-medium">Gravidade:</span>
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5">
            {(['leve', 'media', 'grave'] as DamageSeverity[]).map((sev) => (
              <button
                key={sev}
                type="button"
                onClick={() => setActiveSeverity(sev)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSeverity === sev
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {SEVERITY_LABEL[sev]}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Blueprint */}
        <div className="flex-1 flex items-center justify-center rounded-lg bg-[#F8FAFC] border border-slate-100 py-4 px-2">
          <svg
            viewBox="0 0 320 386"
            className="w-full max-w-[300px] h-auto select-none"
            role="img"
            aria-label="Diagrama superior do veículo para marcação de avarias"
          >
            <text x="160" y="12" textAnchor="middle" fontSize="9" fill="#64748B" fontWeight="600">
              FRENTE
            </text>
            <text x="160" y="382" textAnchor="middle" fontSize="9" fill="#64748B" fontWeight="600">
              TRASEIRA
            </text>
            <text
              x="18"
              y="196"
              textAnchor="middle"
              fontSize="8.5"
              fill="#94A3B8"
              fontWeight="600"
              transform="rotate(-90 18 196)"
            >
              LADO ESQUERDO (MOTORISTA)
            </text>
            <text
              x="302"
              y="196"
              textAnchor="middle"
              fontSize="8.5"
              fill="#94A3B8"
              fontWeight="600"
              transform="rotate(90 302 196)"
            >
              LADO DIREITO
            </text>

            {/* Outer subtle body silhouette */}
            <rect
              x="64"
              y="16"
              width="192"
              height="354"
              rx="32"
              fill="#EEF2F6"
              stroke="#CBD5E1"
              strokeWidth="1.5"
            />

            {CAR_PANELS.map((panel) => {
              const dmg = damageMap.get(panel.id);
              const meta = dmg ? KIND_META[dmg.kind] : null;
              const isGlass = panel.id === 'parabrisa' || panel.id === 'vidro_tras';
              const isSelected = selectedPanelId === panel.id;

              return (
                <g
                  key={panel.id}
                  onClick={() => handlePanelClick(panel)}
                  className="cursor-pointer transition-opacity hover:opacity-85"
                >
                  <title>{`${panel.label}${dmg ? ` — ${KIND_META[dmg.kind].label} (${SEVERITY_LABEL[dmg.severity]})` : ''}`}</title>
                  <rect
                    x={panel.x}
                    y={panel.y}
                    width={panel.w}
                    height={panel.h}
                    rx={panel.rx ?? 4}
                    fill={meta ? meta.fill : isGlass ? '#E0F2FE' : '#FFFFFF'}
                    stroke={meta ? meta.stroke : isSelected ? '#0F172A' : '#94A3B8'}
                    strokeWidth={meta ? 2 : 1.1}
                  />
                  {panel.h >= 34 && panel.w >= 88 && (
                    <text
                      x={panel.x + panel.w / 2}
                      y={panel.y + panel.h / 2 + 3}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight={dmg ? '700' : '500'}
                      fill={meta ? '#0F172A' : '#64748B'}
                      className="pointer-events-none"
                    >
                      {panel.id === 'capo'
                        ? 'Capô'
                        : panel.id === 'teto'
                        ? 'Teto'
                        : panel.id === 'tampa_traseira'
                        ? 'Porta-malas'
                        : ''}
                    </text>
                  )}
                  {dmg && (
                    <circle
                      cx={panel.x + panel.w - 7}
                      cy={panel.y + 7}
                      r="3.2"
                      fill={meta?.stroke}
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Right: Marked damages list + 1-click item conversion */}
      <div className="lg:col-span-6 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between gap-4">
        <div>
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Peças marcadas ({avarias.length})
              </h3>
              <p className="text-xs text-slate-500">
                Converta as avarias diretamente em itens de orçamento com valores de referência.
              </p>
            </div>
          </div>

          {avarias.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-700">Nenhuma avaria marcada ainda</p>
              <p className="mt-1 text-xs text-slate-500 max-w-xs mx-auto">
                Clique nos painéis do diagrama ao lado (para-choque, portas, capô, faróis) para registrar os danos da vistoria.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 mt-1 max-h-[340px] overflow-y-auto pr-1">
              {avarias.map((damage) => {
                const suggested = buildItemsFromDamage(damage);
                const estTotal = suggested.reduce((s, it) => s + it.valorUnitario * it.quantidade, 0);
                return (
                  <li key={damage.panelId} className="py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {damage.panelLabel}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        <span className={KIND_META[damage.kind].badge}>
                          {KIND_META[damage.kind].label}
                        </span>
                        {' · '}
                        <span>Gravidade {SEVERITY_LABEL[damage.severity].toLowerCase()}</span>
                        {' · '}
                        <span className="font-mono tabular-nums text-slate-700">
                          ref. {formatBRL(estTotal)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAddSuggestedItems(suggested)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
                        title="Adicionar itens sugeridos ao orçamento"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Lançar
                      </button>
                      <button
                        type="button"
                        onClick={() => onChange(avarias.filter((a) => a.panelId !== damage.panelId))}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-[#C81E1E] transition-colors cursor-pointer"
                        aria-label={`Remover ${damage.panelLabel}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="pt-4 border-t border-slate-100 flex flex-col gap-2">
          <button
            type="button"
            disabled={avarias.length === 0}
            onClick={handleGenerateAllItems}
            className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#C81E1E] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#A61B1B] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Lançar todas as {avarias.length} avarias no orçamento
          </button>
          <p className="text-[11px] text-slate-500 text-center">
            Os valores sugeridos usam a tabela interna de referência e podem ser editados livremente no orçamento.
          </p>
        </div>
      </div>
    </div>
  );
}
