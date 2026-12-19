"use client";

/**
 * "Simular próximo lead": mostra quem receberia agora com as regras e a
 * equipe de hoje. A API simula sem escolher departamento, perfil ou dono do
 * contato (o protótipo tem esses campos; ficam de fora até o backend aceitar)
 * e não grava nada. O motivo mostrado é o que a API devolve.
 */
import { useEffect, useRef } from "react";
import { IconAlertTriangle, IconCircleCheck, IconPlayerPlay, IconRefresh } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Avatar, D4Badge } from "@/components/crm/d4";
import { ButtonGlass } from "@/components/crm/button-glass";
import { FormDialog, FormDialogIcon, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { useSimulateDistribution } from "@/features/distribution/hooks";
import {
  BLOCK_REASON_LABELS,
  type DistributionReason,
  type DistributionResult,
} from "@/features/distribution/types";

/** Texto do motivo devolvido pela API (em vez de "módulo não habilitado" para tudo). */
export function simulationReasonText(reason: DistributionReason): string {
  switch (reason) {
    case "ASSIGNED":
      return "A conversa iria para esta pessoa.";
    case "NO_ELIGIBLE_RESPONSIBLE":
      return "Ninguém está elegível agora.";
    case "NO_ELIGIBLE_PARTICIPANT":
      return "Ninguém do rodízio por leads está disponível agora.";
    case "DISTRIBUTION_DISABLED":
      return "A distribuição está desligada.";
    case "SMART_DISTRIBUTION_NOT_ENABLED":
      return "O módulo de Distribuição não está habilitado.";
    case "NO_DEPARTMENT":
      return "A conversa não tem departamento.";
    case "RETIRED_WHATSAPP_CHANNEL":
      return "O canal de WhatsApp desta conversa foi desativado.";
    case "QUEUED":
      return "A conversa ficaria na fila de espera.";
    default:
      return "Não foi possível escolher alguém.";
  }
}

function Body({ result }: { result: DistributionResult }) {
  const ok = result.success;
  return (
    <div className="d4-dist-sim" aria-live="polite">
      {ok ? (
        <div className="d4-dist-sim-res">
          <D4Avatar name={result.selectedUserName ?? "?"} size="lg" srLabel={false} />
          <div>
            <p className="d4-meta">Iria para</p>
            <p className="d4-dist-sim-n">{result.selectedUserName ?? "um responsável"}</p>
            <p className="d4-meta">{simulationReasonText(result.reason)}</p>
          </div>
        </div>
      ) : (
        <section className="d4-callout" data-d4-tone="warning">
          <IconAlertTriangle aria-hidden />
          <div>
            <p className="d4-callout-title">Ninguém receberia agora</p>
            <p className="d4-callout-text">{simulationReasonText(result.reason)}</p>
          </div>
        </section>
      )}
      {result.evaluated.length > 0 ? (
        <>
          <h3 className="d4-dist-sim-h">Quem foi avaliado</h3>
          <ol className="d4-dist-sim-list">
            {result.evaluated.map((e) => (
              <li key={e.userId}>
                <span className="d4-dist-sim-who">
                  {e.userId === result.selectedUserId ? <IconCircleCheck aria-hidden /> : null}
                  {e.name ?? "Sem nome"}
                </span>
                {e.eligible ? (
                  <D4Badge tone="success">Elegível · fila {e.queueCount}</D4Badge>
                ) : (
                  <D4Badge tone="warning">{e.blockedReasons.map((b) => BLOCK_REASON_LABELS[b]).join(" · ") || "Indisponível"}</D4Badge>
                )}
              </li>
            ))}
          </ol>
          <p className="d4-meta">A simulação não atribui nem registra nada.</p>
        </>
      ) : null}
    </div>
  );
}

export function SimulateDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const sim = useSimulateDistribution();
  const run = sim.mutate;
  const ran = useRef(false);

  // Roda uma vez ao abrir; "Simular de novo" repete.
  useEffect(() => {
    if (!open) {
      ran.current = false;
      return;
    }
    if (ran.current) return;
    ran.current = true;
    run(undefined, { onError: (e) => toast.error(e.message || "Erro ao simular distribuição.") });
  }, [open, run]);

  // O diálogo sai do DOM ao fechar (não há `close()` nativo para devolver o foco): volta para quem o abriu.
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    return () => {
      requestAnimationFrame(() => {
        if (opener?.isConnected) opener.focus({ preventScroll: true });
      });
    };
  }, [open]);

  // O `<dialog>` abre um quadro depois: leva o foco para dentro assim que ele abrir, para o Esc já valer.
  useEffect(() => {
    if (!open) return;
    let frames = 0;
    let raf = 0;
    const focusInside = () => {
      const panel = document.querySelector<HTMLElement>("dialog[open] .d4-dist-dlg");
      if (panel) {
        if (!panel.contains(document.activeElement)) panel.querySelector<HTMLElement>("button:not([disabled])")?.focus({ preventScroll: true });
        return;
      }
      if (++frames < 20) raf = requestAnimationFrame(focusInside);
    };
    raf = requestAnimationFrame(focusInside);
    return () => cancelAnimationFrame(raf);
  }, [open]);

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Simular próximo lead"
      description="Veja quem receberia com as regras e a equipe de agora. Nada muda."
      icon={
        <FormDialogIcon>
          <IconPlayerPlay size={20} />
        </FormDialogIcon>
      }
      size="md"
      className="d4-dist-dlg"
      footer={
        <>
          <ButtonGlass
            type="button"
            variant="glass"
            className={formDialogCancelClass}
            disabled={sim.isPending}
            onClick={() =>
              run(undefined, { onError: (e) => toast.error(e.message || "Erro ao simular distribuição.") })
            }
          >
            <IconRefresh size={16} aria-hidden /> Simular de novo
          </ButtonGlass>
          <ButtonGlass type="button" variant="primary" className={formDialogPrimaryClass} onClick={() => onOpenChange(false)}>
            Fechar
          </ButtonGlass>
        </>
      }
    >
      {sim.isPending && !sim.data ? (
        <p className="d4-meta" role="status">
          Simulando…
        </p>
      ) : sim.data ? (
        <Body result={sim.data} />
      ) : sim.error ? (
        <p className="d4-callout-text" role="alert">
          {sim.error.message || "Erro ao simular distribuição."}
        </p>
      ) : null}
    </FormDialog>
  );
}
