"use client";

import { useEffect, useState } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { useConfirm } from "@/components/ui/confirm-dialog";
import {
  cancelBulkOperation,
  isBulkOperationFinished,
  useBulkOperation,
  type BulkOperationStatusResponse,
} from "@/hooks/use-bulk-operation";

import { refreshInboxLists } from "../hooks/inbox-list-refresh";

export type InboxBulkKind = "resolve" | "assign" | "unassign";

type BulkOperationToastParams = {
  operationId: string;
  kind: InboxBulkKind;
  total: number;
  /** Conversas que ficaram de fora por exigirem tabulação (só `resolve`). */
  skipped?: number;
};

const COPY: Record<
  InboxBulkKind,
  {
    running: string;
    done: [singular: string, plural: string];
    failed: string;
    cancelTitle: string;
    cancelDescription: string;
    cancelled: string;
  }
> = {
  resolve: {
    running: "Encerrando",
    done: ["encerrada", "encerradas"],
    failed: "Falha ao encerrar as conversas em massa.",
    cancelTitle: "Cancelar o encerramento?",
    cancelDescription:
      "As conversas já encerradas continuam encerradas, e não dá para reabri-las em massa. O bloco em andamento ainda termina.",
    cancelled: "Encerramento cancelado",
  },
  assign: {
    running: "Reatribuindo",
    done: ["reatribuída", "reatribuídas"],
    failed: "Falha ao reatribuir as conversas em massa.",
    cancelTitle: "Cancelar a reatribuição?",
    cancelDescription:
      "As conversas já reatribuídas continuam com o novo responsável. O bloco em andamento ainda termina.",
    cancelled: "Reatribuição cancelada",
  },
  unassign: {
    running: "Removendo responsável de",
    done: ["sem responsável", "sem responsável"],
    failed: "Falha ao remover o responsável das conversas em massa.",
    cancelTitle: "Cancelar a remoção do responsável?",
    cancelDescription:
      "As conversas que já ficaram sem responsável continuam assim. O bloco em andamento ainda termina.",
    cancelled: "Remoção do responsável cancelada",
  },
};

const fmt = (n: number) => n.toLocaleString("pt-BR");

function skippedNote(skipped: number): string | undefined {
  if (skipped <= 0) return undefined;
  return skipped === 1
    ? "1 exige tabulação e não foi encerrada — encerre com uma tabulação."
    : `${fmt(skipped)} exigem tabulação e não foram encerradas — encerre com uma tabulação.`;
}

/** Observação mínima antes de estimar: menos que isso, a taxa ainda oscila. */
const ETA_MIN_ELAPSED_MS = 5_000;

type Sample = { at: number; processed: number };

/** Tempo restante pela taxa observada; `null` quando não há base para estimar. */
export function estimateRemainingMs(
  first: Sample | null,
  now: Sample,
  total: number,
): number | null {
  if (!first) return null;
  const elapsed = now.at - first.at;
  const done = now.processed - first.processed;
  if (elapsed < ETA_MIN_ELAPSED_MS || done <= 0 || total <= now.processed) return null;
  return ((total - now.processed) * elapsed) / done;
}

function formatRemaining(ms: number): string {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes <= 1) return "Menos de 1 min restante";
  return `Cerca de ${fmt(minutes)} min restantes`;
}

function showFinishedToast(
  { operationId, kind, skipped = 0 }: BulkOperationToastParams,
  d: BulkOperationStatusResponse,
) {
  const copy = COPY[kind];
  const note = skippedNote(skipped);
  // O sonner mescla com o aviso anterior de mesmo id: `description` vai sempre
  // explícita para não herdar a do andamento.
  const opts = { id: operationId, description: note };
  const done = `${fmt(d.succeeded)} conversa${d.succeeded === 1 ? "" : "s"} ${
    copy.done[d.succeeded === 1 ? 0 : 1]
  }`;
  const failures = d.failed === 1 ? "1 falhou" : `${fmt(d.failed)} falharam`;

  if (d.status === "COMPLETED") {
    if (note) toast.warning(done, opts);
    else toast.success(done, opts);
  } else if (d.status === "PARTIAL") {
    toast.warning(`${done}, ${failures}`, opts);
  } else if (d.status === "FAILED") {
    toast.error(copy.failed, opts);
  } else if (d.status === "CANCELLED") {
    // `startedAt` nulo = cancelada ainda na fila. Se já rodava, o bloco em voo
    // termina depois desta leitura e ainda soma ao total.
    const progress = d.startedAt
      ? `${fmt(d.processed)} de ${fmt(d.total)} foram processadas antes de parar${
          d.failed > 0 ? ` (${failures})` : ""
        }. O bloco em andamento ainda pode somar algumas.`
      : "Nenhuma conversa foi alterada.";
    toast.info(copy.cancelled, {
      ...opts,
      description: note ? `${progress} ${note}` : progress,
      duration: 10_000,
    });
  }
}

