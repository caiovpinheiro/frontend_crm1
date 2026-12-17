"use client";

/*
 * TransferPopover (Inbox v2)
 *
 * Permite ao operador TRANSFERIR a conversa para um AGENTE e/ou um
 * DEPARTAMENTO. No composer usa `variant="composer"` (ícone colorido à
 * esquerda das tabs); no header legado usa o botão glass.
 *
 * Ao escolher um departamento, o backend define `conversation.departmentId`
 * e aciona a Distribuição Inteligente escopada a esse departamento.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { IconArrowsExchange, IconCheck, IconSearch } from "@tabler/icons-react";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

import { ButtonGlass } from "@/components/crm/button-glass";
import { TooltipGlass } from "@/components/crm/tooltip-glass";
import {
  SystemPresenceIndicator,
  sortByPresence,
} from "@/components/crm/system-presence-indicator";
import { useTeamUsers, useTransferConversation } from "@/features/inbox-v2/hooks";
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";

import { DealOwnerScopeChoice } from "./deal-owner-scope-choice";

interface TransferPopoverProps {
  conversationId: string | null;
  currentAssigneeId?: string | null;
  currentDepartmentId?: string | null;
  disabled?: boolean;
  /**
   * `header` — botão glass do header (legado).
   * `composer` — ícone colorido no padrão Encerrar/Reabrir (barra do composer).
   */
  variant?: "header" | "composer";
  /**
   * Nova interface (D4): sem gatilho próprio — abre quando `openRequest`
   * muda (item "Transferir conversa" do ⋯ do cabeçalho).
   */
  hideTrigger?: boolean;
  openRequest?: number;
}

