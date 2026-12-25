import { lookupReferencePrice } from '../src/lib/prices.js';
import type { ItemType } from '../src/types.js';
import {
  VALID_ITEM_TYPES,
  extractUrlCitations,
  getGeminiClient,
  parseBody,
  parseJsonFromText,
  type VercelReq,
  type VercelRes,
} from './_shared.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const body = parseBody(req.body);
  const tipoRaw = String(body.tipo || 'peca') as ItemType;
  const tipo: ItemType = VALID_ITEM_TYPES.includes(tipoRaw) ? tipoRaw : 'peca';
  const descricao = String(body.descricao || '').trim();
  const veiculo = String(body.veiculo || '').trim();

  if (!descricao) {
    res.status(400).json({ error: 'Informe a descrição do item para consultar o preço.' });
    return;
  }

  const fallback = lookupReferencePrice(tipo, descricao);

  if (tipo !== 'peca') {
    res.status(200).json({
      estimativa: {
        ...fallback,
        note: 'Tabela interna por peça/painel — estimativa sujeita a avaliação presencial',
      },
    });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(200).json({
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

    res.status(200).json({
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
    res.status(200).json({
      estimativa: {
        ...fallback,
        label: `${fallback.label} (tabela interna)`,
        note: 'Consulta online indisponível no momento — usando faixa de referência editável',
      },
    });
  }
}
