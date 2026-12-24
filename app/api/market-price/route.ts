import { existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { localEstimate, roundToStoreCents } from "@/lib/prices";

const execFileAsync = promisify(execFile);

export const runtime = "nodejs";

const ZAI_BIN = "/usr/local/bin/z-ai";
const SEARCH_TIMEOUT_MS = 10000;
const CHAT_TIMEOUT_MS = 16000;

interface SearchHit {
  url?: string;
  name?: string;
  snippet?: string;
  host_name?: string;
}

interface EstimatePayload {
  ok: true;
  source: "web" | "ia" | "tabela";
  minCents: number;
  maxCents: number;
  suggestedCents: number;
  samples: number;
  reference: string;
  note: string;
  disclaimer: string;
  ms: number;
}

const cache = new Map<string, { at: number; payload: EstimatePayload }>();
const CACHE_TTL = 30 * 60 * 1000;

/* ---------- camadas de consulta: SDK (produção) → CLI (sandbox) → tabela ---------- */

interface ZaiClient {
  functions: { invoke: (name: string, args: Record<string, unknown>) => Promise<unknown> };
  createChatCompletion: (body: {
    messages: { role: string; content: string }[];
    stream?: boolean;
  }) => Promise<{ choices?: { message?: { content?: string } }[] }>;
}

let sdkClient: ZaiClient | null | undefined;

async function getSdkClient(): Promise<ZaiClient | null> {
  if (sdkClient !== undefined) return sdkClient;
  sdkClient = null;
  if (!process.env.ZAI_BASE_URL || !process.env.ZAI_API_KEY) return sdkClient;
  try {
    const mod = (await import("z-ai-web-dev-sdk")) as unknown as {
      default: new (config: { baseUrl: string; apiKey: string }) => ZaiClient;
    };
    sdkClient = new mod.default({
      baseUrl: process.env.ZAI_BASE_URL,
      apiKey: process.env.ZAI_API_KEY,
    });
  } catch {
    sdkClient = null;
  }
  return sdkClient;
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      setTimeout(() => reject(new Error("timeout")), ms);
    }),
  ]);
}

