import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ITEM_TYPE_META,
  STATUS_META,
  type QuoteRecord,
  type WorkshopSettings,
} from '../types';
import {
  addDaysBR,
  computeQuoteTotals,
  formatBRL,
  formatDateTimeBR,
} from './calc';

const DAMAGE_LABELS: Record<string, string> = {
  amassado: 'Amassado',
  risco: 'Risco',
  quebrado: 'Quebrado / Troca',
  repintura: 'Repintura',
};

const SEVERITY_LABELS: Record<string, string> = {
  leve: 'Leve',
  media: 'Média',
  grave: 'Grave',
};

const CHECKLIST_LABELS: Array<{ key: keyof QuoteRecord['checklist']; label: string }> = [
  { key: 'estepe', label: 'Estepe' },
  { key: 'macacoChaveRoda', label: 'Macaco/Chave' },
  { key: 'trianguloExtintor', label: 'Triângulo/Ext.' },
  { key: 'manualChaveReserva', label: 'Manual/Reserva' },
  { key: 'documentos', label: 'CRLV/Docs' },
  { key: 'somMultimidia', label: 'Multimídia' },
  { key: 'tapetes', label: 'Tapetes' },
  { key: 'pertencesRetirados', label: 'Sem pertences' },
];

export function generateQuotePDF(quote: QuoteRecord, settings: WorkshopSettings): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const totals = computeQuoteTotals(quote, settings.descontoPixPercent);

  const primary = [15, 23, 42] as [number, number, number]; // slate-900
  const accent = [200, 30, 30] as [number, number, number]; // automotive crimson
  const muted = [100, 116, 139] as [number, number, number]; // slate-500
  const lightBg = [248, 250, 252] as [number, number, number]; // slate-50
  const border = [226, 232, 240] as [number, number, number]; // slate-200

  // Top accent bar
  doc.setFillColor(...accent);
  doc.rect(0, 0, pageWidth, 3.2, 'F');

  // Header block
  let y = 12;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(...primary);
  doc.text(settings.nome, margin, y + 4);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...muted);
  const companyLines = [
    `${settings.razaoSocial} · CNPJ: ${settings.cnpj}`,
    `${settings.endereco} · Tel/WhatsApp: ${settings.telefone}`,
    `${settings.email}${settings.instagram ? ` · ${settings.instagram}` : ''}`,
  ];
  companyLines.forEach((line, i) => {
    doc.text(line, margin, y + 9.5 + i * 4);
  });

  // Right quote meta box
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...border);
  doc.roundedRect(pageWidth - margin - 54, y - 1, 54, 22, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...accent);
  doc.text('ORÇAMENTO', pageWidth - margin - 50, y + 4);

  doc.setFontSize(12);
  doc.setTextColor(...primary);
  doc.text(quote.numero, pageWidth - margin - 50, y + 9.8);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.8);
  doc.setTextColor(...muted);
  doc.text(`Emissão: ${formatDateTimeBR(quote.updatedAt)}`, pageWidth - margin - 50, y + 14.5);
  doc.text(
    `Validade: ${addDaysBR(quote.updatedAt, quote.validadeDias)} (${quote.validadeDias}d)`,
    pageWidth - margin - 50,
    y + 18.5
  );

  y += 27;
  doc.setDrawColor(...border);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5;

  // Client & Vehicle side-by-side
  const halfWidth = (contentWidth - 6) / 2;

  doc.setFillColor(...lightBg);
  doc.setDrawColor(...border);
  doc.roundedRect(margin, y, halfWidth, 27, 1.5, 1.5, 'FD');
  doc.roundedRect(margin + halfWidth + 6, y, halfWidth, 27, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...accent);
  doc.text('CLIENTE', margin + 3.5, y + 5.2);
  doc.text('VEÍCULO', margin + halfWidth + 9.5, y + 5.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...primary);
  const clientLines = [
    quote.cliente.nome || 'Não informado',
    `Tel: ${quote.cliente.telefone || '—'} · CPF/CNPJ: ${quote.cliente.documento || '—'}`,
    `E-mail: ${quote.cliente.email || '—'}`,
    `End.: ${quote.cliente.endereco || '—'}`,
  ];
  clientLines.forEach((line, idx) => {
    doc.text(doc.splitTextToSize(line, halfWidth - 7)[0] || '', margin + 3.5, y + 10.5 + idx * 4.5);
  });

  const veicTitle =
    [quote.veiculo.marca, quote.veiculo.modelo, quote.veiculo.ano].filter(Boolean).join(' ') ||
    'Não informado';
  const vehicleLines = [
    `${veicTitle} · Placa: ${(quote.veiculo.placa || '—').toUpperCase()}`,
    `Cor: ${quote.veiculo.cor || '—'}${quote.veiculo.codigoTinta ? ` (Cód: ${quote.veiculo.codigoTinta})` : ''} · KM: ${quote.veiculo.km || '—'}`,
    `Chassi: ${quote.veiculo.chassi || '—'}`,
    quote.tipoAtendimento === 'seguradora'
      ? `Seguradora: ${quote.veiculo.seguradora || '—'} · Sinistro: ${quote.veiculo.sinistro || '—'}`
      : `Atendimento: Particular · Status: ${STATUS_META[quote.status].label}`,
  ];
  vehicleLines.forEach((line, idx) => {
    doc.text(
      doc.splitTextToSize(line, halfWidth - 7)[0] || '',
      margin + halfWidth + 9.5,
      y + 10.5 + idx * 4.5
    );
  });

  y += 33;

  // Items table
  const tableRows = quote.itens.map((item, idx) => {
    const sub = (Number(item.quantidade) || 0) * (Number(item.valorUnitario) || 0);
    return [
      String(idx + 1).padStart(2, '0'),
      ITEM_TYPE_META[item.tipo].short,
      item.descricao + (item.observacao ? `\n${item.observacao}` : ''),
      String(item.quantidade),
      formatBRL(item.valorUnitario),
      formatBRL(sub),
    ];
  });

  autoTable(doc, {
    startY: y,
    head: [['#', 'Tipo', 'Descrição do item / serviço', 'Qtd', 'Unitário', 'Subtotal']],
    body:
      tableRows.length > 0
        ? tableRows
        : [['—', '—', 'Nenhum item lançado neste orçamento.', '0', formatBRL(0), formatBRL(0)]],
    margin: { left: margin, right: margin },
    theme: 'grid',
    headStyles: {
      fillColor: primary,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.2,
      cellPadding: 2.8,
    },
    bodyStyles: {
      fontSize: 8.3,
      textColor: primary,
      cellPadding: 2.6,
      lineColor: border,
      lineWidth: 0.2,
    },
    alternateRowStyles: {
      fillColor: [250, 251, 252],
    },
    columnStyles: {
      0: { cellWidth: 10, halign: 'center' },
      1: { cellWidth: 23 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 12, halign: 'center' },
      4: { cellWidth: 26, halign: 'right' },
      5: { cellWidth: 27, halign: 'right', fontStyle: 'bold' },
    },
  });

  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y + 20) + 6;

  // Ensure space for summary + checklist + damages
  if (y > pageHeight - 95) {
    doc.addPage();
    y = 16;
  }

  // Left: Damages + Checklist | Right: Financial Summary
  const summaryWidth = 72;
  const leftColWidth = contentWidth - summaryWidth - 6;

  // Left column: Damage map summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...accent);
  doc.text('VISTORIA / AVARIAS MAPEADAS', margin, y + 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...primary);
  let leftY = y + 7.5;
  if (quote.avarias.length === 0) {
    doc.setTextColor(...muted);
    doc.text('Nenhuma avaria marcada no mapa visual.', margin, leftY);
    leftY += 5;
  } else {
    const damageText = quote.avarias
      .map(
        (a) =>
          `• ${a.panelLabel}: ${DAMAGE_LABELS[a.kind] || a.kind} (${SEVERITY_LABELS[a.severity] || a.severity})`
      )
      .join('   ');
    const wrapped = doc.splitTextToSize(damageText, leftColWidth);
    wrapped.slice(0, 5).forEach((line: string) => {
      doc.text(line, margin, leftY);
      leftY += 3.8;
    });
  }

  leftY += 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...accent);
  doc.text('CHECKLIST DE ENTRADA', margin, leftY);
  leftY += 4.2;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(...primary);
  const checkStr =
    CHECKLIST_LABELS.map((c) => `${quote.checklist[c.key] ? '[x]' : '[ ]'} ${c.label}`).join('  ') +
    `   ·  Combustível: ${quote.checklist.combustivel}`;
  const wrappedCheck = doc.splitTextToSize(checkStr, leftColWidth);
  wrappedCheck.forEach((line: string) => {
    doc.text(line, margin, leftY);
    leftY += 3.6;
  });

  // Right column: Summary Box
  const sumX = margin + leftColWidth + 6;
  doc.setFillColor(...lightBg);
  doc.setDrawColor(...border);
  const showPixRow =
    quote.tipoAtendimento !== 'seguradora' &&
    settings.mostrarCondicoesPagamento &&
    settings.descontoPixPercent > 0;
  const boxHeight =
    quote.tipoAtendimento === 'seguradora' ? 40 : showPixRow ? 35 : 29;
  doc.roundedRect(sumX, y, summaryWidth, boxHeight, 1.5, 1.5, 'FD');

  let sy = y + 6;
  const drawSumRow = (label: string, value: string, bold = false, color = primary) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 10 : 8.4);
    doc.setTextColor(...color);
    doc.text(label, sumX + 3.5, sy);
    doc.text(value, sumX + summaryWidth - 3.5, sy, { align: 'right' });
    sy += bold ? 6.2 : 4.9;
  };

  drawSumRow('Subtotal de peças', formatBRL(totals.subtotalPecas), false, muted);
  drawSumRow('Subtotal de serviços', formatBRL(totals.subtotalServicos), false, muted);
  if (totals.descontoReais > 0) {
    drawSumRow('Desconto', `-${formatBRL(totals.descontoReais)}`, false, accent);
  }
  doc.setDrawColor(...border);
  doc.line(sumX + 3.5, sy - 2, sumX + summaryWidth - 3.5, sy - 2);
  sy += 2;
  drawSumRow('TOTAL GERAL', formatBRL(totals.totalFinal), true, primary);

  if (quote.tipoAtendimento === 'seguradora') {
    drawSumRow('Franquia (cliente)', formatBRL(totals.valorClientePaga), false, accent);
    drawSumRow('Cobertura seguradora', formatBRL(totals.valorCoberturaSeguradora), false, muted);
  } else if (showPixRow) {
    drawSumRow(
      `PIX à vista (-${settings.descontoPixPercent}%)`,
      formatBRL(totals.valorPixComDesconto),
      false,
      [22, 101, 52]
    );
  }

  y = Math.max(leftY + 4, y + boxHeight + 5);

  // Payment / Prazo / Conditions / Warranty
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(...primary);
  const paymentMetaParts = [`Prazo estimado: ${quote.prazoDias} dias úteis`];
  if (settings.mostrarCondicoesPagamento) {
    paymentMetaParts.push(
      `Forma de pagamento: ${quote.formaPagamento.toUpperCase()}${quote.formaPagamento === 'cartao' && quote.parcelas > 1 ? ` (${quote.parcelas}x de ${formatBRL(totals.totalFinal / quote.parcelas)})` : ''}`
    );
    if (settings.chavePix) {
      paymentMetaParts.push(`Chave PIX: ${settings.chavePix}`);
    }
  }
  doc.text(paymentMetaParts.join('   ·   '), margin, y);
  y += 5.5;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...muted);
  doc.text('CONDIÇÕES E GARANTIA', margin, y);
  y += 4;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.6);
  doc.setTextColor(71, 85, 105);
  const termsText = [quote.observacoes, quote.garantia, quote.checklist.observacoesEntrada]
    .filter(Boolean)
    .join('\n');
  const wrappedTerms = doc.splitTextToSize(termsText, contentWidth);
  wrappedTerms.slice(0, 7).forEach((line: string) => {
    doc.text(line, margin, y);
    y += 3.5;
  });

  // Signatures block near bottom
  const sigTop = Math.max(y + 8, pageHeight - 48);
  const sigWidth = (contentWidth - 16) / 2;

  const drawSignature = (title: string, name: string, dataUrl: string, x: number) => {
    doc.setDrawColor(...border);
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(x, sigTop, sigWidth, 22, 1, 1, 'FD');

    if (dataUrl && dataUrl.startsWith('data:image/')) {
      try {
        doc.addImage(dataUrl, 'PNG', x + 4, sigTop + 2, sigWidth - 8, 18, undefined, 'FAST');
      } catch {
        // ignore invalid image
      }
    }

    doc.setDrawColor(...primary);
    doc.line(x + 2, sigTop + 25, x + sigWidth - 2, sigTop + 25);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...primary);
    doc.text(name || '—', x + sigWidth / 2, sigTop + 29, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(title, x + sigWidth / 2, sigTop + 32.5, { align: 'center' });
  };

  drawSignature(
    'Assinatura do Cliente / Autorização',
    quote.cliente.nome || 'Cliente',
    quote.assinaturaCliente,
    margin
  );
  drawSignature(
    `Responsável — ${settings.nome}`,
    quote.responsavel || settings.responsavelPadrao,
    quote.assinaturaResponsavel,
    margin + sigWidth + 16
  );

  // Page numbers & footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...muted);
    doc.text(
      `${settings.nome} · Orçamento ${quote.numero} · Emitido em ${formatDateTimeBR(new Date().toISOString())}`,
      margin,
      pageHeight - 6
    );
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - margin, pageHeight - 6, {
      align: 'right',
    });
  }

  const safePlaca = (quote.veiculo.placa || 'orcamento').replace(/[^a-zA-Z0-9-]/g, '');
  doc.save(`CelCar-${quote.numero}-${safePlaca}.pdf`);
}
