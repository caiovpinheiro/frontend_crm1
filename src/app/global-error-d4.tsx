"use client";

/**
 * Erro geral na nova interface. Fica em arquivo à parte, carregado só com a D4: o erro geral
 * troca o layout raiz e a página perde a folha de estilos, então ela vem junto daqui. Assim a
 * clássica não carrega nada a mais.
 */
import "./globals.css";

import { Geist } from "next/font/google";
import { IconAlertTriangle, IconRefresh } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4/d4-state";

/** A mesma fonte do layout raiz, que esta tela substitui. */
const geistSans = Geist({ subsets: ["latin"], display: "swap", variable: "--font-sans-next" });

export function GlobalErrorD4({ dark, stale, digest, onRetry }: { dark: boolean; stale: boolean; digest?: string; onRetry: () => void }) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${dark ? "ui-d4 dark v2-dark" : "ui-d4"}`} style={{ fontFamily: "var(--font-sans)", colorScheme: dark ? "dark" : "light" }}>
      <body>
        <main className="v2-screen d4-k1-nf">
          <title>Algo deu errado · Bwipo</title>
          <div className="d4-scard d4-k1-nf-card">
            <D4State
              kind="error"
              icon={IconAlertTriangle}
              headingLevel={1}
              title="Algo deu errado"
              text={
                <>
                  {stale ? "Uma atualização do app ficou incompleta. Recarregue para continuar." : "Ocorreu um erro inesperado. Tente recarregar a página."}
                  {digest ? <span className="d4-k1-nf-code"> Código: {digest}</span> : null}
                </>
              }
              actions={
                <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={onRetry}>
                  <IconRefresh aria-hidden />
                  <span>{stale ? "Recarregar" : "Tentar de novo"}</span>
                </button>
              }
            />
          </div>
        </main>
      </body>
    </html>
  );
}
