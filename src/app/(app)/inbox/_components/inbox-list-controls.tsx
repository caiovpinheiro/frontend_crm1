"use client";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { createPortal } from "react-dom";
import {
  IconBell,
  IconBellOff,
  IconCalendar,
  IconCheck,
  IconCircleCheck,
  IconDots,
  IconLayoutNavbarCollapse,
  IconRefresh,
  IconRotateClockwise,
  IconSquareCheck,
} from "@tabler/icons-react";
import { Plus } from "lucide-react";

import {
  computePopoverPosition,
  usePortalPopover,
} from "@/features/pipeline-v2/extras/use-portal-popover";

import { RequirePermission } from "@/components/auth/require-permission";
import { ButtonGlass } from "@/components/crm/button-glass";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import {
  BulkReassignPopover,
  ResolveConfirmDialog,
  TabulationDialog,
} from "@/features/inbox-v2/extras";
import type { InboxFilters } from "@/features/inbox-v2/api";
import { d4PortalZoom } from "@/lib/ui-variant";

/** Menu "+" da coluna de conversas: notificações sonoras e modo de seleção. */
export function InboxColumnMoreMenu({
  soundMuted,
  setSoundMuted,
  selectionMode,
  onEnterSelectionMode,
  onExitSelectionMode,
}: {
  soundMuted: boolean;
  setSoundMuted: (muted: boolean) => void;
  selectionMode: boolean;
  onEnterSelectionMode: () => void;
  onExitSelectionMode: () => void;
}) {
  return (
    <div data-tour="inbox-list-more" className="relative shrink-0">
      <DropdownGlass
        matchTriggerWidth={false}
        className="min-w-[220px]"
        align="end"
        options={[
          {
            value: "sound",
            label: "Notificações",
            icon: soundMuted ? <IconBellOff size={15} /> : <IconBell size={15} />,
            trailing: !soundMuted ? (
              <IconCircleCheck size={15} className="text-[var(--brand-primary)]" />
            ) : undefined,
          },
          {
            value: "select",
            label: "Seleção de múltiplas",
            icon: <IconSquareCheck size={15} />,
            trailing: selectionMode ? (
              <IconCircleCheck size={15} className="text-[var(--brand-primary)]" />
            ) : undefined,
          },
        ]}
        onValueChange={(v) => {
          if (v === "sound") setSoundMuted(!soundMuted);
          if (v === "select") {
            if (selectionMode) onExitSelectionMode();
            else onEnterSelectionMode();
          }
        }}
        trigger={
          // TooltipGlass não pode envolver o trigger do DropdownGlass (asChild
          // aninhado): o menu deixa de abrir.
          <button
            type="button"
            title="Mais opções"
            aria-haspopup="menu"
            aria-label="Abrir menu de opções"
            className="group flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-colors hover:bg-primary/90"
          >
            <Plus
              className="h-4 w-4 transition-transform group-data-[state=open]:rotate-45"
              aria-hidden
            />
          </button>
        }
      />
    </div>
  );
}

