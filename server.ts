import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { lookupReferencePrice } from './src/lib/prices.js';
import type { ItemType, MarketSource, QuoteRecord, QuoteStatus } from './src/types.js';

const PORT = Number(process.env.PORT || 3000);
const MAX_QUOTES = 200;

const VALID_STATUSES: QuoteStatus[] = [
  'rascunho',
  'aguardando',
  'aprovado',
  'em_servico',
  'pronto',
  'entregue',
  'recusado',
];

const VALID_ITEM_TYPES: ItemType[] = [
  'peca',
  'funilaria',
  'pintura',
  'polimento',
  'mao_de_obra',
];

// Determine writable storage directory (DATA_DIR -> .data -> /tmp fallback)
function resolveDataFile(): { file: string; storageMode: string } {
  const candidates: Array<{ dir: string; mode: string }> = [];
  if (process.env.DATA_DIR) {
    candidates.push({ dir: process.env.DATA_DIR, mode: 'DATA_DIR' });
  }
  candidates.push({ dir: path.resolve(process.cwd(), '.data'), mode: 'local' });
  candidates.push({ dir: '/tmp/celcar-data', mode: 'tmp' });

  for (const candidate of candidates) {
    try {
      fs.mkdirSync(candidate.dir, { recursive: true });
      const testFile = path.join(candidate.dir, '.write-check');
      fs.writeFileSync(testFile, 'ok');
      fs.unlinkSync(testFile);
      return {
        file: path.join(candidate.dir, 'orcamentos.json'),
        storageMode: candidate.mode,
      };
    } catch {
      // try next writable path
    }
  }
  return { file: '/tmp/orcamentos.json', storageMode: 'tmp' };
}

const { file: DATA_FILE, storageMode: STORAGE_MODE } = resolveDataFile();

