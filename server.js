// server.ts
import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";

// src/lib/prices.ts
var SERVICE_TABLE = {
  pintura: [
    { keywords: ["para-choque", "parachoque", "choque"], label: "Pintura de para-choque (pe\xE7a)", min: 450, max: 780 },
    { keywords: ["capo", "cap\xF4"], label: "Pintura de cap\xF4 (pe\xE7a)", min: 550, max: 980 },
    { keywords: ["teto"], label: "Pintura de teto (pe\xE7a)", min: 700, max: 1250 },
    { keywords: ["porta-malas", "tampa traseira", "tampa"], label: "Pintura de tampa traseira", min: 500, max: 850 },
    { keywords: ["porta"], label: "Pintura de porta (unidade)", min: 480, max: 820 },
    { keywords: ["para-lama", "paralama"], label: "Pintura de para-lama (unidade)", min: 420, max: 720 },
    { keywords: ["lateral", "caixa de ar"], label: "Pintura de lateral traseira", min: 550, max: 950 },
    { keywords: ["retrovisor", "espelho", "capa"], label: "Pintura de capa de retrovisor", min: 140, max: 280 },
    { keywords: ["roda"], label: "Pintura / reforma de roda (unidade)", min: 180, max: 360 },
    { keywords: ["alongamento", "degrade", "esfumado"], label: "Alongamento / difus\xE3o de cor", min: 220, max: 420 }
  ],
  funilaria: [
    { keywords: ["para-choque", "parachoque", "recupera"], label: "Recupera\xE7\xE3o de para-choque pl\xE1stico", min: 280, max: 620 },
    { keywords: ["capo", "cap\xF4"], label: "Funilaria / alinhamento de cap\xF4", min: 380, max: 880 },
    { keywords: ["teto", "granizo"], label: "Funilaria de teto", min: 550, max: 1300 },
    { keywords: ["porta-malas", "tampa"], label: "Recupera\xE7\xE3o de tampa traseira", min: 350, max: 790 },
    { keywords: ["porta"], label: "Funilaria de porta (unidade)", min: 320, max: 780 },
    { keywords: ["para-lama", "paralama"], label: "Funilaria de para-lama", min: 280, max: 680 },
    { keywords: ["lateral", "longarina", "painel"], label: "Funilaria de lateral / painel", min: 480, max: 1200 },
    { keywords: ["martelinho", "desamassar"], label: "Martelinho de ouro (por pe\xE7a)", min: 180, max: 420 }
  ],
  polimento: [
    { keywords: ["vitrifica"], label: "Vitrifica\xE7\xE3o cer\xE2mica completa", min: 850, max: 1800 },
    { keywords: ["cristaliza"], label: "Cristaliza\xE7\xE3o / selante de pintura", min: 380, max: 720 },
    { keywords: ["farol", "farois", "lente"], label: "Revitaliza\xE7\xE3o de far\xF3is (par)", min: 140, max: 280 },
    { keywords: ["tecnico", "completo", "geral", "espelhamento"], label: "Polimento t\xE9cnico completo", min: 480, max: 980 },
    { keywords: ["comercial", "higieniza"], label: "Polimento comercial / simples", min: 280, max: 520 }
  ],
  mao_de_obra: [
    { keywords: ["desmontagem", "montagem"], label: "Desmontagem e montagem de pe\xE7as", min: 180, max: 450 },
    { keywords: ["alinhamento", "frente"], label: "Alinhamento de frente / painel", min: 320, max: 780 },
    { keywords: ["solda", "estiramento", "ciborg"], label: "Trabalho de esticador / solda MIG", min: 450, max: 1100 },
    { keywords: ["vedacao", "infiltra"], label: "Veda\xE7\xE3o e regulagem de porta", min: 160, max: 360 }
  ]
};
var DEFAULT_SERVICE_RANGE = {
  pintura: { label: "Pintura por pe\xE7a/painel (ref.)", min: 450, max: 820 },
  funilaria: { label: "Funilaria / recupera\xE7\xE3o por pe\xE7a (ref.)", min: 320, max: 750 },
  polimento: { label: "Polimento por pe\xE7a / servi\xE7o (ref.)", min: 180, max: 520 },
  mao_de_obra: { label: "M\xE3o de obra especializada (ref.)", min: 220, max: 540 }
};
var PARTS_TABLE = [
  { keywords: ["para-choque dianteiro", "parachoque dianteiro"], label: "Para-choque dianteiro (reposi\xE7\xE3o)", min: 380, max: 1150 },
  { keywords: ["para-choque traseiro", "parachoque traseiro"], label: "Para-choque traseiro (reposi\xE7\xE3o)", min: 340, max: 980 },
  { keywords: ["para-choque", "parachoque"], label: "Para-choque (reposi\xE7\xE3o)", min: 350, max: 1050 },
  { keywords: ["farol milha", "neblina"], label: "Farol de milha / neblina (un.)", min: 140, max: 420 },
  { keywords: ["farol"], label: "Farol principal (unidade)", min: 380, max: 1450 },
  { keywords: ["lanterna"], label: "Lanterna traseira (unidade)", min: 220, max: 860 },
  { keywords: ["capo", "cap\xF4"], label: "Cap\xF4 novo (chapa reposi\xE7\xE3o)", min: 780, max: 1950 },
  { keywords: ["para-lama", "paralama"], label: "Para-lama dianteiro (unidade)", min: 320, max: 890 },
  { keywords: ["porta"], label: "Folha / porta completa (reposi\xE7\xE3o)", min: 850, max: 2400 },
  { keywords: ["grade"], label: "Grade frontal / inferior", min: 160, max: 620 },
  { keywords: ["retrovisor"], label: "Retrovisor completo (unidade)", min: 210, max: 780 },
  { keywords: ["para-brisa", "parabrisa"], label: "Para-brisa com instala\xE7\xE3o", min: 650, max: 1650 },
  { keywords: ["alma"], label: "Alma / refor\xE7o de para-choque", min: 260, max: 780 },
  { keywords: ["guia", "suporte"], label: "Guia / suporte de para-choque", min: 45, max: 180 },
  { keywords: ["radiador", "condensador"], label: "Radiador / condensador", min: 420, max: 1200 },
  { keywords: ["friso", "emblema", "moldura"], label: "Friso / moldura / acabamento", min: 65, max: 290 },
  { keywords: ["tinta", "verniz", "primer", "material"], label: "Material de pintura / verniz", min: 180, max: 520 }
];
function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function lookupReferencePrice(tipo, descricao) {
  const norm = normalize(descricao);
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (tipo === "peca") {
    const match2 = PARTS_TABLE.find(
      (entry) => entry.keywords.some((kw) => norm.includes(normalize(kw)))
    );
    const min = match2 ? match2.min : 180;
    const max = match2 ? match2.max : 680;
    const suggested2 = Math.round((min + max) / 2 / 10) * 10;
    return {
      min,
      max,
      suggested: suggested2,
      source: "tabela",
      label: match2 ? match2.label : "Tabela interna de pe\xE7as (estimativa geral)",
      note: "Estimativa \u2014 sujeito a confirma\xE7\xE3o de estoque/fornecedor",
      fetchedAt: now
    };
  }
  const list = SERVICE_TABLE[tipo];
  const match = list.find(
    (entry) => entry.keywords.some((kw) => norm.includes(normalize(kw)))
  );
  const range = match ?? DEFAULT_SERVICE_RANGE[tipo];
  const suggested = Math.round((range.min + range.max) / 2 / 10) * 10;
  return {
    min: range.min,
    max: range.max,
    suggested,
    source: "tabela",
    label: range.label,
    note: "Estimativa \u2014 sujeito a confirma\xE7\xE3o de estoque/fornecedor",
    fetchedAt: now
  };
}

