"use client";

/*
 * AssigneePopover (Inbox v2) — versão portal.
 * Mesma motivação do TagsPopover: escapar de containers com overflow.
 */

import { useMemo, useState } from "react";
import { createPortal } from "react-dom";

import {
  IconChevronDown,
  IconSparkles,
  IconUserPlus,
} from "@tabler/icons-react";

import { Chip } from "@/components/crm/chip";
import { D4Avatar, D4Badge, firstNameD4 } from "@/components/crm/d4";
import { D4OwnerLayer, D4OwnerList, D4OwnerSearch } from "@/components/crm/d4/d4-owner-layer";
import { UserAvatar } from "@/components/crm/user-avatar";
import {
  SystemPresenceIndicator,
  sortByPresence,
} from "@/components/crm/system-presence-indicator";
import {
  useAssignConversation,
  useTeamUsers,
} from "@/features/inbox-v2/hooks";

import {
  computePopoverPosition,
  usePortalPopover,
} from "@/features/pipeline-v2/extras/use-portal-popover";

import { AssigneeDepartmentsD4 } from "./assignee-departments-d4";
import {
  DealOwnerScopeChoice,
  useCachedConversationDepartmentId,
  useDepartmentKeepsDealOwner,
} from "./deal-owner-scope-choice";
import { d4PortalZoom } from "@/lib/ui-variant";

interface AssigneePopoverProps {
  conversationId: string | null;
  currentAssigneeName?: string;
  currentAssigneeId?: string | null;
  currentAssigneeImageUrl?: string | null;
  /** User.type do responsável (`AI` = agente de IA). */
  currentAssigneeType?: string | null;
  disabled?: boolean;
  /**
   * Nova interface (D4): gatilho do cartão da lista (protótipo `cvi-who`:
   * avatar 24 e primeiro nome, "Sem responsável" ou "IA atendendo") e o menu
   * de responsável do protótipo (`ownerMenu`). `d4-head`: o mesmo menu com
   * o gatilho do cabeçalho da conversa (protótipo `ix-own`: avatar, nome
   * curto e seta; "Atribuir" sem responsável).
   */
  variant?: "d4" | "d4-head";
}

