"use client";

import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import {
  IconArrowsExchange,
  IconDots,
  IconDotsVertical,
  IconSearch,
  IconLink,
  IconStarFilled,
  IconUsersGroup,
  IconChevronRight,
  IconLoader2,
  IconRobot,
  IconUser,
  IconEye,
  IconEyeOff,
  IconMessagePlus,
} from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import {
  useAssignConversation,
} from "@/features/inbox-v2/hooks";
import { RequirePermission } from "@/components/auth/require-permission";
import { useExecuteDistribution } from "@/features/distribution/hooks";
import { applyDistributionToast } from "@/features/distribution/outcome-toast";
import { apiUrl } from "@/lib/api";
import { useHideChatEvents } from "@/components/crm/chat-timeline";

type AiHandoffDeal = {
  pipelineId?: string | null;
  stageId?: string | null;
  pipelineName?: string | null;
  stageName?: string | null;
};
import { useSendToChat } from "@/features/team-chat/send-to-chat-dialog";
import { messagesKey } from "@/features/inbox-v2/hooks/use-messages";
import type { MessagesResponse } from "@/features/inbox-v2/api/types";
import {
  DealOwnerScopeChoice,
  useCachedConversationDepartmentId,
  useDepartmentKeepsDealOwner,
} from "./deal-owner-scope-choice";

function attendanceNamesFromThread(
  data: MessagesResponse | undefined,
  assigneeName?: string | null,
): string[] {
  const names = new Set<string>();
  const assignee = assigneeName?.trim();
  if (assignee) names.add(assignee);
  for (const m of data?.messages ?? []) {
    if (m.direction !== "out") continue;
    if (m.authorType === "bot" || m.authorType === "system") continue;
    if (m.sender?.kind === "BOT" || m.sender?.kind === "SYSTEM" || m.sender?.kind === "CONTACT") {
      continue;
    }
    const name = (m.sender?.name || m.senderName || "").trim();
    if (!name || name === "Automação") continue;
    names.add(name);
  }
  return [...names];
}

interface ConversationActionsMenuProps {
  conversationId: string | null;
  /** Ticket sequencial — o link copiado usa `?c=<number>`, nunca o CUID. */
  conversationNumber?: number | null;
  contactId?: string | null;
  isResolved: boolean;
  disabled?: boolean;
  /** Handler opcional pra "Buscar na conversa". Quando ausente, mostra toast "em breve". */
  onSearchInConversation?: () => void;
  /** Abre o painel "Mensagens favoritas" (estrelas do agente logado). */
  onOpenFavorites?: () => void;
  dealId?: string | null;
  /**
   * Após "Distribuir p/ departamento", atualiza sticky/cache local com o
   * novo depto (e se exige tabulação) — senão Encerrar usa flag antigo.
   */
  onDepartmentChanged?: (dept: {
    id: string;
    name: string;
    requireTabulationOnClose: boolean;
  }) => void;
  assigneeName?: string | null;
  assigneeType?: string | null;
  /**
   * Contexto para a policy do agente (funil/etapa/aliases). Sem regex
   * de tenant no inbox.
   */
  aiHandoffContext?: {
    deals: AiHandoffDeal[];
    departmentName?: string | null;
  };
  /** Nova interface (D4): gatilho do cabeçalho (protótipo `conv-menu`) e menu `.d4-menu`. */
  variant?: "d4";
  /** D4: item "Transferir conversa" (sai do composer — decisão do dono). */
  onTransfer?: () => void;
  /** D4: rodapé do menu (assinatura do agente). */
  d4Footer?: ReactNode;
  /** D4: itens no topo do menu, vindos da página (ex.: Flow — "Ocultar eventos", "Conversas do contato").
   *  Recebe a função que fecha o menu. */
  d4Lead?: (close: () => void) => ReactNode;
}