// Ações da barra de seleção — Encerrar/Reabrir/Reatribuir (protegidas por
// permissão) + Cancelar (sempre visível). Reatribuir/remover responsável
// usa POST /api/conversations/bulk (assign), inclusive "todas do filtro".
export function InboxBulkActionsBar({
  selectedIds,
  selectAllFilter,
  pending,
  canBulkAssign,
  filterTotal,
  tab,
  filters,
  onBulkAction,
  onReassignQueued,
  onReassignPersisted,
  onExitSelectionMode,
}: {
  selectedIds: Set<string>;
  selectAllFilter: boolean;
  pending: boolean;
  canBulkAssign: boolean;
  filterTotal: number | undefined;
  /** Abas serializadas (`serializeInboxTabs`). */
  tab: string;
  /** Filtros completos da tela. */
  filters: InboxFilters;
  onBulkAction: (action: "resolve" | "reopen") => void;
  onReassignQueued: (operationId: string, total: number, unassign: boolean) => void;
  onReassignPersisted: (updated: number, skipped: number, unassign: boolean) => void;
  onExitSelectionMode: () => void;
}) {
  return (
    <div className="flex shrink-0 items-center gap-1.5 @max-[520px]:grid @max-[520px]:w-full @max-[520px]:grid-cols-2">
      {(selectedIds.size > 0 || selectAllFilter) && (
        <>
          <RequirePermission permission="conversation:resolve">
            <ButtonGlass
              type="button"
              variant="glass"
              size="sm"
              disabled={pending}
              onClick={() => onBulkAction("resolve")}
            >
              <IconCircleCheck size={14} />
              <span className="ml-1.5">Encerrar</span>
            </ButtonGlass>
            <ButtonGlass
              type="button"
              variant="glass"
              size="sm"
              disabled={pending}
              onClick={() => onBulkAction("reopen")}
            >
              <IconRotateClockwise size={14} />
              <span className="ml-1.5">Reabrir</span>
            </ButtonGlass>
          </RequirePermission>
          {canBulkAssign && (
            <BulkReassignPopover
              conversationIds={[...selectedIds]}
              disabled={pending}
              allInFilter={selectAllFilter}
              filterTotal={filterTotal}
              tab={tab}
              search=""
              filters={filters}
              onQueued={onReassignQueued}
              onPersisted={onReassignPersisted}
              onDone={onExitSelectionMode}
            />
          )}
        </>
      )}
      <ButtonGlass type="button" variant="glass" size="sm" onClick={onExitSelectionMode}>
        Cancelar
      </ButtonGlass>
    </div>
  );
}

/** Diálogos do encerramento em massa: tabulação ou confirmação simples. */
export function InboxBulkResolveDialogs({
  tabulationOpen,
  onTabulationOpenChange,
  departmentId,
  userId,
  confirmOpen,
  onConfirmOpenChange,
  submitting,
  canSkipAutomations,
  onResolve,
}: {
  tabulationOpen: boolean;
  onTabulationOpenChange: (open: boolean) => void;
  departmentId: string | null;
  userId: string | null;
  confirmOpen: boolean;
  onConfirmOpenChange: (open: boolean) => void;
  submitting: boolean;
  canSkipAutomations: boolean;
  onResolve: (extra?: {
    tabulationId?: string | null;
    skipAutomations?: boolean;
  }) => void;
}) {
  return (
    <>
      <TabulationDialog
        open={tabulationOpen}
        onOpenChange={onTabulationOpenChange}
        departmentId={departmentId}
        userId={userId}
        submitting={submitting}
        allowSkipAutomations={canSkipAutomations}
        allowCloseWithoutTabulation={canSkipAutomations}
        onConfirm={(tabulationId, extra) => {
          onResolve({
            tabulationId: tabulationId.trim() || undefined,
            skipAutomations:
              canSkipAutomations && extra?.skipAutomations ? true : undefined,
          });
        }}
      />
      <ResolveConfirmDialog
        open={confirmOpen}
        onOpenChange={onConfirmOpenChange}
        submitting={submitting}
        onConfirm={(skipAutomations) =>
          onResolve({
            skipAutomations:
              canSkipAutomations && skipAutomations ? true : undefined,
          })
        }
      />
    </>
  );
}

/**
 * Nova interface (D4): menu ⋯ da lista de conversas. O protótipo não tem
 * estas funções; o dono decidiu mantê-las aqui (Atualizar fila, Período,
 * Notificações, Seleção de múltiplas e Ocultar cabeçalho).
 */