function parseLooseJson(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.search(/[[{]/);
    const end = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
    if (start === -1 || end <= start) return null;
    try {
      return JSON.parse(trimmed.slice(start, end + 1));
    } catch {
      return null;
    }
  }
}

async function runCli(args: string[], timeoutMs: number): Promise<unknown> {
  if (!existsSync(ZAI_BIN)) throw new Error("CLI indisponível");
  const { stdout } = await execFileAsync(ZAI_BIN, args, {
    timeout: timeoutMs,
    maxBuffer: 4 * 1024 * 1024,
    env: { ...process.env, PATH: `/usr/local/bin:${process.env.PATH ?? ""}` },
  });
  return parseLooseJson(stdout);
}

async function searchWeb(query: string): Promise<SearchHit[]> {
  const sdk = await getSdkClient();
  if (sdk) {
    const raw = await withTimeout(
      sdk.functions.invoke("web_search", { query, num: 8 }),
      SEARCH_TIMEOUT_MS
    );
    return Array.isArray(raw) ? (raw as SearchHit[]) : [];
  }
  const raw = await runCli(
    ["function", "-n", "web_search", "-a", JSON.stringify({ query, num: 8 })],
    SEARCH_TIMEOUT_MS
  );
  return Array.isArray(raw) ? (raw as SearchHit[]) : [];
}

async function askModel(system: string, prompt: string): Promise<string | null> {
  const sdk = await getSdkClient();
  if (sdk) {
    const result = await withTimeout(
      sdk.createChatCompletion({
        stream: false,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
      }),
      CHAT_TIMEOUT_MS
    );
    return result?.choices?.[0]?.message?.content ?? null;
  }
  const raw = await runCli(["chat", "-p", prompt, "--system", system], CHAT_TIMEOUT_MS);
  const content =
    (raw as { choices?: { message?: { content?: string } }[] })?.choices?.[0]?.message?.content ??
    "";
  return content || null;
}

/* ---------- extração de preços ---------- */

const PRICE_RE = /R\$\s*(\d{1,3}(?:\.\d{3})*(?:,\d{1,2})?)/g;
const PLAIN_CENTS_RE = /(\d{1,3}(?:\.\d{3})+,\d{2})/g;

function toBrlNumber(text: string): number {
  return Number(text.replace(/\./g, "").replace(",", "."));
}

function collectPrices(hits: SearchHit[]): number[] {
  const values: number[] = [];
  for (const hit of hits) {
    const text = `${hit.name ?? ""} ${hit.snippet ?? ""}`;
    if (!text) continue;

    for (const regex of [PRICE_RE, PLAIN_CENTS_RE]) {
      regex.lastIndex = 0;
      let match: RegExpExecArray | null;
      while ((match = regex.exec(text)) !== null) {
        const prefix = text.slice(Math.max(0, match.index - 16), match.index);
        if (/\d{1,3}x\s*(de|por)?\s*$/i.test(prefix)) continue; // parcelas
        const value = toBrlNumber(match[1]);
        if (!Number.isFinite(value) || value < 20 || value > 30000) continue;
        values.push(value);
      }
    }
  }
  return values;
}

function quantile(sorted: number[], q: number): number {
  if (!sorted.length) return 0;
  const position = (sorted.length - 1) * q;
  const base = Math.floor(position);
  const rest = position - base;
  const next = sorted[base + 1] ?? sorted[base];
  return sorted[base] + (next - sorted[base]) * rest;
}

/**
 * Acha o "preço mais comum" (moda) depois de descartar anúncios muito caros
 * (kits, peça original) e muito baratos (acessórios, usados), que distorcem a média.
 */
function bandFromPrices(values: number[]) {
  const sortedAll = [...values].sort((a, b) => a - b);
  const median = quantile(sortedAll, 0.5);

  const trimmed = sortedAll.filter(
    (value) => value >= median / 4 && value <= median * 2.5
  );
  const sorted = trimmed.length >= 3 ? trimmed : sortedAll;

  let anchor = quantile(sorted, 0.5);
  if (sorted.length >= 4) {
    let bestCount = -1;
    for (const value of sorted) {
      const low = value * 0.8;
      const high = value * 1.25;
      const count = sorted.filter((item) => item >= low && item <= high).length;
      if (count > bestCount) {
        bestCount = count;
        anchor = value;
      }
    }
    const cluster = sorted.filter((item) => item >= anchor * 0.8 && item <= anchor * 1.25);
    anchor = quantile(cluster.sort((a, b) => a - b), 0.5);
  }

  let min = Math.max(15, Math.round(anchor * 0.8));
  let max = Math.round(anchor * 1.4);
  if (max < min * 1.15) max = Math.round(min * 1.15);

  return {
    minCents: Math.round(min * 100),
    maxCents: Math.round(max * 100),
    suggestedCents: roundToStoreCents(Math.round(anchor * 100)),
  };
}

function referenceLabel(hits: SearchHit[]): string {
  const hosts = [
    ...new Set(
      hits
        .map((hit) => (hit.host_name ?? "").replace(/^www\./, "").trim())
        .filter((host) => host.length > 3)
    ),
  ].slice(0, 2);
  return hosts.length ? hosts.join(" e ") : "anúncios de mercado";
}

async function searchPrices(query: string): Promise<{ hits: SearchHit[]; prices: number[] }> {
  try {
    const hits = await searchWeb(query);
    return { hits, prices: collectPrices(hits) };
  } catch {
    return { hits: [], prices: [] };
  }
}

async function aiEstimate(
  description: string,
  vehicle: string,
  hits: SearchHit[],
  prices: number[]
): Promise<{ min: number; max: number; suggested: number; note: string } | null> {
  const context = hits.length
    ? `Anúncios encontrados (use como referência):\n${hits
        .slice(0, 6)
        .map((hit) => `- ${hit.name ?? ""} ${hit.snippet ?? ""}`.slice(0, 220))
        .join("\n")}\nPreços extraídos: ${prices.slice(0, 10).join(", ")}\n`
    : "";

  const system =
    "Você é um assistente de precificação de peças e serviços automotivos no Brasil. " +
    "Responda SOMENTE com JSON válido no formato " +
    '{"min": numero, "max": numero, "sugerido": numero, "nota": "texto curto"}. ' +
    "Valores em reais (BRL), de peça/serviço instalado ou entregue, sem parcelamento. " +
    "Use faixas realistas de mercado brasileiro e seja conservador.";

  const prompt =
    `Peça ou serviço: ${description}\n` +
    `Veículo: ${vehicle || "não informado"}\n` +
    `${context}` +
    "Retorne apenas o JSON.";

  try {
    const content = await askModel(system, prompt);
    if (!content) return null;
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as {
      min?: number;
      max?: number;
      sugerido?: number;
      nota?: string;
    };
    const min = Number(parsed.min);
    const max = Number(parsed.max);
    const suggested = Number(parsed.sugerido);
    if (![min, max, suggested].every((value) => Number.isFinite(value))) return null;
    if (min < 10 || max > 100000 || min > max) return null;
    return {
      min,
      max,
      suggested: suggested >= min && suggested <= max ? suggested : (min + max) / 2,
      note: typeof parsed.nota === "string" ? parsed.nota.slice(0, 140) : "",
    };
  } catch {
    return null;
  }
}

function buildPayload(
  source: EstimatePayload["source"],
  band: { minCents: number; maxCents: number; suggestedCents: number },
  samples: number,
  reference: string,
  note: string,
  ms: number
): EstimatePayload {
  return {
    ok: true,
    source,
    ...band,
    samples,
    reference,
    note,
    disclaimer: "Estimativa — sujeito a confirmação de estoque/fornecedor",
    ms,
  };
}

export async function POST(request: NextRequest) {
  const started = Date.now();
  let body: { description?: unknown; vehicle?: unknown; kind?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requisição inválida" }, { status: 400 });
  }

  const description = typeof body.description === "string" ? body.description.trim() : "";
  const vehicle = typeof body.vehicle === "string" ? body.vehicle.trim() : "";
  const kind = body.kind === "peca" ? "peca" : "servico";

  if (description.length < 2 || description.length > 140) {
    return NextResponse.json(
      { ok: false, error: "Descreva o item para consultar o valor" },
      { status: 400 }
    );
  }

  const cacheKey = `${description}|${vehicle}|${kind}`.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < CACHE_TTL) {
    return NextResponse.json({ ...cached.payload, ms: Date.now() - started });
  }

  // Serviços (funilaria, pintura, polimento) têm preços por painel/peça: anúncios
  // costumam ser de carro inteiro e confundem a faixa. Usa a tabela de referência.
  if (kind !== "peca") {
    const local = localEstimate(description, vehicle, kind);
    const result = buildPayload(
      "tabela",
      {
        minCents: local.minCents,
        maxCents: local.maxCents,
        suggestedCents: local.suggestedCents,
      },
      0,
      "tabela interna de serviços",
      "Faixa de referência de mercado por peça/painel. Confirme com a oficina.",
      Date.now() - started
    );
    cache.set(cacheKey, { at: Date.now(), payload: result });
    return NextResponse.json(result);
  }

  const query = `preço ${description} ${vehicle}`.replace(/\s+/g, " ").trim();

  try {
    const { hits, prices } = await searchPrices(query);
    const reference = referenceLabel(hits);

    if (prices.length >= 4) {
      const band = bandFromPrices(prices);
      const result = buildPayload(
        "web",
        band,
        prices.length,
        reference,
        `Faixa calculada a partir de ${prices.length} referências de mercado.`,
        Date.now() - started
      );
      cache.set(cacheKey, { at: Date.now(), payload: result });
      return NextResponse.json(result);
    }

    const ai = await aiEstimate(description, vehicle, hits, prices);
    if (ai) {
      const result = buildPayload(
        "ia",
        {
          minCents: Math.round(ai.min * 100),
          maxCents: Math.round(ai.max * 100),
          suggestedCents: roundToStoreCents(Math.round(ai.suggested * 100)),
        },
        prices.length,
        reference,
        ai.note || "Estimativa assistida por IA.",
        Date.now() - started
      );
      cache.set(cacheKey, { at: Date.now(), payload: result });
      return NextResponse.json(result);
    }
  } catch {
    /* cai na tabela de referência */
  }

  const local = localEstimate(description, vehicle, kind);
  const result = buildPayload(
    "tabela",
    {
      minCents: local.minCents,
      maxCents: local.maxCents,
      suggestedCents: local.suggestedCents,
    },
    0,
    "tabela interna",
    local.note,
    Date.now() - started
  );

  return NextResponse.json(result);
}
