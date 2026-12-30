"use client";

/*
 * Menu de ações ("...") + handler do botão "Ganhar" do header do
 * DealDetailPanel. PUT /api/deals/:id/status via useSetDealStatus.
 */

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  IconTrash,
  IconCircleX,
  IconCircleCheck,
  IconRefresh,
  IconCopy,
  IconExternalLink,
  IconArrowsSplit,
  IconTrophy,
  IconUser,
} from "@tabler/icons-react";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { D4DealViewMenuItems } from "@/components/crm/d4/d4-deal-view-menu";

import { LossReasonDialog } from "@/components/pipeline/loss-reason-dialog";
import { DuplicateDealDialog } from "@/features/pipeline-v2/extras/duplicate-deal-dialog";
import {
  useDeleteDeal,
  usePipelineLossReasons,
  useSetDealStatus,
} from "@/features/pipeline-v2/hooks";
import type { DealStatus, StatusFilter } from "@/features/pipeline-v2/api";

/** Exclusão de um negócio na nova interface: o que o servidor apaga e o que continua. */
const DELETE_DEAL_COPY = {
  title: "Excluir negócio?",
  confirm: "Excluir negócio",
  consequences: [
    "O histórico do negócio é apagado.",
    "Os produtos, as cotas, as tags e os campos preenchidos do negócio também são apagados.",
  ],
  kept: "O contato e as conversas continuam. As notas e as tarefas também, mas sem negócio.",
};

interface DealActionsMenuProps {
  dealId: string | null;
  currentStatus: DealStatus | string;
  pipelineId: string | null;
  statusFilter?: StatusFilter;
  trigger: React.ReactNode;
  /** Notifica o caller para fechar o detail panel apos exclusao. */
  onDeleted?: () => void;
  /**
   * Nova interface (D4): menu "Mais ações" com o visual do protótipo e os
   * itens na ordem da matriz de ações (d4-canonicos.html): Abrir negócio,
   * ganho, perdido, reabrir, duplicar e, por último, excluir.
   */
  variant?: "glass" | "d4";
  /** Item "Abrir negócio" (D4). Sem ele, o item não aparece. */
  onOpen?: () => void;
  /** Item "Mover de etapa" (D4, card do Kanban). Sem ele, o item não aparece. */
  onMoveStage?: () => void;
  /** Item "Trocar responsável" (D4, card do Kanban). Sem ele, o item não aparece. */
  onChangeOwner?: () => void;
  /** Nome acessível do botão (K15: "Mais ações de Implantação CRM"). */
  ariaLabel?: string;
  /** Resumo do negócio no topo de "Marcar como perdido" (nova interface). */
  lossSummary?: { title: string; subtitle?: string; value?: string } | null;
}

