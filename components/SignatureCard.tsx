"use client";

import { useOrcamento } from "@/lib/orcamento-store";
import { SignaturePad } from "./SignaturePad";

export function SignatureCard() {
  const { orcamento, setAcceptance, setSignature } = useOrcamento();

  return (
    <section className="card flex h-full flex-col">
      <div className="card-head">
        <div className="step">4</div>
        <div className="min-w-0">
          <h2 className="card-title">Assinatura e aceite</h2>
          <p className="card-sub">Cliente e responsável da oficina assinam na tela.</p>
        </div>
      </div>

      <div className="grid gap-4 p-4 md:grid-cols-2">
        <SignaturePad
          label="Assinatura do cliente"
          value={orcamento.signatures.client}
          onChange={(data) => setSignature("client", data)}
          hint="Peça para o cliente assinar com o dedo ou a caneta."
        />
        <SignaturePad
          label="Responsável da oficina"
          value={orcamento.signatures.shop}
          onChange={(data) => setSignature("shop", data)}
          hint="Assinatura de quem está emitindo o orçamento."
        />
      </div>

      <label className="flex cursor-pointer items-start gap-3 border-t border-line px-4 py-3.5">
        <input
          type="checkbox"
          className="mt-0.5 h-5 w-5 flex-none cursor-pointer"
          style={{ accentColor: "#ee6a1f" }}
          checked={orcamento.acceptance}
          onChange={(event) => setAcceptance(event.target.checked)}
        />
        <span className="text-[13px] leading-snug text-ink-soft">
          Declaro que revisei os itens e valores estimados deste orçamento.
        </span>
      </label>
    </section>
  );
}
