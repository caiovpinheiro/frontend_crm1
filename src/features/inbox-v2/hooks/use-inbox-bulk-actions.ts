"use client";

import { useRef, useState, type SetStateAction } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import type { ConversationListRow, InboxTab } from "../api";
import { showBulkOperationToast } from "../extras/bulk-operation-toast";
import { pickBulkCloseDepartment } from "../extras/tabulation-dialog";
import type { useBulkConversationAction } from "./use-conversation-actions";
import type { useInboxConversationList } from "./use-inbox-conversation-list";
import { serializeInboxTabs } from "./use-inbox-filters-url-sync";

/**
 * Ações em massa da seleção (encerrar/reabrir/reatribuir): diálogos de
 * tabulação/confirmação. Lote grande roda no leads-worker e é acompanhado
 * pelo próprio aviso (`showBulkOperationToast`).
 */
export function useInboxBulkActions(params: {
  bulkAction: ReturnType<typeof useBulkConversationAction>;
  selectedIds: Set<string>;
  selectAllFilter: boolean;
  exitSelectionMode: () => void;
  filterTotal: number | undefined;
  tab: InboxTab[];
  setTab: (next: SetStateAction<InboxTab[]>) => void;
  serverFilters: ReturnType<typeof useInboxConversationList>["serverFilters"];
  displayRows: ConversationListRow[];
  sessionUserId: string | null;
  canSkipAutomations: boolean;
  refreshInboxQueue: () => Promise<void>;
}) {
  const {
    bulkAction,
    selectedIds,
    selectAllFilter,
    exitSelectionMode,
    filterTotal,
    tab,
    setTab,
    serverFilters,
    displayRows,
    sessionUserId,
    canSkipAutomations,
    refreshInboxQueue,
  } = params;
  const qc = useQueryClient();

  const [bulkTabulationOpen, setBulkTabulationOpen] = useState(false);
  const [bulkTabulationDeptId, setBulkTabulationDeptId] = useState<string | null>(
    null,
  );
  const [bulkTabulationUserId, setBulkTabulationUserId] = useState<string | null>(
    null,
  );
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
  const pendingBulkRef = useRef<{
    useAllInFilter: boolean;
    ids: string[];
  } | null>(null);

  function executeBulkResolve(extra?: {
    tabulationId?: string | null;
    skipAutomations?: boolean;
  }) {
    const pending = pendingBulkRef.current;
    const useAllInFilter = pending?.useAllInFilter ?? false;
    const ids = pending?.ids ?? [...selectedIds];
    if (!useAllInFilter && ids.length === 0) return;

    const count = useAllInFilter ? (filterTotal ?? ids.length) : ids.length;
    bulkAction.mutate(
      useAllInFilter
        ? {
            ids: [],
            action: "resolve",
            allInFilter: true,
            tab: serializeInboxTabs(tab),
            search: "",
            filters: serverFilters as Record<string, unknown>,
            tabulationId: extra?.tabulationId,
            skipAutomations: extra?.skipAutomations,
          }
        : {
            ids,
            action: "resolve",
            tabulationId: extra?.tabulationId,
            skipAutomations: extra?.skipAutomations,
          },
      {
        onSuccess: (result) => {
          const skipped = Array.isArray(result?.skipped)
            ? result.skipped.length
            : 0;
          const closed = result?.updated ?? 0;
          setBulkTabulationOpen(false);
          setBulkConfirmOpen(false);
          pendingBulkRef.current = null;
          if (result?.operationId) {
            showBulkOperationToast(qc, {
              operationId: result.operationId,
              kind: "resolve",
              total: result.total ?? count,
              skipped,
            });
            exitSelectionMode();
            return;
          }
          if (closed > 0) {
            if (skipped > 0) {
              toast.warning(
                `${closed} encerrada(s). ${skipped} exigem tabulação e não foram encerradas — encerre com uma tabulação.`,
              );
            } else {
              toast.success(
                `${closed} conversa${closed > 1 ? "s" : ""} encerrada${closed > 1 ? "s" : ""}`,
              );
            }
            if (!useAllInFilter && ids.length > 0) {
              const closedSet = new Set(ids);
              qc.setQueriesData<{
                pages: { items: { id: string }[] }[];
                pageParams: unknown[];
              }>({ queryKey: ["inbox-conversations"] }, (old) => {
                if (!old?.pages) return old;
                return {
                  ...old,
                  pages: old.pages.map((page) => ({
                    ...page,
                    items: (page.items ?? []).filter((row) => !closedSet.has(row.id)),
                  })),
                };
              });
            }
            void refreshInboxQueue();
            exitSelectionMode();
            return;
          }
          if (skipped > 0) {
              toast.warning(
                `${skipped} conversa(s) exigem tabulação e não foram encerradas. Encerre com uma tabulação.`,
              );
          } else {
            toast.warning("Nenhuma conversa para encerrar.");
          }
          exitSelectionMode();
        },
      },
    );
  }

  function handleBulkAction(action: "resolve" | "reopen") {
    const ids = [...selectedIds];
    const useAllInFilter = selectAllFilter && action === "resolve";
    if (!useAllInFilter && ids.length === 0) return;

    if (action === "reopen") {
      bulkAction.mutate(
        { ids, action },
        {
          onSuccess: () => {
            toast.success(
              `${ids.length} conversa${ids.length > 1 ? "s" : ""} reaberta${ids.length > 1 ? "s" : ""}`,
            );
            setTab((current) =>
              current.every((t) => t === "finalizados" || t === "resolvidos")
                ? ["todos"]
                : current,
            );
            exitSelectionMode();
          },
        },
      );
      return;
    }

    pendingBulkRef.current = { useAllInFilter, ids };
    const picked = pickBulkCloseDepartment(displayRows, selectedIds, {
      allInFilter: useAllInFilter,
      fallbackUserId: sessionUserId,
    });
    if (picked.departmentId || picked.userId) {
      setBulkTabulationDeptId(picked.departmentId);
      setBulkTabulationUserId(picked.departmentId ? null : picked.userId);
      setBulkTabulationOpen(true);
      return;
    }
    if (canSkipAutomations) {
      setBulkConfirmOpen(true);
      return;
    }
    executeBulkResolve();
  }

  function handleBulkTabulationOpenChange(open: boolean) {
    setBulkTabulationOpen(open);
    if (!open) pendingBulkRef.current = null;
  }

  function handleBulkConfirmOpenChange(open: boolean) {
    setBulkConfirmOpen(open);
    if (!open) pendingBulkRef.current = null;
  }

  // Reatribuir/remover responsável em massa (POST /api/conversations/bulk).
  function handleBulkReassignQueued(
    operationId: string,
    total: number,
    unassign: boolean,
  ) {
    showBulkOperationToast(qc, {
      operationId,
      kind: unassign ? "unassign" : "assign",
      total,
    });
  }

  function handleBulkReassignPersisted(
    updated: number,
    skipped: number,
    unassign: boolean,
  ) {
    if (updated > 0) {
      const verb = unassign
        ? "sem responsável"
        : updated > 1
          ? "reatribuídas"
          : "reatribuída";
      if (skipped > 0) {
        toast.warning(
          `${updated} conversa${updated > 1 ? "s" : ""} ${verb}. ${skipped} não puderam ser ${unassign ? "liberadas" : "reatribuídas"}.`,
        );
      } else {
        toast.success(
          `${updated} conversa${updated > 1 ? "s" : ""} ${verb}`,
        );
      }
      void refreshInboxQueue();
      return;
    }
    if (skipped > 0) {
      toast.warning(
        unassign
          ? "Nenhuma conversa pôde ter o responsável removido."
          : "Nenhuma conversa pôde ser reatribuída.",
      );
      return;
    }
    toast.warning(
      unassign
        ? "Nenhuma conversa para remover responsável."
        : "Nenhuma conversa para reatribuir.",
    );
  }

  return {
    bulkTabulationOpen,
    bulkTabulationDeptId,
    bulkTabulationUserId,
    bulkConfirmOpen,
    executeBulkResolve,
    handleBulkAction,
    handleBulkTabulationOpenChange,
    handleBulkConfirmOpenChange,
    handleBulkReassignQueued,
    handleBulkReassignPersisted,
  };
}