export function ConversationActionsMenu({
  conversationId,
  conversationNumber,
  contactId,
  isResolved,
  disabled,
  onSearchInConversation,
  onOpenFavorites,
  dealId,
  onDepartmentChanged,
  assigneeName,
  assigneeType,
  aiHandoffContext,
  variant,
  onTransfer,
  d4Footer,
  d4Lead,
}: ConversationActionsMenuProps) {
  const d4 = variant === "d4";
  const menuItemProps = d4 ? ({ role: "menuitem" } as const) : {};
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  // "Transferir também o dono do negócio?" — vale para Assumir, Devolver à
  // IA e Distribuir p/ departamento. null = padrão do departamento atual.
  const [keepOwner, setKeepOwner] = useState<boolean | null>(null);
  const currentDepartmentId = useCachedConversationDepartmentId(
    open ? conversationId : null,
  );
  const deptKeepsOwner = useDepartmentKeepsDealOwner(currentDepartmentId, open);
  const keepDealOwner = keepOwner ?? deptKeepsOwner;
  const containerRef = useRef<HTMLDivElement>(null);
  const qc = useQueryClient();
  const { openShare } = useSendToChat();
  const { data: session } = useSession();
  const currentUserId =
    (session?.user as { id?: string } | undefined)?.id ?? null;
  const assign = useAssignConversation();
  const isAiAssignee = (assigneeType ?? "").toUpperCase() === "AI";
  const executeDist = useExecuteDistribution();
  const { hideEvents, toggleHideEvents } = useHideChatEvents();

  const departmentsQuery = useQuery({
    queryKey: ["inbox-distribute-departments"],
    queryFn: async (): Promise<
      Array<{ id: string; name: string; requireTabulationOnClose: boolean }>
    > => {
      const res = await fetch(apiUrl("/api/settings/departments"), {
        credentials: "include",
      });
      if (!res.ok) return [];
      const raw = (await res.json()) as unknown;
      const list = Array.isArray(raw)
        ? raw
        : Array.isArray((raw as { items?: unknown })?.items)
          ? (raw as { items: unknown[] }).items
          : [];
      return (
        list as Array<{
          id: string;
          name: string;
          requireTabulationOnClose?: boolean;
        }>
      ).map((d) => ({
        id: d.id,
        name: d.name,
        requireTabulationOnClose: !!d.requireTabulationOnClose,
      }));
    },
    enabled: open,
    staleTime: 120_000,
  });

  const aiAgentsQuery = useQuery({
    queryKey: ["inbox-ai-agents-active"],
    queryFn: async (): Promise<{ agents: Array<{ userId: string; name: string }> }> => {
      const res = await fetch(apiUrl("/api/ai-agents-v2"), { credentials: "include" });
      if (!res.ok) return { agents: [] };
      const raw = (await res.json()) as { agents?: unknown } | null;
      const list = Array.isArray(raw?.agents) ? (raw.agents as Array<{ userId?: string; name?: string; active?: boolean }>) : [];
      return {
        agents: list
          .filter((a) => a.active !== false && typeof a.userId === "string" && a.userId)
          .map((a) => ({ userId: a.userId as string, name: a.name ?? "Agente IA" })),
      };
    },
    enabled: open && !isAiAssignee,
    staleTime: 5 * 60_000,
  });

  useEffect(() => {
    if (!open) {
      setDeptMenuOpen(false);
      return;
    }
    function onClickOutside(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setDeptMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, [open]);

  // D4: foco no primeiro item ao abrir; setas/Home/End entre os itens; Esc
  // fecha e devolve o foco ao ⋯ (como o menu ⋯ da lista).
  useEffect(() => {
    if (!open || !d4) return;
    const first = menuRef.current?.querySelector<HTMLElement>(".d4-menu-item:not(:disabled)");
    first?.focus();
    function onKey(e: globalThis.KeyboardEvent) {
      if (e.key !== "Escape") return;
      e.preventDefault();
      setOpen(false);
      setDeptMenuOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, d4]);

  function onMenuKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (!d4) return;
    const items = Array.from(
      menuRef.current?.querySelectorAll<HTMLElement>(".d4-menu-item:not(:disabled)") ?? [],
    );
    if (items.length === 0) return;
    const i = items.indexOf(document.activeElement as HTMLElement);
    let next = -1;
    if (e.key === "ArrowDown") next = (i + 1) % items.length;
    else if (e.key === "ArrowUp") next = (i - 1 + items.length) % items.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = items.length - 1;
    if (next < 0) return;
    e.preventDefault();
    items[next].focus();
  }

  function handleSearch() {
    setOpen(false);
    if (onSearchInConversation) {
      onSearchInConversation();
    } else {
      toast.info("Busca dentro da conversa: em breve.");
    }
  }

  // Copia o link absoluto da conversa (?c=<number>) para compartilhar.
  async function handleCopyLink() {
    setOpen(false);
    if (conversationNumber == null) {
      toast.error("Número da conversa indisponível.");
      return;
    }
    const url = `${window.location.origin}/inbox?c=${conversationNumber}`;
    try {
      await navigator.clipboard.writeText(url);
      toast.success("Link da conversa copiado.");
    } catch {
      toast.error("Não foi possível copiar o link.");
    }
  }

  function handleSendToChat() {
    const shareId = conversationId ?? dealId;
    if (!shareId) {
      toast.error("Nada para enviar.");
      return;
    }
    setOpen(false);
    const thread = conversationId
      ? qc.getQueryData<MessagesResponse>(messagesKey(conversationId))
      : undefined;
    openShare({
      type: conversationId ? "conversation" : "deal",
      id: shareId,
      attendanceNames: attendanceNamesFromThread(thread, assigneeName),
    });
  }

  function handleDistributeToDepartment(dept: {
    id: string;
    name: string;
    requireTabulationOnClose: boolean;
  }) {
    if (!conversationId) return;
    executeDist.mutate(
      {
        conversationId,
        contactId: contactId ?? undefined,
        departmentIds: [dept.id],
        reassign: true,
        keepDealOwner,
      },
      {
        onSuccess: (result) => {
          setOpen(false);
          setDeptMenuOpen(false);
          onDepartmentChanged?.({
            id: dept.id,
            name: dept.name,
            requireTabulationOnClose: dept.requireTabulationOnClose,
          });
          applyDistributionToast(toast, result, dept.name);
        },
        onError: (err) => toast.error(err.message || "Erro ao distribuir."),
      },
    );
  }

  function handleAssume() {
    if (!conversationId || !currentUserId) {
      toast.error("Sessão inválida para assumir.");
      return;
    }
    assign.mutate(
      { conversationId, assignedToId: currentUserId, keepDealOwner },
      {
        onSuccess: () => {
          setOpen(false);
          toast.success("Você assumiu a conversa.");
        },
      },
    );
  }

  function handleReturnToAi() {
    if (!conversationId) return;
    const agent = aiAgentsQuery.data?.agents[0];
    if (!agent?.userId) {
      toast.error("Nenhum agente IA ativo encontrado.");
      return;
    }
    assign.mutate(
      { conversationId, assignedToId: agent.userId, keepDealOwner },
      {
        onSuccess: () => {
          setOpen(false);
          toast.success(`Devolvida à IA (${agent.name}).`);
        },
      },
    );
  }

  return (
    <div ref={containerRef} className="relative inline-flex items-center gap-1.5">
      {isAiAssignee && !d4 && (
        <span
          className="inline-flex items-center gap-1 rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
          title="Conversa atribuída a um agente de IA"
        >
          <IconRobot size={12} stroke={2} />
          IA
        </span>
      )}
      {d4 ? (
        <button
          ref={triggerRef}
          type="button"
          className="d4-btn d4-ix-tool"
          data-variant="icon"
          aria-label="Mais ações da conversa"
          title="Mais ações"
          aria-haspopup="menu"
          aria-expanded={open}
          disabled={disabled || !conversationId}
          onClick={() => setOpen((v) => !v)}
        >
          <IconDots aria-hidden="true" />
        </button>
      ) : (
      <ButtonGlass
        variant="glass"
        size="icon"
        title="Mais"
        disabled={disabled || !conversationId}
        onClick={() => setOpen((v) => !v)}
      >
        <IconDotsVertical size={18} />
      </ButtonGlass>
      )}

      {open && (
        // Dropdown limpo (fundo branco solido, sombra suave) para casar
        // com o padrao dos menus contextuais do CRM. Icones a esquerda,
        // labels a direita — legibilidade + affordance clara.
        <div
          ref={menuRef}
          {...(d4 ? { role: "menu", "aria-label": "Ações da conversa", onKeyDown: onMenuKeyDown } : {})}
          className={
            d4
              ? "d4-menu d4-ix-cmenu"
              : "absolute right-0 top-full z-30 mt-2 w-56 overflow-visible rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)] v2-dark:bg-[#1a1f2e]"
          }
        >
          {d4 && d4Lead ? d4Lead(() => setOpen(false)) : null}
          {!isResolved && (
            <DealOwnerScopeChoice
              keepDealOwner={keepDealOwner}
              onChange={setKeepOwner}
              className="border-b border-[var(--glass-border)] px-2 pb-2 pt-1.5"
            />
          )}
          {isAiAssignee ? (
            <button
              type="button"
              onClick={handleAssume}
              disabled={assign.isPending || !currentUserId}
              className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"}
              {...menuItemProps}
            >
              {assign.isPending ? (
                <IconLoader2
                  size={16}
                  className="shrink-0 animate-spin text-[var(--brand-primary)]"
                />
              ) : (
                <IconUser
                  size={16}
                  className="shrink-0 text-[var(--text-muted)]"
                  stroke={2}
                />
              )}
              <span>Assumir conversa</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleReturnToAi}
              disabled={
                assign.isPending ||
                aiAgentsQuery.isLoading ||
                !(
                  aiAgentsQuery.data &&
                  aiAgentsQuery.data.agents.length > 0
                )
              }
              className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"}
              {...menuItemProps}
            >
              {assign.isPending || aiAgentsQuery.isLoading ? (
                <IconLoader2
                  size={16}
                  className="shrink-0 animate-spin text-[var(--brand-primary)]"
                />
              ) : (
                <IconRobot
                  size={16}
                  className="shrink-0 text-[var(--text-muted)]"
                  stroke={2}
                />
              )}
              <span>Devolver à IA</span>
            </button>
          )}

          {d4 && onTransfer && !isResolved ? (
            <RequirePermission permission="conversation:transfer">
              <button
                type="button"
                className="d4-menu-item"
                role="menuitem"
                onClick={() => {
                  setOpen(false);
                  onTransfer();
                }}
              >
                <IconArrowsExchange size={16} stroke={2} />
                <span>Transferir conversa</span>
              </button>
            </RequirePermission>
          ) : null}
          <button
            type="button"
            onClick={handleSearch}
            className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"}
              {...menuItemProps}
          >
            <IconSearch size={16} className="shrink-0 text-[var(--text-muted)]" stroke={2} />
            <span>Buscar na conversa</span>
          </button>

          <button
            type="button"
            onClick={() => {
              toggleHideEvents();
              setOpen(false);
            }}
            className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"}
              {...menuItemProps}
          >
            {hideEvents ? (
              <IconEyeOff size={16} className="shrink-0 text-[var(--text-muted)]" stroke={2} />
            ) : (
              <IconEye size={16} className="shrink-0 text-[var(--text-muted)]" stroke={2} />
            )}
            <span>{hideEvents ? "Mostrar eventos" : "Ocultar eventos"}</span>
          </button>

          <button
            type="button"
            onClick={handleCopyLink}
            disabled={!conversationId}
            className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"}
              {...menuItemProps}
          >
            <IconLink size={16} className="shrink-0 text-[var(--text-muted)]" stroke={2} />
            <span>Copiar link da conversa</span>
          </button>

          <RequirePermission permission="team_chat:send">
            <button
              type="button"
              onClick={handleSendToChat}
              disabled={!conversationId && !dealId}
              className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"}
              {...menuItemProps}
            >
              <IconMessagePlus size={16} className="shrink-0 text-[var(--text-muted)]" stroke={2} />
              <span>Enviar para o Bwipo Chat</span>
            </button>
          </RequirePermission>

          {onOpenFavorites && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onOpenFavorites();
              }}
              className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"}
              {...menuItemProps}
            >
              <IconStarFilled size={16} className="shrink-0 text-amber-500" />
              <span>Mensagens favoritas</span>
            </button>
          )}

          {!isResolved && (
            <div className="relative">
              <button
                type="button"
                disabled={executeDist.isPending}
                onClick={() => setDeptMenuOpen((v) => !v)}
                className={d4 ? "d4-menu-item" : "flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"}
              {...menuItemProps}
              >
                {executeDist.isPending ? (
                  <IconLoader2
                    size={16}
                    className="shrink-0 animate-spin text-[var(--brand-primary)]"
                  />
                ) : (
                  <IconUsersGroup
                    size={16}
                    className="shrink-0 text-[var(--text-muted)]"
                    stroke={2}
                  />
                )}
                <span className="flex-1">Distribuir p/ departamento</span>
                <IconChevronRight size={14} className="shrink-0 text-[var(--text-muted)]" />
              </button>

              {deptMenuOpen && (
                <div
                  className={
                    d4
                      ? "d4-menu d4-ix-cmenu-sub"
                      : "absolute right-full top-0 z-40 mr-1 w-56 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)] v2-dark:bg-[#1a1f2e]"
                  }
                >
                  <p className={d4 ? "d4-pop-h" : "px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]"}>
                    Escolha o departamento
                  </p>
                  {departmentsQuery.isLoading ? (
                    <p className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
                      Carregando…
                    </p>
                  ) : (departmentsQuery.data ?? []).length === 0 ? (
                    <p className="px-3 py-2 text-[12px] text-[var(--text-muted)]">
                      Nenhum departamento cadastrado.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto">
                      {(departmentsQuery.data ?? []).map((d) => (
                        <button
                          key={d.id}
                          type="button"
                          disabled={executeDist.isPending}
                          onClick={() => handleDistributeToDepartment(d)}
                          {...menuItemProps}
                          className={
                            d4
                              ? "d4-menu-item"
                              : "flex w-full items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
                          }
                        >
                          <span className="truncate">{d.name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {d4 && d4Footer ? (
            <>
              <div className="d4-menu-sep" role="separator" />
              {d4Footer}
            </>
          ) : null}
        </div>
      )}
    </div>
  );
}