// server.ts
var PORT = Number(process.env.PORT || 3e3);
var MAX_QUOTES = 200;
var VALID_STATUSES = [
  "rascunho",
  "aguardando",
  "aprovado",
  "em_servico",
  "pronto",
  "entregue",
  "recusado"
];
var VALID_ITEM_TYPES = [
  "peca",
  "funilaria",
  "pintura",
  "polimento",
  "mao_de_obra"
];
function resolveDataFile() {
  const candidates = [];
  if (process.env.DATA_DIR) {
    candidates.push({ dir: process.env.DATA_DIR, mode: "DATA_DIR" });
  }
  candidates.push({ dir: path.resolve(process.cwd(), ".data"), mode: "local" });
  candidates.push({ dir: "/tmp/celcar-data", mode: "tmp" });
  for (const candidate of candidates) {
    try {
      fs.mkdirSync(candidate.dir, { recursive: true });
      const testFile = path.join(candidate.dir, ".write-check");
      fs.writeFileSync(testFile, "ok");
      fs.unlinkSync(testFile);
      return {
        file: path.join(candidate.dir, "orcamentos.json"),
        storageMode: candidate.mode
      };
    } catch {
    }
  }
  return { file: "/tmp/orcamentos.json", storageMode: "tmp" };
}
var { file: DATA_FILE, storageMode: STORAGE_MODE } = resolveDataFile();
function readQuotes() {
  try {
    if (!fs.existsSync(DATA_FILE)) return [];
    const raw = fs.readFileSync(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
function writeQuotes(list) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(list.slice(0, MAX_QUOTES), null, 2), "utf-8");
}
function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } }
  });
}
function extractUrlCitations(interaction) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output" && Array.isArray(step.content)) {
      for (const block of step.content) {
        if (block.type === "text" && Array.isArray(block.annotations)) {
          for (const ann of block.annotations) {
            if (ann.type === "url_citation" && typeof ann.url === "string" && !seen.has(ann.url)) {
              seen.add(ann.url);
              out.push({
                url: ann.url,
                title: typeof ann.title === "string" ? ann.title : void 0
              });
            }
          }
        }
      }
    }
  }
  return out.slice(0, 5);
}
function parseJsonFromText(text) {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error("Resposta JSON inv\xE1lida da IA");
  }
}
async function startServer() {
  const app = express();
  app.use(express.json({ limit: "15mb" }));
  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      storageMode: STORAGE_MODE,
      aiConfigured: Boolean(getGeminiClient())
    });
  });
  app.get("/api/orcamentos", (_req, res) => {
    try {
      const items = readQuotes();
      res.json({ orcamentos: items, storageMode: STORAGE_MODE });
    } catch (err) {
      res.status(500).json({ error: err.message || "Erro ao ler or\xE7amentos" });
    }
  });
  app.post("/api/orcamentos", (req, res) => {
    try {
      const body = req.body;
      if (!body || typeof body !== "object" || !body.id || !Array.isArray(body.itens)) {
        res.status(400).json({ error: "Dados do or\xE7amento inv\xE1lidos." });
        return;
      }
      const safeStatus = VALID_STATUSES.includes(body.status) ? body.status : "rascunho";
      const now = (/* @__PURE__ */ new Date()).toISOString();
      const normalized = {
        ...body,
        id: String(body.id).slice(0, 80),
        numero: String(body.numero || `CC-${Date.now().toString().slice(-5)}`).slice(0, 40),
        status: safeStatus,
        createdAt: typeof body.createdAt === "string" ? body.createdAt : now,
        updatedAt: now,
        itens: body.itens.slice(0, 100).map((it, idx2) => ({
          id: String(it.id || `item-${idx2}`),
          tipo: VALID_ITEM_TYPES.includes(it.tipo) ? it.tipo : "peca",
          descricao: String(it.descricao || "").slice(0, 240),
          quantidade: Math.max(0, Number(it.quantidade) || 1),
          valorUnitario: Math.max(0, Number(it.valorUnitario) || 0),
          origemPainel: it.origemPainel ? String(it.origemPainel).slice(0, 80) : void 0,
          observacao: it.observacao ? String(it.observacao).slice(0, 240) : void 0,
          estimativa: it.estimativa
        }))
      };
      const existing = readQuotes();
      const idx = existing.findIndex((q) => q.id === normalized.id);
      if (idx >= 0) {
        existing[idx] = normalized;
      } else {
        existing.unshift(normalized);
      }
      existing.sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));
      writeQuotes(existing);
      res.json({ orcamento: normalized, total: Math.min(existing.length, MAX_QUOTES) });
    } catch (err) {
      res.status(500).json({ error: err.message || "Erro ao salvar or\xE7amento" });
    }
  });
  app.patch("/api/orcamentos/:id/status", (req, res) => {
    try {
      const id = String(req.params.id);
      const status = String(req.body?.status || "");
      if (!VALID_STATUSES.includes(status)) {
        res.status(400).json({ error: "Status inv\xE1lido." });
        return;
      }
      const existing = readQuotes();
      const idx = existing.findIndex((q) => q.id === id);
      if (idx < 0) {
        res.status(404).json({ error: "Or\xE7amento n\xE3o encontrado." });
        return;
      }
      existing[idx] = { ...existing[idx], status, updatedAt: (/* @__PURE__ */ new Date()).toISOString() };
      writeQuotes(existing);
      res.json({ orcamento: existing[idx] });
    } catch (err) {
      res.status(500).json({ error: err.message || "Erro ao atualizar status" });
    }
  });
  app.delete("/api/orcamentos/:id", (req, res) => {
    try {
      const id = String(req.params.id);
      const existing = readQuotes();
      const next = existing.filter((q) => q.id !== id);
      if (next.length === existing.length) {
        res.status(404).json({ error: "Or\xE7amento n\xE3o encontrado." });
        return;
      }
      writeQuotes(next);
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: err.message || "Erro ao excluir or\xE7amento" });
    }
  });
  app.post("/api/market-price", async (req, res) => {
    const tipoRaw = String(req.body?.tipo || "peca");
    const tipo = VALID_ITEM_TYPES.includes(tipoRaw) ? tipoRaw : "peca";
    const descricao = String(req.body?.descricao || "").trim();
    const veiculo = String(req.body?.veiculo || "").trim();
    if (!descricao) {
      res.status(400).json({ error: "Informe a descri\xE7\xE3o do item para consultar o pre\xE7o." });
      return;
    }
    const fallback = lookupReferencePrice(tipo, descricao);
    if (tipo !== "peca") {
      res.json({
        estimativa: {
          ...fallback,
          note: "Tabela interna por pe\xE7a/painel \u2014 estimativa sujeita a avalia\xE7\xE3o presencial"
        }
      });
      return;
    }
    const ai = getGeminiClient();
    if (!ai) {
      res.json({
        estimativa: {
          ...fallback,
          label: `${fallback.label} (tabela interna)`,
          note: "Estimativa \u2014 sujeito a confirma\xE7\xE3o de estoque/fornecedor"
        }
      });
      return;
    }
    try {
      const queryContext = [descricao, veiculo].filter(Boolean).join(" ");
      const prompt = [
        `Pesquise pre\xE7os reais no Brasil (em reais, BRL) para a pe\xE7a automotiva: "${queryContext}".`,
        "Considere apenas a pe\xE7a avulsa (descarte kits completos, adesivos, parafusos ou acess\xF3rios paralelos irrelevantes).",
        "Use o miolo da amostra de mercado (faixa realista de pre\xE7o m\xEDnimo e m\xE1ximo para pe\xE7a nova de reposi\xE7\xE3o no varejo brasileiro).",
        "Responda ESTRITAMENTE em JSON com as chaves: min (n\xFAmero inteiro), max (n\xFAmero inteiro), suggested (n\xFAmero inteiro), summary (string curta em portugu\xEAs citando o que foi considerado)."
      ].join("\n");
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        system_instruction: "Voc\xEA \xE9 um especialista em cota\xE7\xE3o de autope\xE7as de funilaria e carroceria no Brasil. Retorne apenas JSON v\xE1lido com valores num\xE9ricos em reais (BRL).",
        tools: [{ type: "google_search" }],
        generation_config: { thinking_level: "low" },
        store: false
      });
      const rawText = interaction.output_text || "";
      const parsed = parseJsonFromText(rawText);
      const min = Math.max(10, Math.round(Number(parsed.min) || fallback.min));
      const max = Math.max(min, Math.round(Number(parsed.max) || fallback.max));
      const suggested = Math.min(
        max,
        Math.max(min, Math.round(Number(parsed.suggested) || (min + max) / 2))
      );
      const sources = extractUrlCitations(
        interaction
      );
      res.json({
        estimativa: {
          min,
          max,
          suggested,
          source: "mercado",
          label: typeof parsed.summary === "string" && parsed.summary.trim() ? parsed.summary.trim().slice(0, 140) : "Faixa consultada em an\xFAncios de mercado no Brasil",
          note: "Estimativa \u2014 sujeito a confirma\xE7\xE3o de estoque/fornecedor",
          sources,
          fetchedAt: (/* @__PURE__ */ new Date()).toISOString()
        }
      });
    } catch (err) {
      console.error("Erro na consulta de pre\xE7o com IA:", err);
      res.json({
        estimativa: {
          ...fallback,
          label: `${fallback.label} (tabela interna)`,
          note: "Consulta online indispon\xEDvel no momento \u2014 usando faixa de refer\xEAncia edit\xE1vel"
        }
      });
    }
  });
  app.post("/api/analyze-damage", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: "Servi\xE7o de an\xE1lise por foto indispon\xEDvel no momento. Verifique a chave da API em Settings > Secrets."
      });
      return;
    }
    const imageBase64 = String(req.body?.imageBase64 || "").trim();
    const mimeType = String(req.body?.mimeType || "image/jpeg").trim();
    const veiculo = String(req.body?.veiculo || "").trim();
    const observacaoUsuario = String(req.body?.observacao || "").trim();
    if (!imageBase64) {
      res.status(400).json({ error: "Envie uma foto v\xE1lida da avaria." });
      return;
    }
    const allowedMimes = ["image/jpeg", "image/png", "image/webp"];
    const safeMime = allowedMimes.includes(mimeType) ? mimeType : "image/jpeg";
    const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    try {
      const prompt = [
        "Analise esta foto de avaria automotiva para uma oficina brasileira de funilaria e pintura (Cel-Car).",
        veiculo ? `Ve\xEDculo informado: ${veiculo}.` : "",
        observacaoUsuario ? `Observa\xE7\xE3o do atendente: ${observacaoUsuario}.` : "",
        "Identifique as pe\xE7as visivelmente afetadas, classifique a gravidade geral (leve, media ou grave), estime o prazo em dias \xFAteis e sugira itens de or\xE7amento realistas em reais (BRL) separados por tipo: peca, funilaria, pintura, polimento ou mao_de_obra.",
        "Seja conservador e profissional: nunca invente danos ocultos como certos, mas mencione nas observa\xE7\xF5es itens que precisam de confer\xEAncia ap\xF3s desmontagem (ex: suportes internos, guias, alinhamento)."
      ].filter(Boolean).join("\n");
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: "Voc\xEA \xE9 um or\xE7amentista s\xEAnior de oficina de funilaria e pintura no Brasil. Responda sempre em portugu\xEAs do Brasil, de forma objetiva e realista.",
        input: [
          {
            type: "image",
            mime_type: safeMime,
            data: cleanBase64
          },
          {
            type: "text",
            text: prompt
          }
        ],
        generation_config: { thinking_level: "low" },
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              resumo: { type: "string", description: "Resumo claro dos danos vis\xEDveis na foto" },
              gravidade: { type: "string", enum: ["leve", "media", "grave"] },
              prazoSugeridoDias: { type: "integer", description: "Prazo estimado em dias \xFAteis" },
              observacoes: {
                type: "string",
                description: "Itens ocultos ou verifica\xE7\xF5es recomendadas ap\xF3s desmontagem"
              },
              itensSugeridos: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    tipo: {
                      type: "string",
                      enum: ["peca", "funilaria", "pintura", "polimento", "mao_de_obra"]
                    },
                    descricao: { type: "string" },
                    quantidade: { type: "integer" },
                    valorUnitarioSugerido: { type: "number" },
                    motivo: { type: "string" }
                  },
                  required: ["tipo", "descricao", "quantidade", "valorUnitarioSugerido", "motivo"]
                }
              }
            },
            required: ["resumo", "gravidade", "prazoSugeridoDias", "observacoes", "itensSugeridos"]
          }
        },
        store: false
      });
      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "N\xE3o foi poss\xEDvel interpretar a foto enviada." });
        return;
      }
      const analysis = JSON.parse(rawText);
      res.json({ analysis });
    } catch (err) {
      const msg = err.message || "Erro ao analisar a foto.";
      console.error("Erro em /api/analyze-damage:", err);
      res.status(500).json({ error: msg });
    }
  });
  app.post("/api/improve-message", async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({ error: "IA indispon\xEDvel no momento." });
      return;
    }
    const mensagem = String(req.body?.mensagem || "").trim();
    if (!mensagem) {
      res.status(400).json({ error: "Mensagem vazia." });
      return;
    }
    try {
      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        system_instruction: "Voc\xEA reescreve mensagens de or\xE7amento de oficina automotiva para WhatsApp em portugu\xEAs do Brasil. Mantenha TODOS os valores em R$, itens, prazos, validade, placa, CNPJ e chave PIX exatamente iguais \u2014 apenas torne o texto mais cordial, claro e profissional para o cliente. Retorne apenas a mensagem pronta, sem coment\xE1rios.",
        input: mensagem,
        generation_config: { thinking_level: "minimal" },
        store: false
      });
      const text = interaction.output_text?.trim();
      if (!text) {
        res.status(502).json({ error: "Sem resposta da IA." });
        return;
      }
      res.json({ mensagem: text });
    } catch (err) {
      res.status(500).json({ error: err.message || "Erro ao melhorar mensagem." });
    }
  });
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    app.use(express.static(distDir));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Cel-Car Or\xE7amentos rodando em http://localhost:${PORT} (armazenamento: ${STORAGE_MODE})`);
  });
}
startServer().catch((err) => {
  console.error("Falha ao iniciar servidor:", err);
  process.exit(1);
});
