import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const fontePrincipal = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-pedepeca",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090d12",
};

export const metadata: Metadata = {
  title: "PedePeça — Central de Autopeças e CDVs via WhatsApp",
  description:
    "Cote peças novas e usadas de desmanches credenciados (CDVs) em Criciúma (SC), São Leopoldo (RS) e Novo Hamburgo (RS) em uma única mensagem no WhatsApp. 100% gratuito para oficinas.",
};

export default function LayoutRaiz({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={fontePrincipal.variable}>
      <body className="min-h-dvh bg-[#090d12] font-[family-name:var(--font-pedepeca)] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-100">
        {children}
      </body>
    </html>
  );
}
