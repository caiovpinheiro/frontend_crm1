import * as React from "react";
import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** Salvamentos de saída ainda no ar, por agente: quem reabre o editor espera antes de ler o rascunho. */
const leaving = new Map<string, Promise<void>>();

export function waitLeaveSave(agentId: string): Promise<void> {
  return leaving.get(agentId) ?? Promise.resolve();
}

/** O que o editor sabe sobre o último salvamento. Só refs: vale também depois de a tela sair. */
export type SaveTrack = {
  /** Salvamento em andamento (nunca rejeita). */
  running: Promise<void> | null;
  /** Versão da edição que o último salvamento levou. */
  sent: number;
  /** Por que o último salvamento falhou. */
  error: unknown;
  /** A tela já saiu (só na nova interface). */
  left: boolean;
};

export const newSaveTrack = (): SaveTrack => ({ running: null, sent: 0, error: null, left: false });

type Options = {
  /** Só na nova interface. Falso = nada acontece ao sair. */
  enabled: boolean;
  agentId: string;
  agentName: string;
  dirty: boolean;
  editVersion: React.RefObject<number>;
  track: React.RefObject<SaveTrack>;
  /** O mesmo salvamento do atraso de 1,5 s. */
  save: () => Promise<void>;
  queryClient: QueryClient;
};

/**
 * Sair do editor (seta, menu, voltar do navegador ou do celular) antes do
 * salvamento automático grava o que faltava: o mesmo pedido que o atraso
 * mandaria, uma vez só. Se falhar, um aviso que não some sozinho diz o motivo.
 */
export function useSaveOnLeave(options: Options): void {
  const latest = React.useRef(options);
  React.useLayoutEffect(() => {
    latest.current = options;
  });

  React.useEffect(() => {
    latest.current.track.current.left = false;
    return () => {
      const { enabled, dirty, agentId, track } = latest.current;
      if (!enabled) return;
      track.current.left = true;
      if (!dirty && !track.current.running) return;
      const run = finish(latest.current).finally(() => {
        if (leaving.get(agentId) === run) leaving.delete(agentId);
      });
      leaving.set(agentId, run);
    };
  }, []);
}

async function finish({ agentId, agentName, editVersion, track, save, queryClient }: Options): Promise<void> {
  const detail = { queryKey: ["ai-agents-v2", agentId], exact: true };
  if (track.current.running) {
    await track.current.running;
    // O que falhou com tudo dentro não é mandado de novo; conflito com outra
    // janela também não: mandar por cima apagaria o que ela salvou.
    const { error, sent } = track.current;
    if (error && (sent === editVersion.current || (error as { code?: string }).code === "DRAFT_CONFLICT")) {
      queryClient.removeQueries(detail);
      warn(agentName, error);
      return;
    }
    if (sent === editVersion.current) {
      queryClient.removeQueries(detail);
      void queryClient.invalidateQueries({ queryKey: ["ai-agents-v2"], exact: true });
      return;
    }
  }
  // A cópia guardada é de antes da alteração: reabrir o agente busca de novo.
  queryClient.removeQueries(detail);
  try {
    await save();
  } catch (error) {
    warn(agentName, error);
  }
  void queryClient.invalidateQueries({ queryKey: ["ai-agents-v2"], exact: true });
}

function warn(agentName: string, error: unknown) {
  const conflict = (error as { code?: string } | null)?.code === "DRAFT_CONFLICT";
  const reason = conflict
    ? "O rascunho foi alterado em outra janela ou aba."
    : error instanceof Error && !(error instanceof TypeError) && error.message
      ? error.message
      : "Não foi possível falar com o servidor.";
  toast.error(`A última alteração em ${agentName || "o agente"} não foi salva`, {
    description: `${reason} Abra o agente e confira o que falta refazer.`,
    duration: Infinity,
    closeButton: true,
  });
}
