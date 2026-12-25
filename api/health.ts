import { getGeminiClient, getStorageInfo, type VercelReq, type VercelRes } from './_shared.js';

export default function handler(req: VercelReq, res: VercelRes) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    res.status(405).json({ error: 'Método não permitido.' });
    return;
  }

  const { storageMode } = getStorageInfo();
  res.status(200).json({
    ok: true,
    storageMode,
    aiConfigured: Boolean(getGeminiClient()),
  });
}