export function TransferPopover({
  conversationId,
  currentAssigneeId,
  currentDepartmentId,
  disabled,
  variant = "header",
  hideTrigger = false,
  openRequest = 0,
}: TransferPopoverProps) {
  const d4 = useUiD4Active();
  const [open, setOpen] = useState(false);
  // Pedido de abertura vindo de fora (⋯ do cabeçalho na D4): ajusta no
  // render, sem efeito (padrão do React para "mudou a prop").
  const [seenRequest, setSeenRequest] = useState(openRequest);
  if (openRequest !== seenRequest) {
    setSeenRequest(openRequest);
    if (openRequest > 0) setOpen(true);
  }
  const [agentId, setAgentId] = useState<string | null>(null);
  const [deptId, setDeptId] = useState<string | null>(null);
  // "Manter dono do negócio": null = segue o departamento (destino ou atual).
  const [keepOwner, setKeepOwner] = useState<boolean | null>(null);
  const [agentFilter, setAgentFilter] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  const { data: users = [], isLoading: loadingUsers } = useTeamUsers(open);
  const { data: departments = [], isLoading: loadingDepts } = useDepartments(open);
  const transfer = useTransferConversation();

  // Reseta a seleção sempre que abre.
  useEffect(() => {
    if (!open) return;
    setAgentId(null);
    setDeptId(null);
    setKeepOwner(null);
    setAgentFilter("");
  }, [open]);

  const ruleDeptId = deptId ?? currentDepartmentId ?? null;
  const deptKeepsOwner =
    departments.find((d) => d.id === ruleDeptId)?.keepDealOwner === true;
  const keepOwnerChecked = keepOwner ?? deptKeepsOwner;

  useEffect(() => {
    if (!open) return;
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  const filteredUsers = useMemo(() => {
    const q = agentFilter.trim().toLowerCase();
    const filtered = users.filter((u) =>
      (u.name ?? u.email ?? "").toLowerCase().includes(q),
    );
    // Online no sistema aparece primeiro — offline continua selecionável.
    return sortByPresence(filtered);
  }, [users, agentFilter]);

  const canConfirm =
    !!conversationId &&
    (agentId !== null || deptId !== null) &&
    !transfer.isPending;

  function handleConfirm() {
    if (!conversationId || (agentId === null && deptId === null)) return;
    transfer.mutate(
      {
        conversationId,
        ...(agentId !== null ? { assignedToId: agentId } : {}),
        ...(deptId !== null ? { departmentId: deptId } : {}),
        // Resposta explícita da pergunta (padrão = regra do departamento).
        keepDealOwner: keepOwnerChecked,
      },
      { onSuccess: () => setOpen(false) },
    );
  }

  const isComposer = variant === "composer";

  return (
    <div ref={containerRef} className="relative inline-flex shrink-0">
      {hideTrigger ? null : isComposer ? (
        <TooltipGlass label="Transferir conversa" side="top">
          <button
            type="button"
            aria-label="Transferir conversa"
            disabled={disabled || !conversationId}
            onClick={() => setOpen((v) => !v)}
            className="inline-flex size-8 items-center justify-center rounded-full bg-cyan-500 text-white shadow-[0_2px_8px_rgba(6,182,212,0.35)] transition-all hover:bg-cyan-600 disabled:opacity-50"
          >
            <IconArrowsExchange size={15} stroke={2.2} />
          </button>
        </TooltipGlass>
      ) : (
        <TooltipGlass label="Transferir conversa" side="top">
          <span className="inline-flex">
            <ButtonGlass
              variant="glass"
              size="icon"
              disabled={disabled || !conversationId}
              onClick={() => setOpen((v) => !v)}
            >
              <IconArrowsExchange size={18} />
            </ButtonGlass>
          </span>
        </TooltipGlass>
      )}

      {open && (
        <div
          role={d4 ? "dialog" : undefined}
          aria-label={d4 ? "Transferir conversa" : undefined}
          onKeyDown={
            d4
              ? (e) => {
                  if (e.key === "Escape") {
                    e.stopPropagation();
                    // Aberto pelo ⋯ do cabeçalho (sem gatilho próprio): o foco volta ao ⋯.
                    const back = e.currentTarget
                      .closest(".d4-ix-acts")
                      ?.querySelector<HTMLElement>('[aria-haspopup="menu"]');
                    setOpen(false);
                    back?.focus();
                  }
                }
              : undefined
          }
          className={
            d4
              ? "d4-menu d4-xfer"
              : isComposer
              ? "absolute left-0 bottom-full z-30 mb-2 w-72 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12)] v2-dark:bg-[#1a1f2e]"
              : "absolute right-0 top-full z-30 mt-2 w-72 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white shadow-[0_12px_32px_rgba(15,23,42,0.12)] v2-dark:bg-[#1a1f2e]"
          }
        >
          <div className={d4 ? "d4-xfer-h" : "border-b border-[var(--glass-border)] px-3 py-2.5"}>
            <p className={d4 ? "d4-pop-h" : "text-[13px] font-semibold text-[var(--text-primary)]"}>
              Transferir conversa
            </p>
            <p className={d4 ? "d4-xfer-sub" : "mt-0.5 text-[11px] text-[var(--text-muted)]"}>
              Escolha um agente e/ou um departamento.
            </p>
          </div>

          {/* Agente */}
          <div className={d4 ? "d4-xfer-sec" : "px-3 pt-2.5"}>
            <p className={d4 ? "d4-xfer-l" : "mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]"}>
              Agente
            </p>
            {d4 ? (
              <label className="d4-search d4-own-q">
                <IconSearch aria-hidden />
                <input
                  autoFocus
                  type="search"
                  value={agentFilter}
                  onChange={(e) => setAgentFilter(e.target.value)}
                  placeholder="Buscar pessoa…"
                  aria-label="Buscar pessoa"
                />
              </label>
            ) : (
            <input
              type="text"
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              placeholder="Buscar pessoa…"
              className="mb-1.5 w-full rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]/40"
            />
            )}
            <ul className={d4 ? "d4-xfer-list" : "max-h-32 overflow-y-auto"}>
              {loadingUsers && (
                <li className={d4 ? "d4-own-empty" : "px-2 py-1.5 text-[12px] text-[var(--text-muted)]"}>
                  Carregando…
                </li>
              )}
              {!loadingUsers && filteredUsers.length === 0 && (
                <li className={d4 ? "d4-own-empty" : "px-2 py-1.5 text-[12px] text-[var(--text-muted)]"}>
                  Ninguém encontrado.
                </li>
              )}
              {filteredUsers.map((u) => {
                const isSelected = agentId === u.id;
                const isCurrent = currentAssigneeId === u.id;
                return (
                  <li key={u.id}>
                    <button
                      type="button"
                      onClick={() =>
                        setAgentId((prev) => (prev === u.id ? null : u.id))
                      }
                      {...(d4 ? { "aria-pressed": isSelected } : {})}
                      className={d4 ? "d4-menu-item" : `flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-[var(--glass-bg-overlay)] ${
                        isSelected
                          ? "bg-[var(--color-enterprise-bg)] font-semibold text-[var(--brand-primary)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-1.5">
                        <SystemPresenceIndicator
                          systemOnline={u.systemOnline}
                          lastSeenAt={u.lastSeenAt}
                        />
                        <span className="truncate">
                          {u.name ?? u.email ?? "—"}
                          {isCurrent && (
                            <span className="ml-1 text-[11px] text-[var(--text-muted)]">
                              (atual)
                            </span>
                          )}
                        </span>
                      </span>
                      {isSelected && (
                        <IconCheck
                          size={14}
                          aria-hidden
                          className={d4 ? "d4-own-ck" : "shrink-0 text-[var(--brand-primary)]"}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Departamento */}
          <div className={d4 ? "d4-xfer-sec" : "px-3 pb-2 pt-2.5"}>
            <p className={d4 ? "d4-xfer-l" : "mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-muted)]"}>
              Departamento
            </p>
            <ul className={d4 ? "d4-xfer-list" : "max-h-32 overflow-y-auto"}>
              {loadingDepts && (
                <li className={d4 ? "d4-own-empty" : "px-2 py-1.5 text-[12px] text-[var(--text-muted)]"}>
                  Carregando…
                </li>
              )}
              {!loadingDepts && departments.length === 0 && (
                <li className={d4 ? "d4-own-empty" : "px-2 py-1.5 text-[12px] text-[var(--text-muted)]"}>
                  Nenhum departamento.
                </li>
              )}
              {departments.map((d) => {
                const isSelected = deptId === d.id;
                const isCurrent = currentDepartmentId === d.id;
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setDeptId((prev) => (prev === d.id ? null : d.id));
                        // Novo destino: a pergunta volta ao padrão dele.
                        setKeepOwner(null);
                      }}
                      {...(d4 ? { "aria-pressed": isSelected } : {})}
                      className={d4 ? "d4-menu-item" : `flex w-full items-center justify-between gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-[var(--glass-bg-overlay)] ${
                        isSelected
                          ? "bg-[var(--color-enterprise-bg)] font-semibold text-[var(--brand-primary)]"
                          : "text-[var(--text-primary)]"
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          aria-hidden
                          className="size-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: d.color || "var(--text-muted)" }}
                        />
                        <span className="truncate">
                          {d.name}
                          {isCurrent && (
                            <span className="ml-1 text-[11px] text-[var(--text-muted)]">
                              (atual)
                            </span>
                          )}
                        </span>
                      </span>
                      {isSelected && (
                        <IconCheck
                          size={14}
                          aria-hidden
                          className={d4 ? "d4-own-ck" : "shrink-0 text-[var(--brand-primary)]"}
                        />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <DealOwnerScopeChoice
            keepDealOwner={keepOwnerChecked}
            onChange={setKeepOwner}
            className={d4 ? "d4-xfer-scope" : "border-t border-[var(--glass-border)] px-3 py-2.5"}
          />

          {d4 ? (
            <div className="d4-xfer-foot">
              <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setOpen(false)}>
                Cancelar
              </button>
              <button type="button" className="d4-btn d4-btn-primary" disabled={!canConfirm} onClick={handleConfirm}>
                {transfer.isPending ? "Transferindo…" : "Transferir"}
              </button>
            </div>
          ) : (
          <div className="flex items-center justify-end gap-2 border-t border-[var(--glass-border)] px-3 py-2.5">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-[var(--radius-md)] px-3 py-1.5 text-[12.5px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
            >
              Cancelar
            </button>
            <ButtonGlass
              variant="primary"
              size="sm"
              disabled={!canConfirm}
              onClick={handleConfirm}
            >
              {transfer.isPending ? "Transferindo…" : "Transferir"}
            </ButtonGlass>
          </div>
          )}
        </div>
      )}
    </div>
  );
}