function readQuotes(): QuoteRecord[] {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeQuotes(list: QuoteRecord[]): void {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(list.slice(0, MAX_QUOTES), null, 2), 'utf-8');
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function extractUrlCitations(interaction: { steps?: Array<Record<string, unknown>> }): MarketSource[] {
  const seen = new Set<string>();
  const out: MarketSource[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output' && Array.isArray(step.content)) {
      for (const block of step.content as Array<Record<string, unknown>>) {
        if (block.type === 'text' && Array.isArray(block.annotations)) {
          for (const ann of block.annotations as Array<Record<string, unknown>>) {
            if (ann.type === 'url_citation' && typeof ann.url === 'string' && !seen.has(ann.url)) {
              seen.add(ann.url);
              out.push({
                url: ann.url,
                title: typeof ann.title === 'string' ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }
  return out.slice(0, 5);
}

function parseJsonFromText(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('Resposta JSON inválida da IA');
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health/info
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      storageMode: STORAGE_MODE,
      aiConfigured: Boolean(getGeminiClient()),
    });
  });

  // List quotes
  app.get('/api/orcamentos', (_req: Request, res: Response) => {
    try {
      const items = readQuotes();
      res.json({ orcamentos: items, storageMode: STORAGE_MODE });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao ler orçamentos' });
    }
  });

  // Save/update quote
  app.post('/api/orcamentos', (req: Request, res: Response) => {
    try {
      const body = req.body as Partial<QuoteRecord>;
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

      const existing = readQuotes();
      const idx = existing.findIndex((q) => q.id === normalized.id);
      if (idx >= 0) {
        existing[idx] = normalized;
      } else {
        existing.unshift(normalized);
      }

      // Sort by updatedAt descending
      existing.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      writeQuotes(existing);

      res.json({ orcamento: normalized, total: Math.min(existing.length, MAX_QUOTES) });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao salvar orçamento' });
    }
  });

  // Update status only
  app.patch('/api/orcamentos/:id/status', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const status = String(req.body?.status || '') as QuoteStatus;
      if (!VALID_STATUSES.includes(status)) {
        res.status(400).json({ error: 'Status inválido.' });
        return;
      }
      const existing = readQuotes();
      const idx = existing.findIndex((q) => q.id === id);
      if (idx < 0) {
        res.status(404).json({ error: 'Orçamento não encontrado.' });
        return;
      }
      existing[idx] = { ...existing[idx], status, updatedAt: new Date().toISOString() };
      writeQuotes(existing);
      res.json({ orcamento: existing[idx] });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao atualizar status' });
    }
  });

  // Delete quote
  app.delete('/api/orcamentos/:id', (req: Request, res: Response) => {
    try {
      const id = String(req.params.id);
      const existing = readQuotes();
      const next = existing.filter((q) => q.id !== id);
      if (next.length === existing.length) {
        res.status(404).json({ error: 'Orçamento não encontrado.' });
        return;
      }
      writeQuotes(next);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao excluir orçamento' });
    }
  });

  // Market price lookup: services use internal table; parts use Gemini + Google Search grounding with fallback
  app.post('/api/market-price', async (req: Request, res: Response) => {
    const tipoRaw = String(req.body?.tipo || 'peca') as ItemType;
    const tipo: ItemType = VALID_ITEM_TYPES.includes(tipoRaw) ? tipoRaw : 'peca';
    const descricao = String(req.body?.descricao || '').trim();
    const veiculo = String(req.body?.veiculo || '').trim();

    if (!descricao) {
      res.status(400).json({ error: 'Informe a descrição do item para consultar o preço.' });
      return;
    }

    const fallback = lookupReferencePrice(tipo, descricao);

    // For services (funilaria, pintura, polimento, mao_de_obra), always use the per-panel reference table
    if (tipo !== 'peca') {
      res.json({
        estimativa: {
          ...fallback,
          note: 'Tabela interna por peça/painel — estimativa sujeita a avaliação presencial',
        },
      });
      return;
    }

    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        estimativa: {
          ...fallback,
          label: `${fallback.label} (tabela interna)`,
          note: 'Estimativa — sujeito a confirmação de estoque/fornecedor',
        },
      });
      return;
    }

    try {
      const queryContext = [descricao, veiculo].filter(Boolean).join(' ');
      const prompt = [
        `Pesquise preços reais no Brasil (em reais, BRL) para a peça automotiva: "${queryContext}".`,
        'Considere apenas a peça avulsa (descarte kits completos, adesivos, parafusos ou acessórios paralelos irrelevantes).',
        'Use o miolo da amostra de mercado (faixa realista de preço mínimo e máximo para peça nova de reposição no varejo brasileiro).',
        'Responda ESTRITAMENTE em JSON com as chaves: min (número inteiro), max (número inteiro), suggested (número inteiro), summary (string curta em português citando o que foi considerado).',
      ].join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction:
          'Você é um especialista em cotação de autopeças de funilaria e carroceria no Brasil. Retorne apenas JSON válido com valores numéricos em reais (BRL).',
        tools: [{ type: 'google_search' }],
        generation_config: { thinking_level: 'low' },
        store: false,
      });

      const rawText = interaction.output_text || '';
      const parsed = parseJsonFromText(rawText) as Record<string, unknown>;
      const min = Math.max(10, Math.round(Number(parsed.min) || fallback.min));
      const max = Math.max(min, Math.round(Number(parsed.max) || fallback.max));
      const suggested = Math.min(
        max,
        Math.max(min, Math.round(Number(parsed.suggested) || (min + max) / 2))
      );
      const sources = extractUrlCitations(
        interaction as unknown as { steps?: Array<Record<string, unknown>> }
      );

      res.json({
        estimativa: {
          min,
          max,
          suggested,
          source: 'mercado',
          label:
            typeof parsed.summary === 'string' && parsed.summary.trim()
              ? parsed.summary.trim().slice(0, 140)
              : 'Faixa consultada em anúncios de mercado no Brasil',
          note: 'Estimativa — sujeito a confirmação de estoque/fornecedor',
          sources,
          fetchedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      console.error('Erro na consulta de preço com IA:', err);
      res.json({
        estimativa: {
          ...fallback,
          label: `${fallback.label} (tabela interna)`,
          note: 'Consulta online indisponível no momento — usando faixa de referência editável',
        },
      });
    }
  });

  // AI photo damage inspection
  app.post('/api/analyze-damage', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Serviço de análise por foto indisponível no momento. Verifique a chave da API em Settings > Secrets.',
      });
      return;
    }

    const imageBase64 = String(req.body?.imageBase64 || '').trim();
    const mimeType = String(req.body?.mimeType || 'image/jpeg').trim();
    const veiculo = String(req.body?.veiculo || '').trim();
    const observacaoUsuario = String(req.body?.observacao || '').trim();

    if (!imageBase64) {
      res.status(400).json({ error: 'Envie uma foto válida da avaria.' });
      return;
    }

    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    const safeMime = allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

    try {
      const prompt = [
        'Analise esta foto de avaria automotiva para uma oficina brasileira de funilaria e pintura (Cel-Car).',
        veiculo ? `Veículo informado: ${veiculo}.` : '',
        observacaoUsuario ? `Observação do atendente: ${observacaoUsuario}.` : '',
        'Identifique as peças visivelmente afetadas, classifique a gravidade geral (leve, media ou grave), estime o prazo em dias úteis e sugira itens de orçamento realistas em reais (BRL) separados por tipo: peca, funilaria, pintura, polimento ou mao_de_obra.',
        'Seja conservador e profissional: nunca invente danos ocultos como certos, mas mencione nas observações itens que precisam de conferência após desmontagem (ex: suportes internos, guias, alinhamento).',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Você é um orçamentista sênior de oficina de funilaria e pintura no Brasil. Responda sempre em português do Brasil, de forma objetiva e realista.',
        input: [
          {
            type: 'image',
            mime_type: safeMime,
            data: cleanBase64,
          },
          {
            type: 'text',
            text: prompt,
          },
        ],
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              resumo: { type: 'string', description: 'Resumo claro dos danos visíveis na foto' },
              gravidade: { type: 'string', enum: ['leve', 'media', 'grave'] },
              prazoSugeridoDias: { type: 'integer', description: 'Prazo estimado em dias úteis' },
              observacoes: {
                type: 'string',
                description: 'Itens ocultos ou verificações recomendadas após desmontagem',
              },
              itensSugeridos: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    tipo: {
                      type: 'string',
                      enum: ['peca', 'funilaria', 'pintura', 'polimento', 'mao_de_obra'],
                    },
                    descricao: { type: 'string' },
                    quantidade: { type: 'integer' },
                    valorUnitarioSugerido: { type: 'number' },
                    motivo: { type: 'string' },
                  },
                  required: ['tipo', 'descricao', 'quantidade', 'valorUnitarioSugerido', 'motivo'],
                },
              },
            },
            required: ['resumo', 'gravidade', 'prazoSugeridoDias', 'observacoes', 'itensSugeridos'],
          },
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'Não foi possível interpretar a foto enviada.' });
        return;
      }

      const analysis = JSON.parse(rawText);
      res.json({ analysis });
    } catch (err) {
      const msg = (err as Error).message || 'Erro ao analisar a foto.';
      console.error('Erro em /api/analyze-damage:', err);
      res.status(500).json({ error: msg });
    }
  });

  // Polish WhatsApp message with AI
  app.post('/api/improve-message', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: 'IA indisponível no momento.' });
      return;
    }

    const mensagem = String(req.body?.mensagem || '').trim();
    if (!mensagem) {
      res.status(400).json({ error: 'Mensagem vazia.' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction:
          'Você reescreve mensagens de orçamento de oficina automotiva para WhatsApp em português do Brasil. Mantenha TODOS os valores em R$, itens, prazos, validade, placa, CNPJ e chave PIX exatamente iguais — apenas torne o texto mais cordial, claro e profissional para o cliente. Retorne apenas a mensagem pronta, sem comentários.',
        input: mensagem,
        generation_config: { thinking_level: 'minimal' },
        store: false,
      });

      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: 'Sem resposta da IA.' });
        return;
      }
      res.json({ mensagem: text });
    } catch (err) {
      res.status(500).json({ error: (err as Error).message || 'Erro ao melhorar mensagem.' });
    }
  });

  // Vite in dev or static files in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Cel-Car Orçamentos rodando em http://localhost:${PORT} (armazenamento: ${STORAGE_MODE})`);
  });
}

startServer().catch((err) => {
  console.error('Falha ao iniciar servidor:', err);
  process.exit(1);
});
