"use client";

import { apiUrl } from "@/lib/api";
import * as React from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconArrowsLeftRight as ArrowRightLeft, IconCircleCheck as CheckCircle2, IconChevronDown as ChevronDown, IconLoader2 as Loader2, IconPencil as Pencil, IconTag as Tag, IconTrash as Trash2, IconTrophy as Trophy, IconUserCog as UserCog, IconUserOff, IconX as X, IconCircleX as XCircle } from "@tabler/icons-react";
import { toast } from "sonner";

import {
  BulkEditFieldsDialog,
  type BulkScopeContext,
} from "@/components/pipeline/bulk-edit-fields-dialog";
import { BulkOperationProgressDialog } from "@/components/pipeline/bulk-operation-progress-dialog";
import { LossReasonDialog } from "@/components/pipeline/loss-reason-dialog";
import { MoveToStageMenu } from "@/features/pipeline-v2/extras/move-to-stage-menu";
import { Button } from "@/components/ui/button";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { describeSystemPresence } from "@/components/crm/system-presence-indicator";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4OptionCard, D4OptionGroup } from "@/components/crm/d4/d4-field-controls";
import { D4FootButtons } from "@/components/crm/janelas-d4/foot";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { FormDialog } from "@/components/ui/form-dialog";
import { D4Notice, type D4NoticeTone } from "@/components/crm/d4/d4-notice";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { cn } from "@/lib/utils";
import { useThemeV2 } from "@/hooks/use-theme-v2";
import { useCan } from "@/hooks/use-my-permissions";
import { usePipelineLossReasons } from "@/features/pipeline-v2/hooks";

type StageOption = { id: string; name: string; color?: string; isLost?: boolean };
type UserOption = {
  id: string;
  name: string;
  /** Só a nova interface usa (foto e linha de apoio no menu Responsável). */
  avatarUrl?: string | null;
  systemOnline?: boolean;
  lastSeenAt?: string | null;
};

type BulkActionsBarProps = {
  selectedCount: number;
  selectedIds: Set<string>;
  onClear: () => void;
  pipelineId: string;
  stages: StageOption[];
  users: UserOption[];
  /**
   * Contexto para "selecionar todos que batem no filtro" na edição em massa.
   * Quando ausente, a edição opera só sobre os IDs selecionados.
   */
  scopeContext?: BulkScopeContext;
};

/**
 * Resposta unificada de `POST /api/deals/bulk`. Sync (200) devolve
 * `{ affected, action }`. Async (202: `move_stage`, `change_owner`,
 * `mark_won`, `mark_lost` com > 2 deals, ou `async: true` explícito) devolve `{ operationId, total,
 * action, message }`. Estreitamos via `status` pra que o caller decida
 * abrir o modal de progresso ou apenas exibir o toast histórico.
 */
type SyncBulkResult = {
  kind: "sync";
  status: number;
  affected: number;
  action: string;
};
type AsyncBulkResult = {
  kind: "async";
  status: number;
  operationId: string;
  total: number;
  action: string;
  capped?: boolean;
};
type BulkResult = SyncBulkResult | AsyncBulkResult;

/**
 * Movimentação em massa não atualiza o Pipeline na hora: sem `deal_moved`,
 * sem patch card a card e sem `invalidateQueries` do board. O quadro
 * converge no polling de 120 s ou num refresh manual. Ganhar/Perder em
 * lote entram aqui porque também trocam a etapa de muitos cards.
 */
export function bulkStageMoveSkipsPipelineRefresh(action: string): boolean {
  return action === "move_stage" || action === "mark_won" || action === "mark_lost";
}