export function DealActionsMenu({
  dealId,
  currentStatus,
  pipelineId,
  statusFilter = "OPEN",
  trigger,
  onDeleted,
  variant = "glass",
  onOpen,
  onMoveStage,
  onChangeOwner,
  ariaLabel,
  lossSummary,
}: DealActionsMenuProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [lostDialogOpen, setLostDialogOpen] = useState(false);
  const [duplicateOpen, setDuplicateOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [dropdownPos, setDropdownPos] = useState<{ top: number; right: number; left: number | null } | null>(null);

  const setStatus = useSetDealStatus(pipelineId, statusFilter);
  const deleteDealMut = useDeleteDeal(pipelineId, statusFilter);
  const { confirm, dialog } = useConfirm();

  // Só com o menu (ou o diálogo de perda) aberto: no mount do painel o
  // GET /loss-reasons saía em toda abertura de negócio, sem uso.
  const lossQuery = usePipelineLossReasons(pipelineId, {
    enabled: open || lostDialogOpen,
  });
  const lossMeta = lossQuery.data;
  const lossReasonsActive = Boolean(lossMeta?.lossReasonRequired);
  // Sem a resposta ainda, "perdido" esperaria a tabulação errada.
  const lossMetaLoading = !!pipelineId && lossQuery.isLoading;

  useEffect(() => {
    if (!open) return;
    // Calcula posição fixed a partir do trigger para escapar de overflow:hidden
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      // D4 (protótipo): o menu abre a partir da borda esquerda do botão; perto
      // da borda direita da tela, alinha pela direita para não sair dela.
      const fitsLeft = rect.left + 248 <= window.innerWidth - 8;
      setDropdownPos({
        top: rect.bottom + 6,
        right: window.innerWidth - rect.right,
        left: variant === "d4" && fitsLeft ? rect.left : null,
      });
    }
    function onClickOutside(e: MouseEvent) {
      const target = e.target as Node;
      // O dropdown é renderizado via portal em document.body (fora do
      // containerRef), então precisa ser checado à parte — senão um clique
      // num item do menu conta como "fora", fecha o menu no mousedown e o
      // onClick do botão nunca dispara (ex.: "Excluir negócio" sem efeito).
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        !(dropdownRef.current && dropdownRef.current.contains(target))
      ) {
        setOpen(false);
      }
    }
    // Esc fecha e devolve o foco ao botão (teclado, definição de pronto D4).
    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      // Marca como tratado: o painel do negócio (que também fecha com Esc)
      // ignora este Esc — cada Esc fecha só a camada de cima.
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, variant]);

  function askDelete() {
    if (!dealId) return;
    const d4 = variant === "d4";
    const name = lossSummary?.title?.trim();
    if (d4) {
      // O menu fecha antes da janela (protótipo); cancelar devolve o foco ao ⋯.
      setOpen(false);
      triggerRef.current?.focus();
    }
    // A clássica mantém a janela de antes; o texto novo é só da nova interface.
    void confirm(
      d4
        ? {
            title: DELETE_DEAL_COPY.title,
            description: name
              ? `Você está prestes a excluir ${name}. Não dá para desfazer.`
              : "Você está prestes a excluir este negócio. Não dá para desfazer.",
            consequences: DELETE_DEAL_COPY.consequences,
            extra: <p className="d4-meta">{DELETE_DEAL_COPY.kept}</p>,
            confirmLabel: DELETE_DEAL_COPY.confirm,
            destructive: true,
          }
        : {
            title: "Excluir negócio?",
            description: "Esta ação não pode ser desfeita.",
            confirmLabel: "Excluir",
            destructive: true,
          },
    ).then((ok) => {
      if (!ok) return;
      deleteDealMut.mutate(
        { dealId },
        {
          onSuccess: () => {
            setOpen(false);
            onDeleted?.();
          },
        },
      );
    });
  }

  function askLost() {
    setOpen(false);
    if (lossReasonsActive) setLostDialogOpen(true);
    else apply("LOST");
  }

  function apply(status: DealStatus, lostReason?: string) {
    if (!dealId) return;
    setStatus.mutate(
      { dealId, status, lostReason },
      { onSuccess: () => setOpen(false) },
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex">
      <button
        ref={triggerRef}
        type="button"
        disabled={!dealId}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        {trigger}
      </button>

      {variant === "d4" && open && dropdownPos && typeof document !== "undefined" && createPortal(
        <div
          ref={dropdownRef}
          className="d4-menu"
          style={{
            position: "fixed",
            top: dropdownPos.top,
            ...(dropdownPos.left != null ? { left: dropdownPos.left } : { right: dropdownPos.right }),
            zIndex: "var(--z-popover)",
          }}
          role="menu"
          aria-label={ariaLabel ?? "Mais ações"}
        >
          {onOpen ? (
            <button type="button" role="menuitem" className="d4-menu-item" onClick={() => { setOpen(false); onOpen(); }}>
              <IconExternalLink aria-hidden />
              <span>Abrir negócio</span>
            </button>
          ) : null}
          {/* Ordem do protótipo (dealMenu): mover e responsável; ganho/perdido
              (ou reabrir, se fechado); duplicar; excluir. */}
          {onMoveStage ? (
            <button type="button" role="menuitem" className="d4-menu-item" onClick={() => { setOpen(false); onMoveStage(); }}>
              <IconArrowsSplit aria-hidden />
              <span className="d4-menu-t">
                <span>Mover de etapa</span>
                <span className="d4-menu-d">Escolher outra etapa do funil</span>
              </span>
            </button>
          ) : null}
          {onChangeOwner ? (
            <button type="button" role="menuitem" className="d4-menu-item" onClick={() => { setOpen(false); onChangeOwner(); }}>
              <IconUser aria-hidden />
              <span>Trocar responsável</span>
            </button>
          ) : null}
          {onOpen || onMoveStage || onChangeOwner ? <div className="d4-menu-sep" role="separator" /> : null}
          {currentStatus === "OPEN" ? (
            <>
              <button type="button" role="menuitem" className="d4-menu-item" disabled={setStatus.isPending} onClick={() => apply("WON")}>
                <IconTrophy aria-hidden />
                <span>Marcar como ganho</span>
              </button>
              <button type="button" role="menuitem" className="d4-menu-item" disabled={setStatus.isPending || lossMetaLoading} onClick={askLost}>
                <IconCircleX aria-hidden />
                <span>Marcar como perdido</span>
              </button>
            </>
          ) : (
            <button type="button" role="menuitem" className="d4-menu-item" disabled={setStatus.isPending} onClick={() => apply("OPEN")}>
              <IconRefresh aria-hidden />
              <span>Reabrir negócio</span>
            </button>
          )}
          <button
            type="button"
            role="menuitem"
            className="d4-menu-item"
            disabled={!dealId}
            onClick={() => { setOpen(false); setDuplicateOpen(true); }}
          >
            <IconCopy aria-hidden />
            <span>Duplicar negócio</span>
          </button>
          {/* Só no ⋯ da ficha do negócio: visão e recolher. */}
          <D4DealViewMenuItems onDone={() => { setOpen(false); triggerRef.current?.focus(); }} />
          <div className="d4-menu-sep" role="separator" />
          <button
            type="button"
            role="menuitem"
            className="d4-menu-item"
            data-tone="danger"
            disabled={!dealId || deleteDealMut.isPending}
            onClick={askDelete}
          >
            <IconTrash aria-hidden />
            <span>Excluir negócio</span>
          </button>
        </div>,
        document.body,
      )}

      {variant !== "d4" && open && dropdownPos && typeof document !== "undefined" && createPortal(
        <div
          ref={dropdownRef}
          className="w-56 overflow-hidden rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-white py-1.5 shadow-[0_8px_32px_rgba(15,20,40,0.18)]"
          style={{ position: "fixed", top: dropdownPos.top, right: dropdownPos.right, zIndex: "var(--z-popover)" }}
          role="menu"
        >
          {/* Status group */}
          <div className="px-3 pb-1 pt-0.5">
            <span className="font-display text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">
              Alterar status
            </span>
          </div>

          {currentStatus !== "LOST" && (
            <button
              type="button"
              disabled={setStatus.isPending || lossMetaLoading}
              onClick={() => {
                setOpen(false);
                if (lossReasonsActive) setLostDialogOpen(true);
                else apply("LOST");
              }}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-red-50 disabled:opacity-50"
            >
              <IconCircleX size={15} strokeWidth={2} />
              Marcar como perdido
            </button>
          )}
          {currentStatus !== "WON" && (
            <button
              type="button"
              disabled={setStatus.isPending}
              onClick={() => apply("WON")}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[13px] font-semibold text-[#16a34a] transition-colors hover:bg-green-50 disabled:opacity-50"
            >
              <IconCircleCheck size={15} strokeWidth={2} />
              Marcar como ganho
            </button>
          )}
          {currentStatus !== "OPEN" && (
            <button
              type="button"
              disabled={setStatus.isPending}
              onClick={() => apply("OPEN")}
              className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[13px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] disabled:opacity-50"
            >
              <IconRefresh size={15} strokeWidth={2} />
              Reabrir negócio
            </button>
          )}

          <button
            type="button"
            disabled={!dealId}
            onClick={() => {
              setOpen(false);
              setDuplicateOpen(true);
            }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[13px] font-semibold text-[var(--text-secondary)] transition-colors hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)] disabled:opacity-50"
          >
            <IconCopy size={15} strokeWidth={2} />
            Duplicar negócio
          </button>

          {/* Separator */}
          <div className="mx-3 my-1.5 h-px bg-slate-100" />

          {/* Danger zone */}
          <button
            type="button"
            disabled={!dealId || deleteDealMut.isPending}
            onClick={async () => {
              if (!dealId) return;
              const ok = await confirm({
                title: "Excluir negócio?",
                description: "Esta ação não pode ser desfeita.",
                confirmLabel: "Excluir",
                destructive: true,
              });
              if (!ok) return;
              deleteDealMut.mutate(
                { dealId },
                {
                  onSuccess: () => {
                    setOpen(false);
                    onDeleted?.();
                  },
                },
              );
            }}
            className="flex w-full items-center gap-2.5 px-3 py-2 text-left font-display text-[13px] font-semibold text-[#dc2626] transition-colors hover:bg-red-50 disabled:opacity-60"
          >
            <IconTrash size={14} strokeWidth={2} />
            Excluir negócio
          </button>
        </div>,
        document.body,
      )}

      {dialog}

      {/* Tabulação do motivo da perda (catálogo + "Outro") */}
      <DuplicateDealDialog
        open={duplicateOpen}
        onOpenChange={setDuplicateOpen}
        dealId={dealId}
      />
      <LossReasonDialog
        open={lostDialogOpen}
        onOpenChange={setLostDialogOpen}
        pipelineId={pipelineId}
        isPending={setStatus.isPending}
        summary={lossSummary}
        onConfirm={(reason) => {
          apply("LOST", reason);
          setLostDialogOpen(false);
        }}
      />
    </div>
  );
}