export function InboxListMenuD4({
  soundMuted,
  setSoundMuted,
  selectionMode,
  onEnterSelectionMode,
  onExitSelectionMode,
  onRefresh,
  isRefreshing = false,
  onOpenPeriod,
  periodActive = false,
  onHideHeader,
  triggerRef: externalTriggerRef,
}: {
  soundMuted: boolean;
  setSoundMuted: (muted: boolean) => void;
  selectionMode: boolean;
  onEnterSelectionMode: () => void;
  onExitSelectionMode: () => void;
  onRefresh?: () => void;
  isRefreshing?: boolean;
  onOpenPeriod?: () => void;
  periodActive?: boolean;
  onHideHeader?: () => void;
  /** Recebe o botão ⋯ (o painel de Período devolve o foco a ele). */
  triggerRef?: React.MutableRefObject<HTMLButtonElement | null>;
}) {
  const { open, rect, triggerRef, popoverRef, toggle, close } = usePortalPopover();
  const pos = computePopoverPosition(rect, 280, 264);
  const run = (fn?: () => void) => () => {
    close();
    fn?.();
  };
  return (
    <div data-tour="inbox-list-more" className="d4-ix-more">
      <D4Tip label="Mais ações">
      <button
        ref={(el) => {
          triggerRef.current = el;
          if (externalTriggerRef) externalTriggerRef.current = el;
        }}
        type="button"
        className="d4-btn d4-ix-tool"
        aria-label="Mais ações da lista"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
      >
        <IconDots aria-hidden />
        {isRefreshing ? <span className="d4-sr" role="status">Sincronizando conversas</span> : null}
      </button>
      </D4Tip>
      {open && rect && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="menu"
              aria-label="Mais ações da lista"
              className="d4-menu"
              style={{
                ...d4PortalZoom(),
                position: "fixed",
                top: pos.top,
                left: Math.max(8, rect.right - 264),
                width: 264,
                zIndex: "var(--z-popover)",
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  close();
                  triggerRef.current?.focus();
                  return;
                }
                // Menu: setas, Home e End andam entre os itens habilitados.
                if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
                const items = Array.from(
                  e.currentTarget.querySelectorAll<HTMLButtonElement>(".d4-menu-item:not(:disabled)"),
                );
                if (!items.length) return;
                const at = items.indexOf(document.activeElement as HTMLButtonElement);
                const next =
                  e.key === "Home"
                    ? 0
                    : e.key === "End"
                      ? items.length - 1
                      : (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
                items[next]?.focus();
                e.preventDefault();
              }}
            >
              {onRefresh ? (
                <button
                  type="button"
                  role="menuitem"
                  className="d4-menu-item"
                  disabled={isRefreshing}
                  autoFocus
                  onClick={run(onRefresh)}
                >
                  <IconRefresh aria-hidden />
                  <span>{isRefreshing ? "Sincronizando…" : "Atualizar fila"}</span>
                </button>
              ) : null}
              {onOpenPeriod ? (
                <button type="button" role="menuitem" className="d4-menu-item" onClick={run(onOpenPeriod)}>
                  <IconCalendar aria-hidden />
                  <span className="d4-menu-t">
                    <span>Período</span>
                    <span className="d4-menu-d">{periodActive ? "Filtro de período ativo" : "Última mensagem ou criação"}</span>
                  </span>
                </button>
              ) : null}
              <div className="d4-menu-sep" role="separator" />
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={!soundMuted}
                className="d4-menu-item"
                onClick={run(() => setSoundMuted(!soundMuted))}
              >
                {soundMuted ? <IconBellOff aria-hidden /> : <IconBell aria-hidden />}
                <span className="d4-menu-t">Notificações</span>
                {!soundMuted ? <IconCheck className="d4-own-ck" aria-hidden /> : null}
              </button>
              <button
                type="button"
                role="menuitemcheckbox"
                aria-checked={selectionMode}
                className="d4-menu-item"
                onClick={run(selectionMode ? onExitSelectionMode : onEnterSelectionMode)}
              >
                <IconSquareCheck aria-hidden />
                <span className="d4-menu-t">Seleção de múltiplas</span>
                {selectionMode ? <IconCheck className="d4-own-ck" aria-hidden /> : null}
              </button>
              {onHideHeader ? (
                <>
                  <div className="d4-menu-sep" role="separator" />
                  <button type="button" role="menuitem" className="d4-menu-item" onClick={run(onHideHeader)}>
                    <IconLayoutNavbarCollapse aria-hidden />
                    <span>Ocultar cabeçalho</span>
                  </button>
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