export function AssigneePopover({
  conversationId,
  currentAssigneeName,
  currentAssigneeId,
  currentAssigneeImageUrl,
  currentAssigneeType,
  disabled,
  variant,
}: AssigneePopoverProps) {
  const d4 = variant === "d4" || variant === "d4-head";
  const head = variant === "d4-head";
  const { open, rect, triggerRef, popoverRef, toggle, close } =
    usePortalPopover();
  const [filter, setFilter] = useState("");
  // D4: o mesmo menu atribui a uma pessoa ou transfere para um departamento.
  const [target, setTarget] = useState<"people" | "departments">("people");
  const toDepartment = d4 && target === "departments";
  // "Transferir também o dono do negócio?" — null = padrão do departamento.
  const [keepOwner, setKeepOwner] = useState<boolean | null>(null);
  const departmentId = useCachedConversationDepartmentId(open ? conversationId : null);
  const deptKeepsOwner = useDepartmentKeepsDealOwner(departmentId, open);
  const keepDealOwner = keepOwner ?? deptKeepsOwner;

  const { data: users = [], isLoading } = useTeamUsers(open, { includeAi: true });
  const assign = useAssignConversation();

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    const list = users.filter((u) =>
      (u.name ?? u.email ?? "").toLowerCase().includes(q),
    );
    return sortByPresence(list);
  }, [users, filter]);

  function handleSelect(userId: string | null) {
    if (!conversationId) return;
    assign.mutate(
      { conversationId, assignedToId: userId, keepDealOwner },
      {
        onSuccess: () => {
          close();
          setFilter("");
          setKeepOwner(null);
        },
      },
    );
  }

  const pos = computePopoverPosition(rect, 336, 256);
  // "Fulano (IA)" vem do adapter; no D4 o nome aparece sem o sufixo.
  const cleanName = (currentAssigneeName ?? "").replace(/ \(IA\)$/, "");
  const isAiAssignee = (currentAssigneeType ?? "").toUpperCase() === "AI";

  if (d4) {
    return (
      <>
        <button
          ref={triggerRef}
          type="button"
          disabled={disabled || !conversationId}
          onClick={(e) => {
            e.stopPropagation();
            if (!open) {
              setTarget("people");
              setFilter("");
            }
            toggle();
          }}
          onMouseDown={(e) => e.stopPropagation()}
          className={head ? "d4-btn d4-ix-own" : "d4-cvi-who"}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={head ? `Responsável: ${cleanName || "ninguém"}` : undefined}
          title={
            head
              ? // nova interface: o nome fica na dica quando a pílula aperta e mostra só o avatar
                cleanName
                ? `Responsável: ${cleanName}`
                : "Responsável pela conversa"
              : cleanName
                ? `Responsável: ${cleanName}`
                : "Sem responsável"
          }
        >
          {head ? (
            <>
              {cleanName ? (
                <>
                  <D4Avatar
                    size="xs"
                    name={cleanName}
                    imageUrl={currentAssigneeImageUrl ?? null}
                    bot={isAiAssignee}
                    srLabel={false}
                  />
                  <span className="d4-ix-own-n" aria-hidden="true">
                    {firstNameD4(cleanName) || cleanName}
                  </span>
                </>
              ) : (
                <>
                  <IconUserPlus aria-hidden="true" />
                  <span className="d4-ix-own-n" aria-hidden="true">
                    Atribuir
                  </span>
                </>
              )}
              <IconChevronDown aria-hidden="true" />
            </>
          ) : cleanName && isAiAssignee ? (
            <D4Badge tone="ai" icon={<IconSparkles aria-hidden />}>
              IA atendendo
            </D4Badge>
          ) : cleanName ? (
            <>
              <D4Avatar
                size="xs"
                name={cleanName}
                imageUrl={currentAssigneeImageUrl ?? null}
                srLabel={false}
              />
              <span className="d4-sr">Responsável: </span>
              <span>{firstNameD4(cleanName) || cleanName}</span>
            </>
          ) : (
            <D4Badge icon={<IconUserPlus aria-hidden />}>Sem responsável</D4Badge>
          )}
        </button>
        <D4OwnerLayer open={open} onClose={close} anchor={triggerRef}>
          <div role="group" aria-label="Atribuir a" className="d4-seg d4-scope-seg d4-own-seg">
            <button
              type="button"
              className="d4-seg-item"
              aria-pressed={!toDepartment}
              onClick={() => {
                setTarget("people");
                setFilter("");
              }}
            >
              Pessoas
            </button>
            <button
              type="button"
              className="d4-seg-item"
              aria-pressed={toDepartment}
              onClick={() => {
                setTarget("departments");
                setFilter("");
              }}
            >
              Departamentos
            </button>
          </div>
          <D4OwnerSearch
            value={filter}
            onChange={setFilter}
            label={toDepartment ? "Buscar departamento" : "Buscar pessoa"}
          />
          {toDepartment && conversationId ? (
            <AssigneeDepartmentsD4
              conversationId={conversationId}
              currentDepartmentId={departmentId}
              filter={filter}
              onDone={() => {
                close();
                setFilter("");
              }}
            />
          ) : (
            <>
              <DealOwnerScopeChoice keepDealOwner={keepDealOwner} onChange={setKeepOwner} />
              <D4OwnerList
                people={filtered}
                loading={isLoading}
                currentId={currentAssigneeId ?? null}
                disabled={assign.isPending}
                onSelect={(id) => handleSelect(id)}
                onRemove={currentAssigneeId ? () => handleSelect(null) : undefined}
              />
            </>
          )}
        </D4OwnerLayer>
      </>
    );
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled || !conversationId}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        onMouseDown={(e) => e.stopPropagation()}
        className="inline-flex max-w-full"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {currentAssigneeName ? (
          // Responsável (agente): mesmo padrão do owner no kanban — UserAvatar
          // (gradiente do brand + foto do perfil; iniciais como fallback) + nome.
          <span
            className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-[var(--glass-border-subtle)] bg-[var(--glass-bg-overlay)] py-px pl-px pr-2 transition-colors hover:border-[var(--brand-primary)]/40 hover:bg-[var(--glass-bg-base)]"
            title={currentAssigneeName}
          >
            <UserAvatar
              name={currentAssigneeName}
              imageUrl={currentAssigneeImageUrl ?? null}
              size={20}
            />
            <span className="min-w-0 truncate font-display text-[10.5px] font-semibold text-[var(--text-secondary)]">
              {currentAssigneeName}
            </span>
          </span>
        ) : (
          <Chip variant="ghost" className="whitespace-nowrap">+Responsável</Chip>
        )}
      </button>

      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={popoverRef}
              role="listbox"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{
                ...d4PortalZoom(),
                position: "fixed",
                top: pos.top,
                left: pos.left,
                width: 256,
                isolation: "isolate",
              }}
              className="z-(--z-popover) rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal)] p-2 shadow-[var(--glass-shadow-lg)] backdrop-blur-xl"
            >
              <input
                autoFocus
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Buscar pessoa…"
                onKeyDown={(e) => {
                  if (e.key === "Escape") close();
                }}
                className="mb-1.5 w-full rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-2.5 py-1.5 text-[12.5px] text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] focus:border-[var(--brand-primary)]/40"
              />
              <DealOwnerScopeChoice
                keepDealOwner={keepDealOwner}
                onChange={setKeepOwner}
                className="mb-1.5"
              />
              <ul className="max-h-56 overflow-y-auto">
                {currentAssigneeId && (
                  <li>
                    <button
                      type="button"
                      onClick={() => handleSelect(null)}
                      className="flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[12.5px] text-[var(--color-warning)] transition-colors hover:bg-[var(--color-warning)]/10"
                    >
                      <span>Remover responsável</span>
                    </button>
                  </li>
                )}
                {isLoading && (
                  <li className="px-2 py-2 text-[12px] text-[var(--text-muted)]">
                    Carregando…
                  </li>
                )}
                {!isLoading && filtered.length === 0 && (
                  <li className="px-2 py-2 text-[12px] text-[var(--text-muted)]">
                    Ninguém encontrado.
                  </li>
                )}
                {filtered.map((u) => {
                  const isActive = u.id === currentAssigneeId;
                  return (
                    <li key={u.id}>
                      <button
                        type="button"
                        disabled={assign.isPending}
                        onClick={() => handleSelect(u.id)}
                        className={`flex w-full items-center justify-between rounded-[var(--radius-sm)] px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-[var(--glass-bg-strong)] ${
                          isActive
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
                            {(u.type ?? "").toUpperCase() === "AI" ? " (IA)" : ""}
                          </span>
                        </span>
                        {isActive && (
                          <span aria-hidden className="text-[var(--brand-primary)]">
                            ✓
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
