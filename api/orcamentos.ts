import type { QuoteRecord, QuoteStatus } from '../src/types.js';
import {
  MAX_QUOTES,
  VALID_ITEM_TYPES,
  VALID_STATUSES,
  parseBody,
  readQuotes,
  writeQuotes,
  type VercelReq,
  type VercelRes,
} from './_shared.js';

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method === 'GET') {
    try {
      const { quotes, storageMode } = readQuotes();
      res.status(200).json({ orcamentos: quotes, storageMode });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao ler orçamentos' });
    }
    return;
  }

  if (req.method === 'POST') {
    try {
      const body = parseBody(req.body) as Partial<QuoteRecord>;
      if (!body || typeof body !== 'object' || !body.id || !Array.isArray(body.itens)) {
        res.status(400).json({ error: 'Dados do orçamento inválidos.' });
        return;
      }

      const safeStatus: QuoteStatus = VALID_STATUSES.includes(body.status as QuoteStatus)
        ? (body.status as QuoteStatus)
        : 'rascunho';

      const now = new Date().toISOString();
      const normalized: QuoteRecord = {
        ...(body as QuoteRecord),
        id: String(body.id).slice(0, 80),
        numero: String(body.numero || `CC-${Date.now().toString().slice(-5)}`).slice(0, 40),
        status: safeStatus,
        createdAt: typeof body.createdAt === 'string' ? body.createdAt : now,
        updatedAt: now,
        itens: body.itens.slice(0, 100).map((it, idx) => ({
          id: String(it.id || `item-${idx}`),
          tipo: VALID_ITEM_TYPES.includes(it.tipo) ? it.tipo : 'peca',
          descricao: String(it.descricao || '').slice(0, 240),
          quantidade: Math.max(0, Number(it.quantidade) || 1),
          valorUnitario: Math.max(0, Number(it.valorUnitario) || 0),
          origemPainel: it.origemPainel ? String(it.origemPainel).slice(0, 80) : undefined,
          observacao: it.observacao ? String(it.observacao).slice(0, 240) : undefined,
          estimativa: it.estimativa,
        })),
      };

      const { quotes: existing } = readQuotes();
      const idx = existing.findIndex((q) => q.id === normalized.id);
      if (idx >= 0) {
        existing[idx] = normalized;
      } else {
        existing.unshift(normalized);
      }

      existing.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      writeQuotes(existing);

      res.status(200).json({ orcamento: normalized, total: Math.min(existing.length, MAX_QUOTES) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao salvar orçamento' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, POST');
  res.status(405).json({ error: 'Método não permitido.' });
}