interface DealDeleteButtonProps {
  dealId: string | null;
  pipelineId: string | null;
  statusFilter?: StatusFilter;
  /** Notifica o caller para fechar o detail panel apos exclusao. */
  onDeleted?: () => void;
  trigger: React.ReactNode;
}

/**
 * Botão dedicado "Excluir negócio" do header — atalho direto (sem
 * abrir o menu "..."). Reusa useDeleteDeal e pede confirmação.
 */
export function DealDeleteButton({
  dealId,
  pipelineId,
  statusFilter = "OPEN",
  onDeleted,
  trigger,
}: DealDeleteButtonProps) {
  const deleteDealMut = useDeleteDeal(pipelineId, statusFilter);
  const { confirm, dialog } = useConfirm();

  async function handleClick() {
    if (!dealId) return;
    const ok = await confirm({
      title: "Excluir negócio?",
      description: "Esta ação não pode ser desfeita.",
      confirmLabel: "Excluir",
      destructive: true,
    });
    if (!ok) return;
    deleteDealMut.mutate(
      { dealId },
      { onSuccess: () => onDeleted?.() },
    );
  }

  return (
    <>
      <TooltipGlass label="Excluir negócio" side="bottom">
        <button
          type="button"
          disabled={!dealId || deleteDealMut.isPending}
          onClick={handleClick}
          className="inline-flex disabled:opacity-60"
          aria-label="Excluir negócio"
        >
          {trigger}
        </button>
      </TooltipGlass>
      {dialog}
    </>
  );
}

interface WinButtonProps {
  dealId: string | null;
  currentStatus: DealStatus | string;
  pipelineId: string | null;
  statusFilter?: StatusFilter;
  trigger: React.ReactNode;
}

/** Botão dedicado "Ganhar" do header — sem dropdown. */
export function WinButton({
  dealId,
  currentStatus,
  pipelineId,
  statusFilter = "OPEN",
  trigger,
}: WinButtonProps) {
  const setStatus = useSetDealStatus(pipelineId, statusFilter);

  const isWon = currentStatus === "WON";

  function handleClick() {
    if (!dealId) return;
    setStatus.mutate({
      dealId,
      status: isWon ? "OPEN" : "WON",
    });
  }

  return (
    <TooltipGlass label={isWon ? "Reabrir negócio" : "Marcar como ganho"} side="top">
      <button
        type="button"
        disabled={!dealId || setStatus.isPending}
        onClick={handleClick}
        className="inline-flex"
      >
        {trigger}
      </button>
    </TooltipGlass>
  );
}
