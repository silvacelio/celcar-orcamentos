import { getGeminiClient, parseBody, type VercelReq, type VercelRes } from './_shared.js';

export default async function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'IA indisponível. Configure a variável GEMINI_API_KEY nas configurações da Vercel.',
    });
    return;
  }

  const body = parseBody(req.body);
  const mensagem = String(body.mensagem || '').trim();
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
    res.status(200).json({ mensagem: text });
  } catch (err) {
    res.status(500).json({ error: (err as Error).message || 'Erro ao melhorar mensagem.' });
  }
}
