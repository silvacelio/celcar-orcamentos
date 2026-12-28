import { getGeminiClient, parseBody, parseJsonFromText, type VercelReq, type VercelRes } from './_shared.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Serviço de análise por foto indisponível. Configure a variável GEMINI_API_KEY nas configurações da Vercel.',
    });
    return;
  }

  const body = parseBody(req.body);
  const imageBase64 = String(body.imageBase64 || '').trim();
  const mimeType = String(body.mimeType || 'image/jpeg').trim();
  const veiculo = String(body.veiculo || '').trim();
  const observacaoUsuario = String(body.observacao || '').trim();

  if (!imageBase64) {
    res.status(400).json({ error: 'Envie uma foto válida da avaria.' });
    return;
  }

  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  const safeMime = allowedMimes.includes(mimeType) ? mimeType : 'image/jpeg';
  const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');

  if (cleanBase64.length > 5_500_000) {
    res.status(413).json({
      error: 'A imagem enviada é muito grande. Tente uma foto menor ou tirada pela câmera.',
    });
    return;
  }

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
      model: 'gemini-3.5-flash-lite',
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

    const analysis = parseJsonFromText(rawText);
    res.status(200).json({ analysis });
  } catch (err) {
    console.error('Erro em /api/analyze-damage:', err);
    res.status(500).json({ error: (err as Error).message || 'Erro ao analisar a foto.' });
  }
}
