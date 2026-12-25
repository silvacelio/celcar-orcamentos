import type { QuoteStatus } from '../../../src/types.js';
import {
  VALID_STATUSES,
  parseBody,
  readQuotes,
  writeQuotes,
  type VercelReq,
  type VercelRes,
} from '../../_shared.js';

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', 'PATCH');
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const rawId = req.query?.id;
  const id = Array.isArray(rawId) ? rawId[0] : String(rawId || '');
  const body = parseBody(req.body);
  const status = String(body.status || '') as QuoteStatus;

  if (!id || !VALID_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Status ou ID inválido.' });
    return;
  }

  try {
    const { quotes } = readQuotes();
    const idx = quotes.findIndex((q) => q.id === id);
    if (idx < 0) {
      res.status(404).json({ error: 'Orçamento não encontrado.' });
      return;
    }
    quotes[idx] = { ...quotes[idx], status, updatedAt: new Date().toISOString() };
    writeQuotes(quotes);
    res.status(200).json({ orcamento: quotes[idx] });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao atualizar status' });
  }
}
