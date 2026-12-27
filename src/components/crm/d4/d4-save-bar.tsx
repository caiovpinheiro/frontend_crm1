"use client";

import { IconAlertCircle, IconLoader2 } from "@tabler/icons-react";

/**
 * Barra "Alterações não salvas" (protótipo `.bulkbar .b-savebar`), flutuando no
 * pé da tela, com o espaço embaixo para rolar até o último item. Coloque no fim
 * do conteúdo da página e monte só enquanto houver o que salvar. A falha ao
 * salvar entra no lugar do texto, sem cobrir os botões.
 */
export function D4SaveBar({
  saving,
  error,
  onSave,
  onDiscard,
}: {
  saving: boolean;
  /** Mensagem da última tentativa que falhou. */
  error?: string | null;
  onSave: () => void;
  onDiscard: () => void;
}) {
  return (
    <>
      <div
        className="d4-selbar d4-savebar"
        data-placement="fixed"
        data-d4-error={error ? true : undefined}
        role="region"
        aria-label="Alterações não salvas"
      >
        <IconAlertCircle aria-hidden className="d4-savebar-ic" />
        <span className="d4-savebar-t" role={error ? "alert" : undefined}>
          {error || "Alterações não salvas"}
        </span>
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onDiscard} disabled={saving}>
          Descartar
        </button>
        <button type="button" className="d4-btn d4-btn-primary" onClick={onSave} disabled={saving}>
          {saving ? <IconLoader2 aria-hidden className="animate-spin" /> : null}
          {saving ? "Salvando…" : "Salvar"}
        </button>
      </div>
      <div className="d4-selbar-gap" aria-hidden />
    </>
  );
}
