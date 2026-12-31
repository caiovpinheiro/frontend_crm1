"use client";

import { useEffect, useRef, useState, type ReactNode, type KeyboardEvent } from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { toast } from "sonner";

import {
  IconArrowsExchange,
  IconCircleCheck,
  IconCornerUpLeft,
  IconDots,
  IconDotsVertical,
  IconSearch,
  IconLink,
  IconStar,
  IconStarFilled,
  IconUsers,
  IconUsersGroup,
  IconChevronLeft,
  IconChevronRight,
  IconLoader2,
  IconRobot,
  IconUser,
  IconEye,
  IconEyeOff,
  IconMessage2,
  IconMessagePlus,
} from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import { D4MenuLayer } from "@/components/crm/d4/d4-menu";
import {
  useAssignConversation,
} from "@/features/inbox-v2/hooks";
import { RequirePermission } from "@/components/auth/require-permission";
import { useExecuteDistribution } from "@/features/distribution/hooks";
import { applyDistributionToast } from "@/features/distribution/outcome-toast";
import { useMediaQuery } from "@/hooks/use-media-query";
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
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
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

/**
 * "Assumir conversa": passa para quem está usando a conversa que está com a IA. Uma função só para o
 * item do ⋯ e para o botão do cabeçalho da nova interface.
 */
function useAssumeConversation(
  conversationId: string | null,
  assigneeType: string | null | undefined,
  assign: ReturnType<typeof useAssignConversation>,
) {
  const { data: session } = useSession();
  const currentUserId = (session?.user as { id?: string } | undefined)?.id ?? null;
  return {
    currentUserId,
    isAiAssignee: (assigneeType ?? "").toUpperCase() === "AI",
    assume: (keepDealOwner: boolean, onDone?: () => void) => {
      if (!conversationId || !currentUserId) {
        toast.error("Sessão inválida para assumir.");
        return;
      }
      assign.mutate(
        { conversationId, assignedToId: currentUserId, keepDealOwner },
        {
          onSuccess: () => {
            onDone?.();
            toast.success("Você assumiu a conversa.");
          },
        },
      );
    },
  };
}

/**
 * Nova interface (protótipo `ix-take`): "Assumir atendimento" no cabeçalho, atalho para "Assumir conversa"
 * do ⋯. Aparece quando o item aparece (conversa com a IA) e desliga quando ele desliga. O dono do negócio
 * segue o padrão do departamento, como no menu; escolher outro é no ⋯.
 */
