import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Cel-Car Funilaria & Pintura · Orçamentos",
  description:
    "Orçamento rápido de funilaria, pintura e peças: assinatura na tela, PDF em A4 e envio pelo WhatsApp.",
  applicationName: "Cel-Car Orçamentos",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
