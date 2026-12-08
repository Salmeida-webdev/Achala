import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AchaLá — Encontre seu próximo momento",
  description:
    "Experiências e espaços especiais com disponibilidade transparente e reserva simples.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

// The request-scoped CSP nonce is applied by proxy.ts during server rendering.
export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">{children}</body>
    </html>
  );
}
