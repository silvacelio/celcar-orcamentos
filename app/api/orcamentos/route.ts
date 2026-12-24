import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { accessSync, constants } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { Orcamento } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Ordem de preferência: DATA_DIR explícita → .data no app (quando gravável) → /tmp (serverless,
// ex.: Vercel, onde o diretório do app é somente leitura).
function resolveDataDir(): string {
  if (process.env.DATA_DIR) return path.join(process.env.DATA_DIR, "orcamentos");
  const local = path.join(process.cwd(), ".data");
  try {
    accessSync(process.cwd(), constants.W_OK);
    return local;
  } catch {
    return path.join(tmpdir(), "celcar-orcamentos");
  }
}

const DATA_DIR = resolveDataDir();
const FILE_PATH = path.join(DATA_DIR, "orcamentos.json");
const MAX_ITEMS = 200;

let writeChain: Promise<void> = Promise.resolve();

function serializeWrite(task: () => Promise<void>): Promise<void> {
  const run = writeChain.then(task, task);
  writeChain = run.catch(() => undefined);
  return run;
}

async function readAll(): Promise<Orcamento[]> {
  try {
    const raw = await readFile(FILE_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Orcamento[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(list: Orcamento[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const temp = `${FILE_PATH}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(list, null, 2));
  await rename(temp, FILE_PATH);
}

function nextNumero(list: Orcamento[]): string {
  const now = new Date();
  const yymm = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, "0")}`;
  const prefix = `OC-${yymm}-`;
  const numbers = list
    .map((item) => item.numero)
    .filter((numero) => typeof numero === "string" && numero.startsWith(prefix))
    .map((numero) => Number(numero.slice(prefix.length)))
    .filter((value) => Number.isFinite(value));
  const next = (numbers.length ? Math.max(...numbers) : 0) + 1;
  return `${prefix}${String(next).padStart(4, "0")}`;
}

export async function GET() {
  const list = await readAll();
  return NextResponse.json({ orcamentos: list });
}

export async function POST(request: NextRequest) {
  let body: { orcamento?: Orcamento };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Requisição inválida" }, { status: 400 });
  }

  const incoming = body?.orcamento;
  if (!incoming || typeof incoming !== "object" || !Array.isArray(incoming.items) || !incoming.client) {
    return NextResponse.json(
      { ok: false, error: "Orçamento inválido" },
      { status: 400 }
    );
  }

  let saved: Orcamento | null = null;
  const error = await serializeWrite(async () => {
    const list = await readAll();
    const id =
      incoming.id || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    let numero = incoming.numero || nextNumero(list);
    if (list.some((item) => item.id !== id && item.numero === numero)) {
      numero = nextNumero(list);
    }
    const record: Orcamento = {
      ...incoming,
      id,
      createdAt: incoming.createdAt || new Date().toISOString(),
      numero,
    };
    const index = list.findIndex((item) => item.id === record.id);
    if (index >= 0) list[index] = record;
    else list.unshift(record);
    const trimmed = list.slice(0, MAX_ITEMS);
    await writeAll(trimmed);
    saved = record;
  }).then(
    () => null,
    (err: Error) => err
  );

  if (error || !saved) {
    return NextResponse.json({ ok: false, error: "Falha ao salvar o orçamento" }, { status: 500 });
  }
  return NextResponse.json({ ok: true, orcamento: saved });
}

export async function DELETE(request: NextRequest) {
  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ ok: false, error: "Informe o id" }, { status: 400 });
  }

  let removed = false;
  const error = await serializeWrite(async () => {
    const list = await readAll();
    const filtered = list.filter((item) => item.id !== id);
    removed = filtered.length !== list.length;
    if (removed) await writeAll(filtered);
  }).then(
    () => null,
    (err: Error) => err
  );

  if (error) {
    return NextResponse.json({ ok: false, error: "Falha ao excluir" }, { status: 500 });
  }
  return NextResponse.json({ ok: removed });
}