/**
 * Corpo do aviso. A consulta de 2 s vive AQUI, e não na página: cada
 * atualização redesenha só o aviso, nunca a lista de conversas.
 * A altura é constante (o sonner só mede o aviso quando o título troca).
 */
function BulkOperationProgress(props: BulkOperationToastParams & { qc: QueryClient }) {
  const { operationId, kind, qc } = props;
  const { data, dataUpdatedAt, isError, refetch } = useBulkOperation(operationId);
  const { confirm, dialog } = useConfirm();
  const [cancelRequested, setCancelRequested] = useState(false);
  const [first, setFirst] = useState<Sample | null>(null);

  const copy = COPY[kind];
  const total = data?.total ?? props.total;
  const processed = data?.processed ?? 0;
  const percent = data?.progressPercent ?? 0;
  const finished = isBulkOperationFinished(data?.status);

  if (!first && processed > 0) setFirst({ at: dataUpdatedAt, processed });
  const remaining = estimateRemainingMs(first, { at: dataUpdatedAt, processed }, total);

  useEffect(() => {
    if (!data || !finished) return;
    showFinishedToast(props, data);
    void refreshInboxLists(qc);
    void qc.refetchQueries({ queryKey: ["conversations", "tab-counts"], type: "active" });
    void qc.invalidateQueries({ queryKey: ["distribution-responsibles"] });
    void qc.invalidateQueries({ queryKey: ["distribution-pending"] });
    // Só na virada para terminal: o aviso é substituído e este corpo desmonta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  function handleCancel() {
    void confirm({
      title: copy.cancelTitle,
      description: copy.cancelDescription,
      confirmLabel: "Parar agora",
      cancelLabel: "Voltar",
      pendingLabel: "Cancelando…",
      destructive: true,
      action: async () => {
        try {
          await cancelBulkOperation(operationId);
          setCancelRequested(true);
          void refetch();
        } catch (err) {
          // Sem re-throw: o <dialog> modal cobre o aviso de erro. Ele fecha e
          // o botão "Cancelar" continua no aviso para tentar de novo.
          toast.error(err instanceof Error ? err.message : "Não foi possível cancelar.");
        }
      },
    });
  }

  const hint = isError
    ? "Sem atualização no momento"
    : data?.status === "PENDING"
      ? "Aguardando início…"
      : remaining !== null
        ? formatRemaining(remaining)
        : "";

  return (
    <div className="flex flex-col gap-2">
      <span className="whitespace-nowrap tabular-nums">
        {copy.running}
        {kind === "unassign" ? <br /> : " "}
        {`${fmt(processed)} de ${fmt(total)} (${percent}%)`}
      </span>
      <div
        role="progressbar"
        aria-label={`${copy.running} conversas`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
        className="h-1 w-full overflow-hidden rounded-full bg-current/20"
      >
        <div
          className="h-full rounded-full bg-current transition-[width] duration-500 ease-out motion-reduce:transition-none"
          style={{ width: `${percent}%` }}
        />
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs tabular-nums opacity-90">{hint}</span>
        {/* `data-button`: mesmo estilo dos botões de ação do aviso. */}
        <button
          type="button"
          data-button=""
          disabled={cancelRequested || finished}
          onClick={handleCancel}
        >
          {cancelRequested ? "Cancelando…" : "Cancelar"}
        </button>
      </div>
      {dialog}
    </div>
  );
}

/**
 * Acompanha uma BulkOperation do inbox num único aviso (id = operação), do
 * andamento ao resultado. O `<Toaster>` fica fora dos Providers, daí o
 * QueryClient ir junto; em troca, o aviso segue vivo ao sair do inbox.
 */
export function showBulkOperationToast(
  qc: QueryClient,
  params: BulkOperationToastParams,
): void {
  toast.loading(
    <QueryClientProvider client={qc}>
      <BulkOperationProgress {...params} qc={qc} />
    </QueryClientProvider>,
    { id: params.operationId, description: skippedNote(params.skipped ?? 0) },
  );
}
