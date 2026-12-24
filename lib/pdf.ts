import { jsPDF } from "jspdf";
import type { Orcamento } from "./types";
import { brl } from "./money";
import { computeTotals } from "./calcs";

const PAGE_W = 210;
const PAGE_H = 297;
const M = 14;
const CW = PAGE_W - M * 2; // 182

const COLORS = {
  navy: [20, 38, 63] as [number, number, number],
  ink: [16, 28, 46] as [number, number, number],
  inkSoft: [60, 77, 102] as [number, number, number],
  muted: [110, 124, 144] as [number, number, number],
  line: [227, 233, 242] as [number, number, number],
  soft: [246, 249, 253] as [number, number, number],
  accent: [238, 106, 31] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
  paleOnNavy: [186, 199, 219] as [number, number, number],
};

type RGB = [number, number, number];

const dateFmt = new Intl.DateTimeFormat("pt-BR");
const timeFmt = new Intl.DateTimeFormat("pt-BR", { hour: "2-digit", minute: "2-digit" });

function fill(doc: jsPDF, color: RGB) {
  doc.setFillColor(color[0], color[1], color[2]);
}

function stroke(doc: jsPDF, color: RGB) {
  doc.setDrawColor(color[0], color[1], color[2]);
}

function textColor(doc: jsPDF, color: RGB) {
  doc.setTextColor(color[0], color[1], color[2]);
}

function fitText(doc: jsPDF, text: string, maxWidth: number): string {
  if (!text) return "";
  if (doc.getTextWidth(text) <= maxWidth) return text;
  let out = text;
  while (out.length > 2 && doc.getTextWidth(`${out}…`) > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Falha ao carregar assinatura"));
    img.src = src;
  });
}

/** Recorta as bordas transparentes da assinatura para ela ocupar a linha do PDF. */
async function trimmedSignature(
  src: string
): Promise<{ src: string; width: number; height: number } | null> {
  try {
    const img = await loadImageElement(src);
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) return null;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0);

    const data = ctx.getImageData(0, 0, w, h).data;
    let minX = w;
    let minY = h;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        if (data[(y * w + x) * 4 + 3] > 12) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) return null;

    const pad = 6;
    minX = Math.max(0, minX - pad);
    minY = Math.max(0, minY - pad);
    maxX = Math.min(w - 1, maxX + pad);
    maxY = Math.min(h - 1, maxY + pad);
    const cw = maxX - minX + 1;
    const ch = maxY - minY + 1;

    const out = document.createElement("canvas");
    out.width = cw;
    out.height = ch;
    const octx = out.getContext("2d");
    if (!octx) return null;
    octx.drawImage(canvas, minX, minY, cw, ch, 0, 0, cw, ch);
    return { src: out.toDataURL("image/png"), width: cw, height: ch };
  } catch {
    return null;
  }
}

function loadImage(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    if (typeof Image === "undefined") {
      reject(new Error("Image indisponível"));
      return;
    }
    const img = new Image();
    img.onload = () =>
      resolve({ width: img.naturalWidth || img.width, height: img.naturalHeight || img.height });
    img.onerror = () => reject(new Error("Falha ao carregar assinatura"));
    img.src = src;
  });
}

function slugify(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .toLowerCase();
}

export function pdfFileName(orcamento: Orcamento): string {
  const who = slugify(orcamento.client.name) || "cliente";
  return `Orcamento_CelCar_${orcamento.numero}_${who}.pdf`.replace(/\s+/g, "_");
}

export interface PdfResult {
  blob: Blob;
  fileName: string;
  pages: number;
}

