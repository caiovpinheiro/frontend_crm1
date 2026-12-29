"use client";

import { useEffect, useState } from "react";
import { getSession } from "next-auth/react";

import { isStaleChunkError, reloadOnceForStaleChunk } from "@/lib/stale-chunk-error";
import { UI_VARIANT_STORAGE_KEY } from "@/lib/ui-variant";

import type { GlobalErrorD4 } from "./global-error-d4";

/** Nova interface só com a preferência D4 salva e uma sessão ativa; sem isso, a tela de sempre. */
type D4Look = { dark: boolean; View: typeof GlobalErrorD4 } | null;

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
    // A tela D4 vem com a folha de estilos; se a sessão ou o arquivo falhar, fica a de sempre.
    getSession()
      .then(async (s) => {
        if (!s?.user) return;
        const { GlobalErrorD4: View } = await import("./global-error-d4");
        if (live) setD4({ dark, View });
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  const stale = isStaleChunkError(error);

  if (d4) {
    return <d4.View dark={d4.dark} stale={stale} digest={error.digest} onRetry={() => (stale ? window.location.reload() : reset())} />;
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