async function bulkAction(body: Record<string, unknown>): Promise<BulkResult> {
  const res = await fetch(apiUrl("/api/deals/bulk"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({} as Record<string, unknown>));
  if (!res.ok) {
    // Caso especial: backend criou a BulkOperation mas a fila caiu (503).
    // Ainda assim retornamos o operationId pra que o frontend possa exibi-la
    // no modal e o user veja FAILED ao invés de toast vazio.
    if (res.status === 503 && typeof (data as { operationId?: unknown }).operationId === "string") {
      return {
        kind: "async",
        status: res.status,
        operationId: (data as { operationId: string }).operationId,
        total: typeof (data as { total?: unknown }).total === "number" ? (data as { total: number }).total : 0,
        action: typeof (data as { action?: unknown }).action === "string" ? (data as { action: string }).action : "",
        capped: (data as { capped?: unknown }).capped === true,
      };
    }
    throw new Error((data as { message?: string }).message ?? "Erro na ação em massa");
  }

  if (res.status === 202 && typeof (data as { operationId?: unknown }).operationId === "string") {
    return {
      kind: "async",
      status: res.status,
      operationId: (data as { operationId: string }).operationId,
      total: typeof (data as { total?: unknown }).total === "number" ? (data as { total: number }).total : 0,
      action: typeof (data as { action?: unknown }).action === "string" ? (data as { action: string }).action : "",
      capped: (data as { capped?: unknown }).capped === true,
    };
  }

  return {
    kind: "sync",
    status: res.status,
    affected: typeof (data as { affected?: unknown }).affected === "number" ? (data as { affected: number }).affected : 0,
    action: typeof (data as { action?: unknown }).action === "string" ? (data as { action: string }).action : "",
  };
}

/** Tom do aviso da operação terminada (nova interface). */
const DONE_TONE: Record<string, D4NoticeTone> = { COMPLETED: "success", FAILED: "error", PARTIAL: "warning" };

/**
 * Persistência leve da operação em massa atualmente acompanhada. Sobrevive
 * a fechar o painel (minimizar) e a recarregar a página, para que o usuário
 * sempre consiga reabrir e ver o resultado final do worker.
 */
const ACTIVE_OP_KEY = "crm:bulk-op:active";
// Janela de restauração: operações persistidas mais antigas que isso são
// descartadas no mount, evitando "pill fantasma" de jobs já purgados no
// backend (que dariam 404 e ficariam repollando para sempre).
const RESTORE_MAX_AGE_MS = 60 * 60 * 1000; // 1h
type PersistedOp = { id: string; total: number; action?: string };
type StoredOp = PersistedOp & { at: number };

function readPersistedOp(): PersistedOp | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_OP_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredOp>;
    if (typeof parsed?.id !== "string" || !parsed.id) return null;
    if (typeof parsed.at === "number" && Date.now() - parsed.at > RESTORE_MAX_AGE_MS) {
      window.localStorage.removeItem(ACTIVE_OP_KEY);
      return null;
    }
    return {
      id: parsed.id,
      total: typeof parsed.total === "number" ? parsed.total : 0,
      action: typeof parsed.action === "string" ? parsed.action : undefined,
    };
  } catch {
    /* ignore */
  }
  return null;
}

function writePersistedOp(op: PersistedOp | null) {
  if (typeof window === "undefined") return;
  try {
    if (op) {
      const stored: StoredOp = { ...op, at: Date.now() };
      window.localStorage.setItem(ACTIVE_OP_KEY, JSON.stringify(stored));
    } else {
      window.localStorage.removeItem(ACTIVE_OP_KEY);
    }
  } catch {
    /* ignore */
  }
}

