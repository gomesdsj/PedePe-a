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
  themeColor: "#0f294a",
};

export const metadata: Metadata = {
  title: "PedePeça — Central de Autopeças e CDVs via WhatsApp",
  description:
    "Cote peças novas e usadas de desmanches credenciados (CDVs) em Criciúma (SC), São Leopoldo (RS) e Novo Hamburgo (RS) em uma única mensagem no WhatsApp. 100% gratuito para oficinas.",
};

const SCRIPT_INICIALIZAR_TEMA = `
(function() {
  try {
    var tema = localStorage.getItem('pedepeca_tema');
    if (tema === 'escuro') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function LayoutRaiz({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      className={fontePrincipal.variable}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{ __html: SCRIPT_INICIALIZAR_TEMA }}
        />
      </head>
      <body className="min-h-dvh bg-[#f3f5f8] font-[family-name:var(--font-pedepeca)] text-slate-900 antialiased transition-colors duration-150 selection:bg-orange-500/20 selection:text-orange-950 dark:bg-[#0b1626] dark:text-slate-100 dark:selection:bg-orange-500/30 dark:selection:text-orange-100">
        {children}
      </body>
    </html>
  );
}
