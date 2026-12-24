"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Info } from "lucide-react";
import { Header } from "@/components/Header";
import { ClientSection } from "@/components/ClientSection";
import { ItemsSection } from "@/components/ItemsSection";
import { SummaryCard } from "@/components/SummaryCard";
import { SignatureCard } from "@/components/SignatureCard";
import { ActionBar } from "@/components/ActionBar";
import { SettingsModal } from "@/components/SettingsModal";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { ConfirmModal, type ConfirmState } from "@/components/ConfirmModal";
import { OrcamentoProvider, useOrcamento } from "@/lib/orcamento-store";
import { buildOrcamentoPdf } from "@/lib/pdf";
import { downloadBlob } from "@/lib/download";
import { saveToHistory } from "@/lib/history";
import { buildMessage, waLink } from "@/lib/whatsapp";
import { validateOrcamento } from "@/lib/validate";
import type { Orcamento } from "@/lib/types";

export default function Page() {
  return (
    <OrcamentoProvider>
      <App />
    </OrcamentoProvider>
  );
}

function App() {
  const { ready, orcamento, newOrcamento, loadOrcamento } = useOrcamento();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  const notify = (message: string) => setToast({ id: Date.now(), message });

  async function producePdf() {
    setBusy(true);
    try {
      const pdf = await buildOrcamentoPdf(orcamento);
      downloadBlob(pdf.blob, pdf.fileName);
      notify(
        `PDF gerado — ${pdf.pages} ${pdf.pages === 1 ? "página" : "páginas"} — salvo no histórico.`
      );
      await saveToHistory(orcamento);
    } catch {
      notify("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  function handleGenerate() {
    const validation = validateOrcamento(orcamento, "pdf");
    if (validation.errors.length) {
      setConfirm({
        tone: "error",
        title: "Confira antes de gerar o PDF",
        items: validation.errors,
        confirmLabel: "Entendi",
        cancelLabel: "Fechar",
        onConfirm: () => setConfirm(null),
      });
      return;
    }
    if (validation.warnings.length) {
      setConfirm({
        tone: "warn",
        title: "Gerar o PDF assim mesmo?",
        description: "O PDF sai com o que já está preenchido. Você pode ajustar depois.",
        items: validation.warnings,
        confirmLabel: "Gerar mesmo assim",
        onConfirm: () => {
          setConfirm(null);
          void producePdf();
        },
      });
      return;
    }
    void producePdf();
  }

  async function handlePrint() {
    const validation = validateOrcamento(orcamento, "whatsapp");
    if (validation.errors.length) {
      setConfirm({
        tone: "error",
        title: "Confira antes de imprimir",
        items: validation.errors,
        confirmLabel: "Entendi",
        cancelLabel: "Fechar",
        onConfirm: () => setConfirm(null),
      });
      return;
    }

    // abre a aba vazia ainda dentro do clique (evita bloqueador de pop-up)
    const popup = window.open("", "_blank");
    setBusy(true);
    try {
      const pdf = await buildOrcamentoPdf(orcamento);
      const url = URL.createObjectURL(pdf.blob);
      if (popup) {
        popup.location.href = url;
      } else {
        downloadBlob(pdf.blob, pdf.fileName);
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      popup?.close();
      notify("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  function handleWhatsApp(phone: string) {
    const validation = validateOrcamento(orcamento, "whatsapp");
    if (validation.errors.length) {
      setConfirm({
        tone: "error",
        title: "Confira antes de enviar",
        items: validation.errors,
        confirmLabel: "Entendi",
        cancelLabel: "Fechar",
        onConfirm: () => setConfirm(null),
      });
      return;
    }
    // abre o WhatsApp no mesmo gesto do clique, depois salva no histórico
    window.open(waLink(phone, buildMessage(orcamento)), "_blank", "noopener");
    void saveToHistory(orcamento);
    notify("Mensagem pronta no WhatsApp. Anexe o PDF na conversa.");
  }

  function handleNew() {
    setConfirm({
      tone: "warn",
      title: "Começar um novo orçamento?",
      description:
        "O preenchimento atual é apagado. Orçamentos já gerados continuam no histórico.",
      confirmLabel: "Novo orçamento",
      onConfirm: () => {
        newOrcamento();
        setConfirm(null);
        notify("Novo orçamento iniciado.");
      },
    });
  }

  function handleLoad(incoming: Orcamento) {
    setConfirm({
      tone: "warn",
      title: "Abrir este orçamento?",
      description: `O preenchimento atual será substituído pelo orçamento ${incoming.numero}.`,
      confirmLabel: "Abrir orçamento",
      onConfirm: () => {
        loadOrcamento(incoming);
        setHistoryOpen(false);
        setConfirm(null);
        notify(`Orçamento ${incoming.numero} carregado.`);
      },
    });
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <Header
        onNew={handleNew}
        onHistory={() => setHistoryOpen(true)}
        onSettings={() => setSettingsOpen(true)}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-4 pb-6 pt-4 sm:px-6">
        <p className="flex items-center gap-1.5 px-1 text-[12.5px] text-muted">
          <Info size={14} className="flex-none" />
          Preencha, assine e gere o PDF. O rascunho fica salvo neste aparelho.
        </p>

        {!ready ? <LoadingSkeleton /> : (
          <>
            <ClientSection />
            <ItemsSection />
            <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <SummaryCard />
              <SignatureCard />
            </div>
          </>
        )}
      </main>

      {ready ? (
        <ActionBar busy={busy} onGenerate={handleGenerate} onPrint={handlePrint} onWhatsApp={handleWhatsApp} />
      ) : null}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
      <HistoryDrawer open={historyOpen} onClose={() => setHistoryOpen(false)} onLoad={handleLoad} />
      <ConfirmModal state={confirm} onClose={() => setConfirm(null)} />

      {toast ? (
        <div className="toast" role="status">
          <CheckCircle2 size={16} />
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando orçamento">
      <div className="card h-44 animate-pulse bg-[#eef3f9]" />
      <div className="card h-64 animate-pulse bg-[#eef3f9]" />
      <div className="grid gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="card h-72 animate-pulse bg-[#eef3f9]" />
        <div className="card h-72 animate-pulse bg-[#eef3f9]" />
      </div>
    </div>
  );
}