export function BulkActionsBar({
  selectedCount,
  selectedIds,
  onClear,
  pipelineId,
  stages,
  users,
  scopeContext,
}: BulkActionsBarProps) {
  const queryClient = useQueryClient();
  // O CRM aplica `.v2-dark` no <html> (useThemeV2), mas os utilitários
  // `dark:` desta barra só disparam sob `.dark`. Espelhamos a classe `dark`
  // na raiz do componente quando o tema v2 está escuro, ativando de uma vez
  // todos os overrides `dark:` e os tokens shadcn (--card, --popover, etc.).
  const d4 = useUiD4Active();
  const { theme } = useThemeV2();
  const isDark = theme === "dark";
  const canChangeStage = useCan("deal:change_stage");
  const canTransferOwner = useCan("deal:transfer_owner");
  const [moveOpen, setMoveOpen] = React.useState(false);
  const [ownerOpen, setOwnerOpen] = React.useState(false);
  const [lostOpen, setLostOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [editFieldsOpen, setEditFieldsOpen] = React.useState(false);
  // Mover em massa para o estágio Perdido exige tabulação do motivo —
  // guarda o stage alvo até o usuário confirmar no dialog.
  const [pendingLostMoveStage, setPendingLostMoveStage] =
    React.useState<StageOption | null>(null);
  /** Confirmação de escopo (selecionados vs todos do filtro) antes de mover. */
  const [pendingMove, setPendingMove] = React.useState<{
    stageId: string;
    stageName: string;
    lostReason?: string | null;
  } | null>(null);
  const [moveScopeMode, setMoveScopeMode] = React.useState<"selected" | "stage" | "pipeline">(
    "selected",
  );

  // Só com seleção (a barra visível): no mount do board o GET
  // /loss-reasons saía em toda abertura, sem uso.
  const lossQuery = usePipelineLossReasons(pipelineId, {
    enabled: selectedCount > 0,
  });
  const lossMeta = lossQuery.data;
  const lossReasonsActive = Boolean(lossMeta?.lossReasonRequired);
  // Sem a resposta ainda, "perdido" sairia sem pedir o motivo.
  const lossMetaLoading = !!pipelineId && selectedCount > 0 && lossQuery.isLoading;

  // ID e total da BulkOperation atualmente acompanhada. Quando setado,
  // o `BulkOperationProgressDialog` abre e faz polling no backend.
  const [trackedAction, setTrackedAction] = React.useState<string>("");
  const [progressOperationId, setProgressOperationId] = React.useState<string | null>(null);
  const [progressTotal, setProgressTotal] = React.useState<number>(0);
  // Minimizado: o acompanhamento segue ativo (polling), mas o modal fica
  // oculto e exibimos um pill flutuante para reabrir.
  const [progressMinimized, setProgressMinimized] = React.useState(false);
  // Status terminal capturado para colorir/rotular o pill quando minimizado.
  const [progressDoneStatus, setProgressDoneStatus] = React.useState<string | null>(null);

  // Começa a acompanhar uma operação (centraliza persistência + reset).
  const startTracking = React.useCallback((operationId: string, total: number, action = "") => {
    setTrackedAction(action);
    setProgressDoneStatus(null);
    setProgressMinimized(false);
    setProgressTotal(total);
    setProgressOperationId(operationId);
    writePersistedOp({ id: operationId, total, action });
  }, []);

  // Encerra o acompanhamento de vez (usuário fechou após terminar).
  const stopTracking = React.useCallback(() => {
    setProgressOperationId(null);
    setProgressMinimized(false);
    setProgressDoneStatus(null);
    writePersistedOp(null);
  }, []);

  // Restaura uma operação pendente ao montar (sobrevive a reload). Abre
  // minimizada — o pill aparece e o usuário decide reabrir.
  React.useEffect(() => {
    const persisted = readPersistedOp();
    if (persisted) {
      setTrackedAction(persisted.action ?? "");
      setProgressTotal(persisted.total);
      setProgressOperationId(persisted.id);
      setProgressMinimized(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const invalidate = React.useCallback((action = "") => {
    if (!bulkStageMoveSkipsPipelineRefresh(action)) {
      queryClient.invalidateQueries({ queryKey: ["pipeline-board", pipelineId] });
    }
    queryClient.invalidateQueries({ queryKey: ["deals-list"] });
  }, [queryClient, pipelineId]);

  const mutation = useMutation({
    mutationFn: bulkAction,
    onSuccess: (data) => {
      if (data.kind === "async") {
        // Caso 503 (Redis fora): backend já marcou a operação como FAILED,
        // o modal vai ler isso no primeiro poll e exibir o erro. Toast extra
        // só pra deixar claro pro usuário que algo deu errado de fila.
        if (data.status === 503) {
          toast.error("Fila de jobs indisponível — a operação foi marcada como falha.");
        } else {
          if (data.capped) {
            toast.warning("Seleção excedeu 5000 negócios — apenas os primeiros 5000 serão movidos.");
          }
          toast.success(`Operação enfileirada — ${data.total} negócio(s) em segundo plano.`);
        }
          startTracking(data.operationId, data.total, data.action);
        onClear();
        return;
      }
      toast.success(`${data.affected} negócio(s) atualizados`);
      onClear();
      invalidate(data.action);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  const dealIds = React.useMemo(() => Array.from(selectedIds), [selectedIds]);

  const canExpandMoveScope = Boolean(
    scopeContext &&
      (scopeContext.pipelineTotal > selectedCount ||
        (scopeContext.stage != null && scopeContext.stage.total > selectedCount)),
  );

  const enqueueMove = React.useCallback(
    (stageId: string, lostReason?: string | null, toPipelineId?: string | null) => {
      const local = stages.find((x) => x.id === stageId);
      if (
        local?.isLost &&
        lossReasonsActive &&
        (!toPipelineId || toPipelineId === pipelineId) &&
        lostReason == null
      ) {
        setPendingLostMoveStage(local);
        return;
      }
      if (canExpandMoveScope) {
        setMoveScopeMode("selected");
        setPendingMove({
          stageId,
          stageName: local?.name ?? "a etapa",
          lostReason,
        });
        return;
      }
      mutation.mutate({
        dealIds,
        action: "move_stage",
        stageId,
        ...(lostReason ? { lostReason } : {}),
      });
    },
    [
      canExpandMoveScope,
      dealIds,
      lossReasonsActive,
      mutation,
      pipelineId,
      stages,
    ],
  );

  /** Confirma o escopo escolhido em "Mover para…" (as duas interfaces mandam o mesmo corpo). */
  const confirmMove = () => {
    if (!pendingMove) return;
    const lost =
      pendingMove.lostReason != null && pendingMove.lostReason !== ""
        ? { lostReason: pendingMove.lostReason }
        : {};
    if (moveScopeMode !== "selected" && scopeContext) {
      mutation.mutate({
        action: "move_stage",
        stageId: pendingMove.stageId,
        async: true,
        scope: {
          pipelineId: scopeContext.pipelineId,
          status: scopeContext.status,
          filters: scopeContext.filters,
          ...(moveScopeMode === "stage" && scopeContext.stage
            ? { stageId: scopeContext.stage.id }
            : {}),
        },
        ...lost,
      });
    } else {
      mutation.mutate({
        dealIds,
        action: "move_stage",
        stageId: pendingMove.stageId,
        ...lost,
      });
    }
    setPendingMove(null);
  };
  const moveTotal =
    moveScopeMode === "pipeline"
      ? scopeContext?.pipelineTotal ?? selectedCount
      : moveScopeMode === "stage"
        ? scopeContext?.stage?.total ?? selectedCount
        : selectedCount;

  // Mantém o componente montado enquanto:
  //  - há seleção ativa (renderiza a barra)
  //  - OU há operação async em curso (renderiza apenas o Dialog de progresso)
  //
  // Bug histórico: ao enfileirar uma op async chamávamos `onClear()` em
  // seguida ao `setProgressOperationId(...)`. O re-render zerava o
  // `selectedCount`, o componente retornava null, e o Dialog era
  // desmontado antes mesmo de abrir — usuário só via o toast e nenhum
  // progresso visual. A barra fica oculta quando `selectedCount === 0`
  // mas os Dialogs (em particular o de progresso) seguem no DOM.
  const showBar = selectedCount > 0;
  if (!showBar && !progressOperationId && !lostOpen && !deleteOpen && !pendingLostMoveStage && !editFieldsOpen && !pendingMove) return null;

  return (
    <>
      {showBar && d4 && (
        <D4SelectionBar
          count={selectedCount}
          onClear={onClear}
          label="Ações em massa nos negócios"
          noun={{ one: "selecionado", other: "selecionados" }}
          actions={[
            ...(canChangeStage
              ? [
                  {
                    key: "move",
                    label: "Mover de etapa",
                    icon: ArrowRightLeft,
                    disabled: mutation.isPending,
                    panel: (close: () => void) => (
                      <MoveToStageMenu
                        variant="d4"
                        className="d4-selbar-mv"
                        stages={stages}
                        currentStageId={null}
                        currentPipelineId={pipelineId}
                        isPending={mutation.isPending}
                        onSelect={(stageId, toPipelineId) => {
                          enqueueMove(stageId, undefined, toPipelineId);
                          close();
                        }}
                      />
                    ),
                  },
                ]
              : []),
            ...(canTransferOwner
              ? [
                  {
                    key: "owner",
                    label: "Responsável",
                    icon: UserCog,
                    disabled: mutation.isPending,
                    // Mesmo desenho do menu de responsável do card: foto, nome e linha de apoio.
                    items: [
                      ...users.map((u) => ({
                        label: u.name,
                        group: "Responsável",
                        iconNode: (
                          <D4Avatar
                            name={u.name}
                            imageUrl={u.avatarUrl ?? null}
                            size="sm"
                            presence={u.systemOnline ? "online" : null}
                            srLabel={false}
                          />
                        ),
                        description: describeSystemPresence({ systemOnline: u.systemOnline, lastSeenAt: u.lastSeenAt }),
                        onSelect: () => mutation.mutate({ dealIds, action: "change_owner", ownerId: u.id }),
                      })),
                      {
                        label: "Sem responsável",
                        icon: IconUserOff,
                        separated: true,
                        onSelect: () => mutation.mutate({ dealIds, action: "change_owner", ownerId: null }),
                      },
                    ],
                  },
                ]
              : []),
            // Protótipo (`bb` em d4-b.js): todos os botões da barra são secundários, sem cor em Ganho, Perdido e Excluir.
            { key: "tags", label: "Tags", icon: Tag, disabled: mutation.isPending, onSelect: () => setEditFieldsOpen(true) },
            { key: "fields", label: "Editar campos", icon: Pencil, disabled: mutation.isPending, onSelect: () => setEditFieldsOpen(true) },
            {
              key: "won",
              label: "Ganho",
              icon: Trophy,
              disabled: mutation.isPending,
              onSelect: () => mutation.mutate({ dealIds, action: "mark_won" }),
            },
            {
              key: "lost",
              label: "Perdido",
              icon: XCircle,
              disabled: mutation.isPending || lossMetaLoading,
              onSelect: () => {
                if (lossReasonsActive) setLostOpen(true);
                else mutation.mutate({ dealIds, action: "mark_lost" });
              },
            },
            {
              key: "delete",
              label: "Excluir",
              icon: Trash2,
              disabled: mutation.isPending,
              onSelect: () => setDeleteOpen(true),
            },
          ]}
        />
      )}
      {showBar && !d4 && (
      <div className={cn("pointer-events-none fixed inset-x-0 bottom-20 z-40 flex items-center justify-center px-4 transition-all animate-in slide-in-from-bottom-4 fade-in", isDark && "dark")}>
        {/* Em dark, `bg-card/95` resolve a `rgba(255,255,255,0.05)*0.95` ≈ invisível.
            Forçamos um fundo sólido navy + borda visível em dark para a barra
            ficar legível sobre o body/board. `!` necessário pra vencer o
            `bg-transparent`/`text-primary` do variant outline do <Button>. */}
        <div className="pointer-events-auto flex max-w-[min(100%,72rem)] flex-wrap items-center justify-center gap-2 rounded-2xl border border-border bg-card/95 px-5 py-3 text-card-foreground shadow-2xl shadow-black/20 backdrop-blur-lg dark:!border-[var(--glass-border)] dark:!bg-[var(--glass-bg-strong)] dark:!text-[var(--text-primary)] dark:shadow-black/60">
          <div className="mr-2 flex items-center gap-2 border-r border-border pr-4 dark:border-[var(--glass-border)]/70">
            <CheckCircle2 className="size-4 text-[var(--brand-accent)] dark:text-[var(--color-info)]" />
            <span className="text-[13px] font-bold text-foreground dark:text-[var(--text-primary)]">
              {selectedCount} selecionado{selectedCount !== 1 ? "s" : ""}
            </span>
            <button
              type="button"
              onClick={onClear}
              className="ml-1 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground dark:text-[var(--text-muted)] dark:hover:bg-[var(--glass-bg-panel)] dark:hover:text-[var(--text-primary)]"
            >
              <X className="size-3.5" />
            </button>
          </div>

          {/* Move stage */}
          {canChangeStage ? (
          <div className="relative">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setMoveOpen((v) => !v)}
              className="h-8 gap-1.5 rounded-xl text-[12px] dark:!border-[var(--glass-border)] dark:!bg-[var(--glass-bg-panel)] dark:!text-[var(--text-primary)] dark:hover:!bg-[var(--glass-bg-strong)] dark:hover:!text-[var(--text-primary)]"
              disabled={mutation.isPending}
            >
              <ArrowRightLeft className="size-3.5" />
              Mover
              <ChevronDown className="size-3" />
            </Button>
            {moveOpen && (
              <div className="absolute bottom-full left-0 mb-2 min-w-[220px] rounded-xl border border-border bg-popover py-1 text-popover-foreground shadow-xl">
                <MoveToStageMenu
                  stages={stages}
                  currentStageId={null}
                  currentPipelineId={pipelineId}
                  isPending={mutation.isPending}
                  onSelect={(stageId, toPipelineId) => {
                    enqueueMove(stageId, undefined, toPipelineId);
                    setMoveOpen(false);
                  }}
                />
              </div>
            )}
          </div>
          ) : null}

          {/* Change owner */}
          {canTransferOwner ? (
          <div className="relative">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setOwnerOpen((v) => !v)}
              className="h-8 gap-1.5 rounded-xl text-[12px] dark:!border-[var(--glass-border)] dark:!bg-[var(--glass-bg-panel)] dark:!text-[var(--text-primary)] dark:hover:!bg-[var(--glass-bg-strong)] dark:hover:!text-[var(--text-primary)]"
              disabled={mutation.isPending}
            >
              <UserCog className="size-3.5" />
              Responsável
              <ChevronDown className="size-3" />
            </Button>
            {ownerOpen && (
              <div className="scrollbar-thin absolute bottom-full left-0 z-10 mb-2 max-h-[min(380px,55vh)] min-w-[180px] overflow-y-auto overscroll-contain rounded-xl border border-border bg-popover py-1 text-popover-foreground shadow-xl">
                <button
                  type="button"
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-medium text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                  onClick={() => {
                    mutation.mutate({ dealIds, action: "change_owner", ownerId: null });
                    setOwnerOpen(false);
                  }}
                >
                  Sem responsável
                </button>
                {users.map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-medium text-popover-foreground hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]"
                    onClick={() => {
                      mutation.mutate({ dealIds, action: "change_owner", ownerId: u.id });
                      setOwnerOpen(false);
                    }}
                  >
                    {u.name}
                  </button>
                ))}
              </div>
            )}
          </div>
          ) : null}

          {/* Edit fields/tags */}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setEditFieldsOpen(true)}
            className="h-8 gap-1.5 rounded-xl text-[12px] dark:!border-[var(--glass-border)] dark:!bg-[var(--glass-bg-panel)] dark:!text-[var(--text-primary)] dark:hover:!bg-[var(--glass-bg-strong)] dark:hover:!text-[var(--text-primary)]"
            disabled={mutation.isPending}
          >
            <Tag className="size-3.5" />
            Tags
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => setEditFieldsOpen(true)}
            className="h-8 gap-1.5 rounded-xl text-[12px] dark:!border-[var(--glass-border)] dark:!bg-[var(--glass-bg-panel)] dark:!text-[var(--text-primary)] dark:hover:!bg-[var(--glass-bg-strong)] dark:hover:!text-[var(--text-primary)]"
            disabled={mutation.isPending}
          >
            <Pencil className="size-3.5" />
            Editar campos
          </Button>

          {/* Mark won */}
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 rounded-xl border border-[var(--color-success)]/40 bg-[var(--color-success-bg)] text-[12px] text-[var(--color-success-text)] shadow-none hover:bg-[var(--color-success-bg)] dark:border-[var(--color-success)]/40 dark:bg-[var(--color-success)]/15 dark:text-[var(--color-success)] dark:hover:bg-[var(--color-success)]/25"
            disabled={mutation.isPending}
            onClick={() => mutation.mutate({ dealIds, action: "mark_won" })}
          >
            <Trophy className="size-3.5" />
            Ganho
          </Button>

          {/* Mark lost */}
          <Button
            type="button"
            size="sm"
            className="h-8 gap-1.5 rounded-xl border border-[var(--color-danger)]/40 bg-[var(--color-danger-bg)] text-[12px] text-[var(--color-danger-text)] shadow-none hover:bg-[var(--color-danger-bg)] dark:border-[var(--color-danger)]/40 dark:bg-[var(--color-danger)]/15 dark:text-[var(--color-danger)] dark:hover:bg-[var(--color-danger)]/25"
            disabled={mutation.isPending || lossMetaLoading}
            onClick={() => {
              if (lossReasonsActive) setLostOpen(true);
              else mutation.mutate({ dealIds, action: "mark_lost" });
            }}
          >
            <XCircle className="size-3.5" />
            Perdido
          </Button>

          {/* Delete */}
          <Button
            type="button"
            size="sm"
            variant="ghost"
            className="h-8 gap-1.5 rounded-xl text-[12px] text-muted-foreground hover:bg-destructive/10 hover:text-destructive dark:!text-[var(--text-secondary)] dark:hover:!bg-[var(--color-danger)]/20 dark:hover:!text-[var(--color-danger)]"
            disabled={mutation.isPending}
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 className="size-3.5" />
            Excluir
          </Button>
        </div>
      </div>
      )}

      {/* Lost dialog */}
      <LossReasonDialog
        open={lostOpen}
        onOpenChange={setLostOpen}
        pipelineId={pipelineId}
        onConfirm={(reason) => {
          mutation.mutate({ dealIds, action: "mark_lost", lostReason: reason });
          setLostOpen(false);
        }}
        isPending={mutation.isPending}
        title={`Marcar ${selectedCount} negócio(s) como perdido`}
      />

      {/* Tabulação ao mover em massa para o estágio Perdido */}
      <LossReasonDialog
        open={!!pendingLostMoveStage}
        onOpenChange={(o) => {
          if (!o) setPendingLostMoveStage(null);
        }}
        pipelineId={pipelineId}
        onConfirm={(reason) => {
          if (!pendingLostMoveStage) return;
          const stageId = pendingLostMoveStage.id;
          setPendingLostMoveStage(null);
          enqueueMove(stageId, reason);
        }}
        isPending={mutation.isPending}
        title={`Mover ${selectedCount} negócio(s) para Perdido`}
        description="Informe o motivo da perda para concluir a movimentação."
      />

      {/* Escopo do move: cards carregados vs todos que batem no filtro. */}
      {d4 ? (
        <FormDialog
          open={!!pendingMove}
          onOpenChange={(o) => {
            if (!o) setPendingMove(null);
          }}
          title={`Mover para ${pendingMove?.stageName ?? "a etapa"}`}
          description="O quadro e a lista mostram só parte dos negócios. Escolha se a mudança vale só para os marcados ou para todos que batem com o filtro atual, até 5.000 por vez."
          footer={
            <D4FootButtons
              go={`Mover ${moveTotal.toLocaleString("pt-BR")}`}
              onGo={confirmMove}
              disabled={mutation.isPending || !pendingMove}
            />
          }
        >
          <D4OptionGroup className="d4-jan-opts" legend="Aplicar a" columns={1}>
            <D4OptionCard name="d4-move-scope" title={`Apenas os selecionados (${selectedCount.toLocaleString("pt-BR")})`} checked={moveScopeMode === "selected"} onChange={() => setMoveScopeMode("selected")} />
            {scopeContext?.stage ? (
              <D4OptionCard name="d4-move-scope" title={`Todos da etapa "${scopeContext.stage.name}" (${scopeContext.stage.total.toLocaleString("pt-BR")})`} checked={moveScopeMode === "stage"} onChange={() => setMoveScopeMode("stage")} />
            ) : null}
            {scopeContext ? (
              <D4OptionCard name="d4-move-scope" title={`Todos do funil no filtro atual (${scopeContext.pipelineTotal.toLocaleString("pt-BR")})`} checked={moveScopeMode === "pipeline"} onChange={() => setMoveScopeMode("pipeline")} />
            ) : null}
          </D4OptionGroup>
        </FormDialog>
      ) : (
      <AlertDialog
        open={!!pendingMove}
        onOpenChange={(o) => {
          if (!o) setPendingMove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Mover para {pendingMove?.stageName ?? "a etapa"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              O quadro e a lista só carregam parte dos negócios (por isso aparece
              200). Escolha se a movimentação vale só para os marcados ou para
              todos que batem no filtro atual — o servidor resolve os IDs, até
              5000, no worker de leads.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-1.5 py-1">
            <MoveScopeOption
              checked={moveScopeMode === "selected"}
              onSelect={() => setMoveScopeMode("selected")}
              label={`Apenas os selecionados (${selectedCount})`}
            />
            {scopeContext?.stage ? (
              <MoveScopeOption
                checked={moveScopeMode === "stage"}
                onSelect={() => setMoveScopeMode("stage")}
                label={`Todos da etapa "${scopeContext.stage.name}" (${scopeContext.stage.total})`}
              />
            ) : null}
            {scopeContext ? (
              <MoveScopeOption
                checked={moveScopeMode === "pipeline"}
                onSelect={() => setMoveScopeMode("pipeline")}
                label={`Todos do funil no filtro atual (${scopeContext.pipelineTotal})`}
              />
            ) : null}
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              disabled={mutation.isPending || !pendingMove}
              onClick={confirmMove}
            >
              Mover{" "}
              {moveTotal}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      )}

      {/* Delete confirm */}
      {d4 ? (
        <ConfirmDialogD4
          open={deleteOpen}
          title={selectedCount === 1 ? "Excluir negócio?" : `Excluir ${selectedCount.toLocaleString("pt-BR")} negócios?`}
          description={
            selectedCount === 1
              ? "Você está prestes a excluir o negócio selecionado. Não dá para desfazer."
              : "Esta exclusão vale para todos os negócios selecionados. Não dá para desfazer."
          }
          destructive
          consequences={
            selectedCount === 1
              ? ["O histórico do negócio é apagado.", "Os produtos, as cotas, as tags e os campos preenchidos do negócio também são apagados."]
              : ["O histórico dos negócios é apagado.", "Os produtos, as cotas, as tags e os campos preenchidos dos negócios também são apagados."]
          }
          extra={
            <p className="d4-meta">
              O contato e as conversas continuam. As notas e as tarefas também, mas sem negócio.
            </p>
          }
          confirmLabel={selectedCount === 1 ? "Excluir negócio" : `Excluir ${selectedCount.toLocaleString("pt-BR")} negócios`}
          onCancel={() => setDeleteOpen(false)}
          onConfirm={() => {
            mutation.mutate({ dealIds, action: "delete" });
            setDeleteOpen(false);
          }}
        />
      ) : (
      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir negócios</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir {selectedCount} negócio{selectedCount !== 1 ? "s" : ""}? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              className="bg-[var(--color-danger)] text-white hover:bg-[var(--color-danger-dark)]"
              onClick={() => {
                mutation.mutate({ dealIds, action: "delete" });
                setDeleteOpen(false);
              }}
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      )}

      {/* Edição em massa de campos/tags (sempre async via worker-leads) */}
      <BulkEditFieldsDialog
        open={editFieldsOpen}
        onOpenChange={setEditFieldsOpen}
        dealIds={dealIds}
        scopeContext={scopeContext}
        onEnqueued={(operationId, total) => {
          toast.success(`Operação enfileirada — ${total} negócio(s) em segundo plano.`);
          startTracking(operationId, total);
          onClear();
        }}
      />

      {/* Pill flutuante para reabrir uma operação minimizada / restaurada.
          Fica fora da barra (que some quando a seleção é limpa), garantindo
          que o usuário sempre consiga voltar a ver o progresso/resultado. */}
      {progressOperationId && progressMinimized && d4 && (
        <D4Notice
          tone={progressDoneStatus ? (DONE_TONE[progressDoneStatus] ?? "info") : "loading"}
          title={progressDoneStatus ? "Operação em massa terminada" : "Operação em andamento"}
          action={{
            label: progressDoneStatus ? "Ver resultado" : "Ver",
            onClick: () => setProgressMinimized(false),
          }}
        />
      )}
      {progressOperationId && progressMinimized && !d4 && (
        <button
          type="button"
          onClick={() => setProgressMinimized(false)}
          className={cn(
            "fixed bottom-6 right-6 z-50 flex items-center gap-2.5 rounded-2xl border px-4 py-2.5 text-[13px] font-semibold shadow-2xl shadow-black/20 backdrop-blur-lg transition-all animate-in slide-in-from-bottom-4 fade-in",
            isDark && "dark",
            progressDoneStatus === "COMPLETED"
                  ? "border-[var(--color-success)]/50 bg-[var(--color-success-bg)] text-[var(--color-success-text)] dark:border-[var(--color-success)]/40 dark:bg-[var(--color-success)]/15 dark:text-[var(--color-success)]"
              : progressDoneStatus === "FAILED"
                ? "border-[var(--color-danger)]/50 bg-[var(--color-danger-bg)] text-[var(--color-danger-text)] dark:border-[var(--color-danger)]/40 dark:bg-[var(--color-danger)]/15 dark:text-[var(--color-danger)]"
                : progressDoneStatus === "PARTIAL"
                  ? "border-[var(--color-warning)]/50 bg-[var(--color-warn-bg)] text-[var(--color-warning)] dark:border-[var(--color-warning)]/40 dark:bg-[var(--color-warning)]/15 dark:text-[var(--color-warning)]"
                  : "border-border bg-card/95 text-card-foreground dark:!border-[var(--glass-border)] dark:!bg-[var(--glass-bg-strong)] dark:!text-[var(--text-primary)]",
          )}
        >
          {progressDoneStatus ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <Loader2 className="size-4 animate-spin" />
          )}
          {progressDoneStatus ? "Ver resultado da operação" : "Operação em andamento — ver"}
        </button>
      )}

      {/* Progresso de operação async (move_stage > 50, async: true ou edição
          em massa de campos). Permanece montado enquanto houver operação
          acompanhada, mesmo sem seleção. */}
      <BulkOperationProgressDialog
        operationId={progressOperationId}
        optimisticTotal={progressTotal}
        minimized={progressMinimized}
        onMinimize={() => setProgressMinimized(true)}
        onOpenChange={(open) => {
          // Só chega aqui com `open=false` quando a operação já terminou
          // (durante o processamento o dialog chama `onMinimize`).
          if (!open) stopTracking();
        }}
        onFinished={(opData) => {
          // Confirmação já saiu no diálogo. Movimentação em massa não
          // refaz o board; as outras ações em massa continuam invalidando.
          setProgressDoneStatus(opData.status);
          invalidate(trackedAction);
        }}
      />
    </>
  );
}

function MoveScopeOption({
  checked,
  onSelect,
  label,
}: {
  checked: boolean;
  onSelect: () => void;
  label: string;
}) {
  return (
    <button type="button" onClick={onSelect} className="flex w-full items-center gap-2.5 text-left">
      <span
        className={cn(
          "flex size-4 shrink-0 items-center justify-center rounded-full border",
          checked ? "border-[var(--brand-primary)]" : "border-muted-foreground/40",
        )}
      >
        {checked && <span className="size-2 rounded-full bg-[var(--brand-primary)]" />}
      </span>
      <span className={cn("text-[13px]", checked ? "font-medium text-foreground" : "text-muted-foreground")}>
        {label}
      </span>
    </button>
  );
}
