import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import type { ItemType, MarketSource, QuoteRecord, QuoteStatus } from '../src/types.js';

export interface VercelReq {
  method?: string;
  body?: unknown;
  query?: Record<string, string | string[] | undefined>;
}

export interface VercelRes {
  status: (code: number) => VercelRes;
  json: (data: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

export const MAX_QUOTES = 200;

export const VALID_STATUSES: QuoteStatus[] = [
  'rascunho',
  'aguardando',
  'aprovado',
  'em_servico',
  'pronto',
  'entregue',
  'recusado',
];

export const VALID_ITEM_TYPES: ItemType[] = [
  'peca',
  'funilaria',
  'pintura',
  'polimento',
  'mao_de_obra',
];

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
      // Read-only filesystem (e.g., Vercel) -> fall through to /tmp
    }
  }
  return { file: '/tmp/orcamentos.json', storageMode: 'tmp' };
}

export function getStorageInfo(): { file: string; storageMode: string } {
  return resolveDataFile();
}

export function readQuotes(): { quotes: QuoteRecord[]; storageMode: string } {
  const { file, storageMode } = resolveDataFile();
  try {
    if (!fs.existsSync(file)) return { quotes: [], storageMode };
    const raw = fs.readFileSync(file, 'utf-8');
    const parsed = JSON.parse(raw);
    return { quotes: Array.isArray(parsed) ? parsed : [], storageMode };
  } catch {
    return { quotes: [], storageMode };
  }
}

export function writeQuotes(list: QuoteRecord[]): string {
  const { file, storageMode } = resolveDataFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(list.slice(0, MAX_QUOTES), null, 2), 'utf-8');
  return storageMode;
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

export function parseBody(body: unknown): Record<string, unknown> {
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      const parsed = JSON.parse(body);
      return typeof parsed === 'object' && parsed !== null
        ? (parsed as Record<string, unknown>)
        : {};
    } catch {
      return {};
    }
  }
  if (typeof body === 'object') {
    return body as Record<string, unknown>;
  }
  return {};
}

export function parseJsonFromText(text: string): unknown {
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

export function extractUrlCitations(interaction: {
  steps?: Array<Record<string, unknown>>;
}): MarketSource[] {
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