export function AssumeConversationButtonD4({
  conversationId,
  assigneeType,
}: {
  conversationId: string | null;
  assigneeType?: string | null;
}) {
  const assign = useAssignConversation();
  const { isAiAssignee, currentUserId, assume } = useAssumeConversation(conversationId, assigneeType, assign);
  const departmentId = useCachedConversationDepartmentId(isAiAssignee ? conversationId : null);
  // Sem a regra do departamento ainda, o dono do negócio poderia mudar sem querer: espera a lista (a mesma do ⋯).
  const departments = useDepartments(isAiAssignee && !!departmentId);
  const keepDealOwner = useDepartmentKeepsDealOwner(departmentId, isAiAssignee && !!departmentId);
  if (!isAiAssignee || !conversationId) return null;
  return (
    <button
      type="button"
      className="d4-btn d4-btn-primary d4-ix-take"
      aria-label="Assumir atendimento"
      title="Assumir atendimento (a Bwipo IA está atendendo)"
      aria-busy={assign.isPending || undefined}
      disabled={assign.isPending || !currentUserId || (!!departmentId && departments.isLoading)}
      onClick={() => assume(keepDealOwner)}
    >
      {assign.isPending ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconUser aria-hidden />}
      <span>Assumir atendimento</span>
    </button>
  );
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
  /** D4: item "Encerrar conversa" / "Reabrir conversa": o mesmo fluxo do botão do cabeçalho. */
  onToggleResolve?: () => void;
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
  onToggleResolve,
  d4Footer,
  d4Lead,
}: ConversationActionsMenuProps) {
  const d4 = variant === "d4";
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [deptMenuOpen, setDeptMenuOpen] = useState(false);
  const deptItemRef = useRef<HTMLButtonElement>(null);
  /** D4: no celular os departamentos são a 2ª página da mesma folha; no computador, um submenu ao lado. */
  const phone = useMediaQuery("(max-width: 760px)");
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
  const assign = useAssignConversation();
  const { currentUserId, isAiAssignee, assume } = useAssumeConversation(conversationId, assigneeType, assign);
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
    // Na D4, Esc e clique fora são da camada (`D4Layer`): o menu mora fora deste container.
    if (d4) return;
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
  }, [open, d4]);

  // D4: setas/Home/End entre os itens. Foco no primeiro item, Esc e foco de volta no ⋯ vêm da `D4Layer`.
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
    assume(keepDealOwner, () => setOpen(false));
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

  /** D4: a lista de departamentos (submenu no computador, página da folha no celular). */
  const departmentItems = departmentsQuery.isLoading ? (
    <p className="d4-own-empty" role="presentation">Carregando…</p>
  ) : (departmentsQuery.data ?? []).length === 0 ? (
    <p className="d4-own-empty" role="presentation">Nenhum departamento cadastrado.</p>
  ) : (
    (departmentsQuery.data ?? []).map((d) => (
      <button
        key={d.id}
        type="button"
        role="menuitem"
        className="d4-menu-item"
        disabled={executeDist.isPending}
        onClick={() => handleDistributeToDepartment(d)}
      >
        <span className="d4-menu-l">{d.name}</span>
      </button>
    ))
  );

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
        <D4Tip>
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
        </D4Tip>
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

      {d4 ? (
        // Ordem do protótipo (`conv-menu`): encerrar; eventos, link, Bwipo Chat, favoritas, departamento
        // e IA. Depois, o que só o CRM tem: transferir, buscar, a regra do dono do negócio e a assinatura.
        <D4Layer
          open={open}
          onClose={() => setOpen(false)}
          anchor={triggerRef}
          align="end"
          role="dialog"
          aria-label="Ações da conversa"
          className="d4-menu"
        >
          {phone && deptMenuOpen ? (
            <div role="menu" aria-label="Escolha o departamento">
              <button type="button" role="menuitem" className="d4-menu-item d4-menu-back" onClick={() => setDeptMenuOpen(false)}>
                <IconChevronLeft aria-hidden />
                <span className="d4-menu-l">Distribuir para departamento</span>
              </button>
              {departmentItems}
            </div>
          ) : (
          <>
          <div ref={menuRef} role="menu" aria-label="Ações da conversa" onKeyDown={onMenuKeyDown}>
            {onToggleResolve ? (
              <RequirePermission permission="conversation:resolve">
                <button
                  type="button"
                  role="menuitem"
                  className="d4-menu-item"
                  onClick={() => {
                    setOpen(false);
                    onToggleResolve();
                  }}
                >
                  {isResolved ? <IconCornerUpLeft aria-hidden /> : <IconCircleCheck aria-hidden />}
                  <span>{isResolved ? "Reabrir conversa" : "Encerrar conversa"}</span>
                </button>
                <div className="d4-menu-sep" role="separator" />
              </RequirePermission>
            ) : null}
            {d4Lead ? d4Lead(() => setOpen(false)) : null}
            <button
              type="button"
              role="menuitem"
              className="d4-menu-item"
              onClick={() => {
                toggleHideEvents();
                setOpen(false);
              }}
            >
              {hideEvents ? <IconEye aria-hidden /> : <IconEyeOff aria-hidden />}
              <span className="d4-menu-t">
                <span>{hideEvents ? "Mostrar eventos" : "Ocultar eventos"}</span>
                <span className="d4-menu-d">
                  {hideEvents ? "Volta a mostrar atribuições, tags e status" : "Deixa só mensagens e notas"}
                </span>
              </span>
            </button>
            <button type="button" role="menuitem" className="d4-menu-item" disabled={!conversationId} onClick={handleCopyLink}>
              <IconLink aria-hidden />
              <span>Copiar link da conversa</span>
            </button>
            <RequirePermission permission="team_chat:send">
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                disabled={!conversationId && !dealId}
                onClick={handleSendToChat}
              >
                <IconMessage2 aria-hidden />
                <span className="d4-menu-t">
                  <span>Enviar para o Bwipo Chat</span>
                  <span className="d4-menu-d">Compartilhar com o time</span>
                </span>
              </button>
            </RequirePermission>
            {onOpenFavorites ? (
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                onClick={() => {
                  setOpen(false);
                  onOpenFavorites();
                }}
              >
                <IconStar aria-hidden />
                <span>Mensagens favoritas</span>
              </button>
            ) : null}
            {!isResolved ? (
              <button
                ref={deptItemRef}
                type="button"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={deptMenuOpen}
                className="d4-menu-item"
                disabled={executeDist.isPending}
                onClick={() => setDeptMenuOpen((v) => !v)}
              >
                {executeDist.isPending ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconUsers aria-hidden />}
                <span>Distribuir para departamento</span>
                <IconChevronRight className="d4-menu-chev" aria-hidden />
              </button>
            ) : null}
            {isAiAssignee ? (
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                disabled={assign.isPending || !currentUserId}
                onClick={handleAssume}
              >
                {assign.isPending ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconUser aria-hidden />}
                <span>Assumir conversa</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                disabled={assign.isPending || aiAgentsQuery.isLoading || !aiAgentsQuery.data?.agents.length}
                onClick={handleReturnToAi}
              >
                {assign.isPending || aiAgentsQuery.isLoading ? (
                  <IconLoader2 className="animate-spin" aria-hidden />
                ) : (
                  <IconRobot aria-hidden />
                )}
                <span className="d4-menu-t">
                  <span>Devolver à IA</span>
                  <span className="d4-menu-d">A Bwipo IA volta a responder</span>
                </span>
              </button>
            )}
            <div className="d4-menu-sep" role="separator" />
            {onTransfer && !isResolved ? (
              <RequirePermission permission="conversation:transfer">
                <button
                  type="button"
                  role="menuitem"
                  className="d4-menu-item"
                  onClick={() => {
                    setOpen(false);
                    onTransfer();
                  }}
                >
                  <IconArrowsExchange aria-hidden />
                  <span>Transferir conversa</span>
                </button>
              </RequirePermission>
            ) : null}
            <button type="button" role="menuitem" className="d4-menu-item" onClick={handleSearch}>
              <IconSearch aria-hidden />
              <span>Buscar na conversa</span>
            </button>
          </div>
          {/* Fora do role="menu": não são itens de menu (rádios e a chave da assinatura). */}
          {!isResolved || d4Footer ? <div className="d4-menu-sep" /> : null}
          {!isResolved ? <DealOwnerScopeChoice keepDealOwner={keepDealOwner} onChange={setKeepOwner} /> : null}
          {d4Footer}
          </>
          )}
          {deptMenuOpen && !phone ? (
            <D4MenuLayer
              anchor={deptItemRef}
              side="left"
              offset={4}
              aria-label="Escolha o departamento"
              focusKey={departmentsQuery.isLoading}
              onClose={(refocus) => {
                setDeptMenuOpen(false);
                if (refocus) deptItemRef.current?.focus();
              }}
            >
              <div className="d4-menu-label" role="presentation">Escolha o departamento</div>
              {departmentItems}
            </D4MenuLayer>
          ) : null}
        </D4Layer>
      ) : null}

      {open && !d4 && (
        // Dropdown limpo (fundo branco solido, sombra suave) para casar
        // com o padrao dos menus contextuais do CRM. Icones a esquerda,
        // labels a direita — legibilidade + affordance clara.
        <div
          className="absolute right-0 top-full z-30 mt-2 w-56 overflow-visible rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)] v2-dark:bg-[#1a1f2e]"
        >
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
              className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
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
              className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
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

          <button
            type="button"
            onClick={handleSearch}
            className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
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
            className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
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
            className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
          >
            <IconLink size={16} className="shrink-0 text-[var(--text-muted)]" stroke={2} />
            <span>Copiar link da conversa</span>
          </button>

          <RequirePermission permission="team_chat:send">
            <button
              type="button"
              onClick={handleSendToChat}
              disabled={!conversationId && !dealId}
              className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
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
              className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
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
                className="flex w-full items-center gap-3 rounded-[var(--radius-md)] px-3 py-2.5 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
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
                  className="absolute right-full top-0 z-40 mr-1 w-56 overflow-hidden rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-white p-1 shadow-[0_12px_32px_rgba(15,23,42,0.12)] v2-dark:bg-[#1a1f2e]"
                >
                  <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">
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
                          className="flex w-full items-center gap-2 rounded-[var(--radius-md)] px-3 py-2 text-left text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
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
        </div>
      )}
    </div>
  );
}
