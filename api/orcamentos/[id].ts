import { readQuotes, writeQuotes, type VercelReq, type VercelRes } from '../_shared.js';

export default function handler(req: VercelReq, res: VercelRes) {
  const rawId = req.query?.id;
  const id = Array.isArray(rawId) ? rawId[0] : String(rawId || '');

  if (!id) {
    res.status(400).json({ error: 'ID do orçamento ausente.' });
    return;
  }

  if (req.method === 'GET') {
    const { quotes } = readQuotes();
    const found = quotes.find((q) => q.id === id);
    if (!found) {
      res.status(404).json({ error: 'Orçamento não encontrado.' });
      return;
    }
    res.status(200).json({ orcamento: found });
    return;
  }

  if (req.method === 'DELETE') {
    try {
      const { quotes } = readQuotes();
      const next = quotes.filter((q) => q.id !== id);
      if (next.length === quotes.length) {
        res.status(404).json({ error: 'Orçamento não encontrado.' });
        return;
      }
      writeQuotes(next);
      res.status(200).json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao excluir orçamento' });
    }
    return;
  }

  res.setHeader('Allow', 'GET, DELETE');
  res.status(405).json({ error: 'Método não permitido.' });
}
