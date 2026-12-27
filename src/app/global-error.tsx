"use client";

import { useEffect, useState } from "react";
import { getSession } from "next-auth/react";
import { IconAlertTriangle, IconRefresh } from "@tabler/icons-react";

import { isStaleChunkError, reloadOnceForStaleChunk } from "@/lib/stale-chunk-error";
import { UI_VARIANT_STORAGE_KEY } from "@/lib/ui-variant";

/** Nova interface só com a preferência D4 salva e uma sessão ativa; sem isso, a tela de sempre. */
type D4Look = { dark: boolean } | null;

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    reloadOnceForStaleChunk(error);
  }, [error]);

  // Esta tela troca o layout raiz (sem o script de tema nem a sessão do app): lê a preferência
  // e pergunta a sessão aqui. A troca só acontece quando a resposta chega.
  const [d4, setD4] = useState<D4Look>(null);
  useEffect(() => {
    let live = true;
    try {
      if (localStorage.getItem(UI_VARIANT_STORAGE_KEY) !== "d4") return;
    } catch {
      return;
    }
    const dark = (() => {
      try {
        const t = localStorage.getItem("crm-v2-theme");
        return t === "dark" || (t !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
      } catch {
        return false;
      }
    })();
    getSession()
      .then((s) => {
        if (live && s?.user) setD4({ dark });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const stale = isStaleChunkError(error);

  if (d4) {
    return (
      <html lang="pt-BR" className={d4.dark ? "ui-d4 dark v2-dark" : "ui-d4"}>
        <body>
          <main className="v2-screen d4-k1-nf">
            <div className="d4-scard d4-k1-nf-card">
              {/* Mesma marcação da peça D4State, com tamanho fixo nos ícones: esta tela pode abrir sem a folha de estilos. */}
              <div className="d4-state" data-d4-kind="error" role="alert">
                <div className="d4-state-icon" aria-hidden>
                  <IconAlertTriangle size={28} />
                </div>
                <h2 className="d4-state-title">Algo deu errado</h2>
                <p className="d4-state-text">
                  {stale ? "Uma atualização do app ficou incompleta. Recarregue para continuar." : "Ocorreu um erro inesperado. Tente recarregar a página."}
                  {error.digest ? <span className="d4-k1-nf-code"> Código: {error.digest}</span> : null}
                </p>
                <div className="d4-state-actions">
                  <button type="button" className="d4-btn" data-d4-cta onClick={() => (stale ? window.location.reload() : reset())}>
                    <IconRefresh size={18} aria-hidden />
                    <span>{stale ? "Recarregar" : "Tentar de novo"}</span>
                  </button>
                </div>
              </div>
            </div>
          </main>
        </body>
      </html>
    );
  }

  return (
    <html lang="pt-BR">
      <body className="flex min-h-dvh items-center justify-center bg-[var(--color-bg-subtle)] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[var(--color-danger)]/30 bg-white p-8 text-center shadow-lg">
          <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-full bg-[var(--color-danger-subtle)]">
            <svg className="size-7 text-[var(--color-danger-text)]" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
            </svg>
          </div>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">Algo deu errado</h2>
          <p className="mt-2 text-sm text-[var(--text-muted)]">
            {stale
              ? "Uma atualização do app ficou incompleta. Recarregue para continuar."
              : "Ocorreu um erro inesperado. Tente recarregar a página."}
          </p>
          {error.digest && (
            <p className="mt-2 font-mono text-xs text-[var(--color-ink-muted)]">
              Código: {error.digest}
            </p>
          )}
          <button
            type="button"
            onClick={() => (stale ? window.location.reload() : reset())}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[var(--glass-bg-modal)] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[var(--glass-bg-base)]"
          >
            {stale ? "Recarregar" : "Tentar novamente"}
          </button>
        </div>
      </body>
    </html>
  );
}