export async function buildOrcamentoPdf(orcamento: Orcamento): Promise<PdfResult> {
  const totals = computeTotals(orcamento.items, orcamento.discountCents);
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const created = new Date(orcamento.createdAt);
  const validUntil = new Date(created.getTime() + Math.max(1, orcamento.prazoDias) * 86400000);

  const printableItems = orcamento.items.filter(
    (item) => item.description.trim() && item.unitCents > 0 && item.qty > 0
  );
  const printable = printableItems.length ? printableItems : orcamento.items.slice(0, 1);
  const hasEstimates = printable.some((item) => item.estimate);

  let page = 1;

  function drawChrome() {
    fill(doc, COLORS.navy);
    doc.rect(0, 0, PAGE_W, 36, "F");
    fill(doc, COLORS.accent);
    doc.rect(0, 36, PAGE_W, 1.6, "F");

    textColor(doc, COLORS.white);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text(fitText(doc, orcamento.company.name, 126), M, 13);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    textColor(doc, COLORS.paleOnNavy);
    doc.text("Orçamento de funilaria, pintura e peças", M, 19.6);

    doc.setFontSize(7.4);
    doc.text(fitText(doc, orcamento.company.address, 126), M, 26.6);

    const contact = [
      orcamento.company.whatsapp ? `WhatsApp ${orcamento.company.whatsapp}` : "",
      orcamento.company.cnpj ? `CNPJ ${orcamento.company.cnpj}` : "",
    ]
      .filter(Boolean)
      .join("  ·  ");
    doc.text(fitText(doc, contact || " ", 126), M, 31.4);

    textColor(doc, COLORS.paleOnNavy);
    doc.setFontSize(6.8);
    doc.text("ORÇAMENTO Nº", PAGE_W - M, 9.4, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12.5);
    textColor(doc, COLORS.white);
    doc.text(orcamento.numero, PAGE_W - M, 16.4, { align: "right" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    textColor(doc, COLORS.paleOnNavy);
    doc.text(
      `Emitido em ${dateFmt.format(created)} às ${timeFmt.format(created)}`,
      PAGE_W - M,
      22,
      { align: "right" }
    );

  }

  function drawFooter(pageNumber: number, totalPages: number) {
    stroke(doc, COLORS.line);
    doc.setLineWidth(0.25);
    doc.line(M, 280.5, PAGE_W - M, 280.5);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.6);
    textColor(doc, COLORS.muted);
    const line = [
      orcamento.company.name,
      orcamento.company.whatsapp ? `WhatsApp ${orcamento.company.whatsapp}` : "",
      orcamento.company.cnpj ? `CNPJ ${orcamento.company.cnpj}` : "",
    ]
      .filter(Boolean)
      .join("  ·  ");
    doc.text(fitText(doc, line, 148), M, 285.4);
    doc.text(`Página ${pageNumber} de ${totalPages}`, PAGE_W - M, 285.4, { align: "right" });
  }

  function newPage() {
    doc.addPage();
    page += 1;
    drawChrome();
  }

  /* ---------- cabeçalho do documento ---------- */

  drawChrome();
  let y = 44;

  /* ---------- cliente e veículo ---------- */

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const notesLines = orcamento.client.notes.trim()
    ? doc.splitTextToSize(orcamento.client.notes.trim(), 150)
    : [];

  const boxH = 27 + (notesLines.length ? 4.5 + notesLines.length * 3.9 : 0);

  fill(doc, COLORS.soft);
  doc.roundedRect(M, y, CW, boxH, 2.2, 2.2, "F");
  stroke(doc, COLORS.line);
  doc.setLineWidth(0.25);
  doc.roundedRect(M, y, CW, boxH, 2.2, 2.2, "S");

  const label = (lx: number, ly: number, text: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.3);
    textColor(doc, COLORS.muted);
    doc.text(text.toUpperCase(), lx, ly);
  };
  const value = (lx: number, ly: number, text: string, maxW: number) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    textColor(doc, COLORS.ink);
    doc.text(fitText(doc, text || "—", maxW), lx, ly);
  };

  label(M + 5, y + 9.6, "Cliente");
  value(M + 5, y + 13.6, orcamento.client.name, 80);
  label(M + 90, y + 9.6, "Veículo / ano");
  value(M + 90, y + 13.6, orcamento.client.vehicle, 92);

  label(M + 5, y + 18.6, "Telefone / WhatsApp");
  value(M + 5, y + 22.6, orcamento.client.phone, 80);
  label(M + 90, y + 18.6, "Placa");
  value(M + 90, y + 22.6, orcamento.client.plate.toUpperCase(), 26);
  label(M + 126, y + 18.6, "Cor");
  value(M + 126, y + 22.6, orcamento.client.color, 62);

  if (notesLines.length) {
    label(M + 5, y + 27.4, "Observação");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.4);
    textColor(doc, COLORS.inkSoft);
    doc.text(notesLines, M + 5, y + 31.2);
  }

  y += boxH + 7;

  /* ---------- tabela de itens ---------- */

  const COLS = {
    numX: 18,
    descX: 26,
    descW: 102,
    qtdX: 136,
    unitRight: 166,
    totalRight: 196,
  };

  function drawTableHead() {
    fill(doc, COLORS.navy);
    doc.rect(M, y, CW, 8, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.6);
    textColor(doc, COLORS.white);
    doc.text("#", COLS.numX, y + 5.2, { align: "center" });
    doc.text("DESCRIÇÃO", COLS.descX, y + 5.2);
    doc.text("QTD", COLS.qtdX, y + 5.2, { align: "center" });
    doc.text("VALOR UNIT.", COLS.unitRight, y + 5.2, { align: "right" });
    doc.text("SUBTOTAL", COLS.totalRight, y + 5.2, { align: "right" });
    y += 8;
  }

  drawTableHead();

  printable.forEach((item, index) => {
    const description = item.description.trim() || "—";
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    const descLines = doc.splitTextToSize(description, COLS.descW);
    const kind = item.kind === "peca" ? "Peça nova" : item.kind === "funilaria" ? "Funilaria" : item.kind === "pintura" ? "Pintura" : "Polimento";
    const meta = `${kind}${item.estimate ? " · estimativa de mercado *" : ""}`;
    const rowH = 4 + descLines.length * 4.3 + 3 + 3;

    if (y + rowH > 238) {
      newPage();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.4);
      textColor(doc, COLORS.muted);
      const continuation = [
        orcamento.client.name ? `Cliente: ${orcamento.client.name}` : "",
        orcamento.client.vehicle,
        orcamento.client.plate ? `Placa ${orcamento.client.plate.toUpperCase()}` : "",
      ]
        .filter(Boolean)
        .join("  ·  ");
      if (continuation) doc.text(fitText(doc, continuation, CW), M, 47);
      y = 52;
      drawTableHead();
    }

    if (index % 2 === 1) {
      fill(doc, [250, 252, 255]);
      doc.rect(M, y, CW, rowH, "F");
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.2);
    textColor(doc, COLORS.ink);
    doc.text(descLines, COLS.descX, y + 4.2);

    doc.setFontSize(6.4);
    textColor(doc, item.estimate ? [154, 96, 32] : COLORS.muted);
    doc.text(meta, COLS.descX, y + 4.2 + descLines.length * 4.3 + 2.6);

    doc.setFontSize(8.8);
    textColor(doc, COLORS.ink);
    doc.text(String(item.qty), COLS.numX, y + 4.9, { align: "center" });
    doc.text(brl(item.unitCents), COLS.unitRight, y + 4.9, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(brl(Math.round(item.qty * item.unitCents)), COLS.totalRight, y + 4.9, {
      align: "right",
    });

    stroke(doc, [234, 239, 246]);
    doc.setLineWidth(0.2);
    doc.line(M, y + rowH, PAGE_W - M, y + rowH);
    y += rowH;
  });

  if (hasEstimates) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.9);
    textColor(doc, COLORS.muted);
    doc.text(
      "* Estimativa de mercado: faixa sugerida com base em anúncios e pode variar conforme estoque, fornecedor e região. Confirmar antes da compra.",
      M,
      y + 5.4
    );
    y += 10;
  }

  /* ---------- resumo ---------- */

  const totalsRows = 2 + (totals.discountCents > 0 ? 1 : 0);
  const totalsHeight = 4 + 5.4 + totalsRows * 6.6 + 10;
  if (y + totalsHeight > 228) {
    newPage();
    y = 44;
  }

  const boxX = 116;
  const boxW = 80;
  let ty = y + 4;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.6);
  textColor(doc, COLORS.muted);
  doc.text("RESUMO DOS VALORES", boxX, ty);
  ty += 5.4;

  const moneyRow = (labelText: string, valueCents: number, opts: { negative?: boolean } = {}) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.6);
    textColor(doc, COLORS.inkSoft);
    doc.text(labelText, boxX, ty + 3.2);
    if (opts.negative) doc.setTextColor(179, 38, 30);
    else textColor(doc, COLORS.ink);
    doc.text(`${opts.negative ? "− " : ""}${brl(valueCents)}`, boxX + boxW, ty + 3.2, {
      align: "right",
    });
    ty += 6.6;
  };

  moneyRow("Subtotal de peças", totals.partsCents);
  moneyRow("Subtotal de serviços", totals.servicesCents);
  if (totals.discountCents > 0) {
    moneyRow("Desconto", totals.discountCents, { negative: true });
  }

  const totalH = 10;
  fill(doc, COLORS.navy);
  doc.roundedRect(boxX, ty + 0.6, boxW, totalH, 2, 2, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.4);
  textColor(doc, COLORS.white);
  doc.text("TOTAL", boxX + 5, ty + 6.8);
  doc.setFontSize(11.6);
  doc.text(brl(totals.totalCents), boxX + boxW - 5, ty + 7.2, { align: "right" });

  // prazo / validade / emissão
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.6);
  textColor(doc, COLORS.inkSoft);
  doc.text(`Prazo estimado: ${orcamento.prazoDias} ${orcamento.prazoDias === 1 ? "dia" : "dias"}`, M, y + 9);
  doc.text(
    `Validade do orçamento: ${orcamento.prazoDias} ${orcamento.prazoDias === 1 ? "dia" : "dias"} (até ${dateFmt.format(validUntil)})`,
    M,
    y + 14.6
  );
  doc.setFontSize(7.4);
  textColor(doc, COLORS.muted);
  doc.text(`Emitido em ${dateFmt.format(created)} às ${timeFmt.format(created)}`, M, y + 20.2);
  doc.text("Valores em reais (R$).", M, y + 24.4);

  /* ---------- condições ---------- */

  const conditions = [
    "Os valores marcados com * são estimativas de mercado e podem variar conforme estoque, fornecedor e região.",
    `Validade: ${orcamento.prazoDias} ${orcamento.prazoDias === 1 ? "dia" : "dias"}, até ${dateFmt.format(validUntil)}.`,
    "Pagamento e cronograma de execução a combinar com a oficina.",
    "Assinaturas registradas no ato da aprovação deste orçamento.",
  ];
  const condLines: string[] = [];
  for (const condition of conditions) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    for (const line of doc.splitTextToSize(`• ${condition}`, 164)) {
      condLines.push(line as string);
    }
  }
  const condH = 9 + condLines.length * 4.1 + 3;
  const condTop = ty + 10;
  if (condTop + condH <= 227) {
    fill(doc, [247, 250, 253]);
    doc.roundedRect(M, condTop, CW, condH, 2, 2, "F");
    fill(doc, COLORS.accent);
    doc.rect(M, condTop, 1.6, condH, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    textColor(doc, COLORS.muted);
    doc.text("CONDIÇÕES DO ORÇAMENTO", M + 6, condTop + 5.6);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.4);
    textColor(doc, COLORS.inkSoft);
    doc.text(condLines, M + 6, condTop + 10);
  }

  /* ---------- aceite e assinaturas (fixo no pé da página) ---------- */

  const acceptanceY = 233.4;

  stroke(doc, [176, 188, 204]);
  doc.setLineWidth(0.4);
  doc.roundedRect(M, acceptanceY - 3.1, 3.4, 3.4, 0.6, 0.6, "S");
  if (orcamento.acceptance) {
    doc.setLineWidth(0.55);
    doc.line(M + 0.7, acceptanceY - 1.3, M + 1.5, acceptanceY - 0.3);
    doc.line(M + 1.5, acceptanceY - 0.3, M + 2.8, acceptanceY - 2.4);
  }
  doc.setFont("helvetica", "italic");
  doc.setFontSize(7.6);
  textColor(doc, COLORS.inkSoft);
  doc.text(
    "Declaro que revisei os itens e valores estimados deste orçamento.",
    M + 5.4,
    acceptanceY
  );

  const sigTop = 243.5;
  const sigImageH = 20;
  const sigLineY = 267;
  const blocks: { x: number; w: number; label: string; image: string | null; name: string; caption: string }[] = [
    {
      x: M,
      w: 84,
      label: "ASSINATURA DO CLIENTE",
      image: orcamento.signatures.client,
      name: orcamento.client.name || "Cliente",
      caption: orcamento.client.phone ? `WhatsApp ${orcamento.client.phone}` : "",
    },
    {
      x: 116,
      w: 80,
      label: "RESPONSÁVEL · CEL-CAR",
      image: orcamento.signatures.shop,
      name: orcamento.company.name,
      caption: orcamento.company.whatsapp ? `WhatsApp ${orcamento.company.whatsapp}` : "",
    },
  ];

  for (const block of blocks) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.4);
    textColor(doc, COLORS.muted);
    doc.text(block.label, block.x, sigTop);

    if (block.image) {
      try {
        const trimmed = await trimmedSignature(block.image);
        if (trimmed) {
          const ratio = Math.min((block.w - 8) / trimmed.width, sigImageH / trimmed.height, 0.5);
          const w = trimmed.width * ratio;
          const h = trimmed.height * ratio;
          const ix = block.x + (block.w - w) / 2;
          const iy = sigLineY - 2 - h;
          doc.addImage(trimmed.src, "PNG", ix, iy, w, h);
        }
      } catch {
        /* assinatura ilegível: mantém a linha */
      }
    }

    stroke(doc, COLORS.inkSoft);
    doc.setLineWidth(0.4);
    doc.line(block.x, sigLineY, block.x + block.w, sigLineY);

    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.4);
    textColor(doc, COLORS.ink);
    doc.text(fitText(doc, block.name, block.w), block.x, sigLineY + 4.6);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    textColor(doc, COLORS.muted);
    doc.text(fitText(doc, block.caption, block.w), block.x, sigLineY + 8.4);
  }

  /* ---------- rodapé em todas as páginas ---------- */

  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p += 1) {
    doc.setPage(p);
    drawFooter(p, pages);
  }

  const blob = doc.output("blob");
  return { blob, fileName: pdfFileName(orcamento), pages };
}
