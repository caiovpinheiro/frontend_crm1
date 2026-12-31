"use client";

import { IconAlertCircle, IconLoader2 } from "@tabler/icons-react";

import { toastClearanceRef } from "@/components/crm/d4/d4-toast-clearance";

/**
 * Barra "Alterações não salvas" (protótipo `.bulkbar .b-savebar`), flutuando no
 * pé da tela, com o espaço embaixo para rolar até o último item. Coloque no fim
 * do conteúdo da página e monte só enquanto houver o que salvar. A falha ao
 * salvar entra no lugar do texto, sem cobrir os botões. `blockedReason` desliga
 * só o Salvar e diz por quê na dica do botão; Descartar continua valendo.
 */
export function D4SaveBar({
  saving,
  busy = false,
  error,
  blockedReason,
  reserveSpace = true,
  onSave,
  onDiscard,
}: {
  saving: boolean;
  /** Outra ação da tela em andamento (ex.: publicar): desliga os dois botões sem dizer "Salvando…". */
  busy?: boolean;
  /** Mensagem da última tentativa que falhou. */
  error?: string | null;
  /** Por que ainda não dá para salvar (ex.: "Dê um nome a todas as etapas antes de salvar"). */
  blockedReason?: string;
  /** `false` quando a página já põe o espaço de rolagem no fim do próprio conteúdo. */
  reserveSpace?: boolean;
  onSave: () => void;
  onDiscard: () => void;
}) {
  return (
    <>
      <div
        ref={toastClearanceRef}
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
        <button type="button" className="d4-btn" data-variant="ghost" onClick={onDiscard} disabled={saving || busy}>
          Descartar
        </button>
        <button type="button" className="d4-btn d4-btn-primary" onClick={onSave} disabled={saving || busy || Boolean(blockedReason)} title={blockedReason}>
          {saving ? <IconLoader2 aria-hidden className="animate-spin" /> : null}
          {saving ? "Salvando…" : "Salvar"}
        </button>
      </div>
      {reserveSpace ? <div className="d4-selbar-gap" aria-hidden /> : null}
    </>
  );
}
