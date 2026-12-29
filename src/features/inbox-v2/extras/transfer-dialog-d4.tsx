"use client";

/*
 * Janela "Transferir conversa" da nova interface (protótipo `dlg-c2-transferir`).
 * Só apresentação: a escolha, a chamada e o fechamento ficam no `TransferPopover`.
 */

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { IconArrowsShuffle, IconBuilding, IconCheck, IconCircleCheck, IconClock, IconLock, IconMoon, IconUser, IconUsersGroup } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4Field } from "@/components/crm/d4/d4-field";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4PickSearch } from "@/components/crm/janelas-d4/pick-list";
import { describeSystemPresence } from "@/components/crm/system-presence-indicator";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DeptGlyph } from "@/features/conversations-settings/department-icons";
import type { Department } from "@/features/conversations-settings/hooks/use-departments";
import type { TeamUser } from "@/features/inbox-v2/api";
import { ACCESS_ROLE_LABEL } from "@/lib/access-role-label";
import { findCachedConversationRow } from "@/features/inbox-v2/hooks/apply-outbound-inbox-card";

import { DealOwnerScopeChoice } from "./deal-owner-scope-choice";

/** `GET /api/users` também manda a disponibilidade na Distribuição (quando vem). */
type PickUser = TeamUser & { role?: string | null; agentStatus?: { status?: string | null } | null };
/** `GET /api/settings/departments` só manda as contagens para gestor e administrador. */
type PickDepartment = Department & { _count?: { conversations?: number; members?: number } };

const STATUS = {
  ONLINE: { tone: "success", label: "Online", Icon: IconCircleCheck, dot: "online" },
  AWAY: { tone: "warning", label: "Ausente", Icon: IconClock, dot: "away" },
  OFFLINE: { tone: "neutral", label: "Offline", Icon: IconMoon, dot: "offline" },
} as const;

export interface TransferDialogD4Props {
  conversationId: string | null;
  currentAssigneeId?: string | null;
  currentDepartmentId?: string | null;
  /** Equipe toda (nomes). */
  users: PickUser[];
  /** Equipe já filtrada pela busca e ordenada por presença. */
  filteredUsers: PickUser[];
  loadingUsers: boolean;
  departments: PickDepartment[];
  loadingDepts: boolean;
  agentId: string | null;
  deptId: string | null;
  onAgent: (id: string | null) => void;
  onDept: (id: string | null) => void;
  userFilter: string;
  onUserFilter: (value: string) => void;
  keepDealOwner: boolean;
  onKeepDealOwner: (value: boolean) => void;
  canConfirm: boolean;
  pending: boolean;
  onConfirm: () => void;
  onClose: () => void;
}

export function TransferDialogD4({
  conversationId,
  currentAssigneeId,
  currentDepartmentId,
  users,
  filteredUsers,
  loadingUsers,
  departments,
  loadingDepts,
  agentId,
  deptId,
  onAgent,
  onDept,
  userFilter,
  onUserFilter,
  keepDealOwner,
  onKeepDealOwner,
  canConfirm,
  pending,
  onConfirm,
  onClose,
}: TransferDialogD4Props) {
  const [mode, setMode] = useState<"person" | "dept">("person");
  const [deptFilter, setDeptFilter] = useState("");
  const noteId = useId();
  // O botão desliga enquanto envia e o foco cai no corpo; se der erro, volta para ele.
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && document.activeElement?.closest("dialog") == null) {
      document.querySelector<HTMLElement>(".d4-xfd-panel .d4-jan-go")?.focus();
    }
    wasPending.current = pending;
  }, [pending]);
  const { data: session } = useSession();
  const myId = (session?.user as { id?: string } | undefined)?.id ?? null;

  const qc = useQueryClient();
  const row = conversationId ? findCachedConversationRow(qc, conversationId) : null;
  const contactName = row?.contact?.name?.trim() || null;
  const currentName = currentAssigneeId
    ? (users.find((u) => u.id === currentAssigneeId)?.name ?? row?.assignedTo?.name ?? null)
    : null;
  const today = currentAssigneeId ? (currentName ? `hoje com ${currentName}` : null) : "hoje com ninguém";

  // O responsável de hoje vem no topo da lista (apagado, mas pode ser escolhido).
  const currentFirst = [...filteredUsers].sort(
    (a, b) => Number(b.id === currentAssigneeId) - Number(a.id === currentAssigneeId),
  );
  const agent = users.find((u) => u.id === agentId) ?? null;
  const dept = departments.find((d) => d.id === deptId) ?? null;
  const agentState = agent?.agentStatus?.status ?? null;

  const q = deptFilter.trim().toLowerCase();
  const filteredDepts = departments.filter((d) => d.name.toLowerCase().includes(q));

  function switchMode(next: "person" | "dept") {
    // Como na produção: o que já foi escolhido (pessoa, departamento, dono do negócio) continua valendo.
    setMode(next);
  }

  const modeButton = (value: "person" | "dept", icon: ReactNode, label: string) => (
    <button type="button" className="d4-seg-item" aria-pressed={mode === value} disabled={pending} onClick={() => switchMode(value)}>
      {icon}
      {label}
    </button>
  );

  return (
    <Dialog open onOpenChange={(next) => !next && onClose()} busy={pending}>
      <DialogContent size="md" panelClassName="d4-xfd-panel">
        <DialogHeader>
          <DialogTitle>Transferir conversa</DialogTitle>
          <DialogDescription>
            {[contactName ? `Conversa com ${contactName}` : null, today].filter(Boolean).join(" · ") ||
              "Escolha para quem vai a conversa"}
            .
          </DialogDescription>
        </DialogHeader>
        <DialogClose />

        <div className="d4-xfd">
          <div className="d4-xfd-bar">
            <div className="d4-seg d4-xfd-seg" role="group" aria-label="Transferir para">
              {modeButton("person", <IconUser aria-hidden />, "Pessoa")}
              {modeButton("dept", <IconUsersGroup aria-hidden />, "Departamento")}
            </div>
            <div className="d4-xfd-q">
              {mode === "person" ? (
                <D4PickSearch key="p" value={userFilter} onChange={onUserFilter} placeholder="Buscar por nome ou e-mail" label="Buscar pessoa" autoFocus />
              ) : (
                <D4PickSearch key="d" value={deptFilter} onChange={setDeptFilter} placeholder="Buscar departamento" label="Buscar departamento" />
              )}
            </div>
          </div>

          <p className="d4-xfd-cap">
            {mode === "person" ? "Conversas abertas de cada pessoa" : "Quem está online e tempo de espera de cada departamento"}
            <D4PendingBadge
              title={
                mode === "person"
                  ? "O sistema ainda não informa quantas conversas cada pessoa tem abertas."
                  : "O sistema ainda não informa quem está online nem o tempo de espera por departamento."
              }
            />
          </p>

          {mode === "person" ? (
            <RadioList
              label="Destino da conversa"
              picked={agentId}
              disabled={pending}
              onPick={onAgent}
              empty={loadingUsers ? "Carregando…" : userFilter.trim() ? `Ninguém encontrado para “${userFilter.trim()}”.` : "Ninguém encontrado."}
              rows={
                loadingUsers
                  ? []
                  : currentFirst.map((u) => {
                      const name = u.name ?? u.email ?? "—";
                      const state = STATUS[u.agentStatus?.status as keyof typeof STATUS];
                      const current = u.id === currentAssigneeId;
                      // Presença de uso do CRM: na dica do selo (e no texto do leitor de tela).
                      const presence = describeSystemPresence({ systemOnline: u.systemOnline, lastSeenAt: u.lastSeenAt });
                      return {
                        id: u.id,
                        current,
                        icon: <D4Avatar name={name} imageUrl={u.avatarUrl} size="md" presence={state?.dot} srLabel={false} />,
                        name: u.id === myId ? `${name} (você)` : name,
                        meta: ACCESS_ROLE_LABEL[u.role ?? ""] ?? u.role ?? "—",
                        end: (
                          <>
                            {current ? (
                              <span className="d4-badge" data-d4-tone="info" title={presence}>
                                <IconUser aria-hidden />
                                Responsável atual
                              </span>
                            ) : state ? (
                              <span className="d4-badge" data-d4-tone={state.tone} title={presence}>
                                <state.Icon aria-hidden />
                                {state.label}
                              </span>
                            ) : null}
                            <span className="d4-sr">{presence}</span>
                            {/* Lugar da carga do protótipo: o dado ainda não vem (selo no rótulo de cima). */}
                            <span className="d4-xfd-load" aria-hidden>
                              <span>—</span>
                              <span className="d4-xfd-meter" />
                            </span>
                          </>
                        ),
                      };
                    })
              }
            />
          ) : (
            <RadioList
              label="Destino da conversa"
              picked={deptId}
              disabled={pending}
              onPick={onDept}
              empty={loadingDepts ? "Carregando…" : departments.length === 0 ? "Nenhum departamento." : "Nenhum departamento encontrado."}
              rows={
                loadingDepts
                  ? []
                  : filteredDepts.map((d) => ({
                      id: d.id,
                      icon: (
                        <span className="d4-xfd-tile" aria-hidden>
                          <DeptGlyph icon={d.icon} size={18} />
                        </span>
                      ),
                      name: d.name,
                      // A API manda só quantas pessoas, não quem são.
                      meta:
                        d._count?.members != null ? `${d._count.members} ${d._count.members === 1 ? "pessoa" : "pessoas"}` : "—",
                      end: (
                        <>
                          {d.id === currentDepartmentId ? (
                            <span className="d4-badge" data-d4-tone="info">
                              <IconBuilding aria-hidden />
                              Departamento atual
                            </span>
                          ) : (
                            // Lugar do "N de N online": o sistema não informa quem está online por departamento.
                            <span className="d4-xfd-none" aria-hidden>—</span>
                          )}
                          {d._count?.conversations != null ? (
                            <span className="d4-xfd-queue">
                              {d._count.conversations} {d._count.conversations === 1 ? "conversa aberta" : "conversas abertas"}
                            </span>
                          ) : null}
                        </>
                      ),
                    }))
              }
            />
          )}

          <div aria-live="polite" className="d4-xfd-hint">
            {agent && (agentState === "OFFLINE" || agentState === "AWAY") ? (
              <D4Callout tone="warning" title={`${agent.name} está ${agentState === "AWAY" ? "ausente" : "offline"}`}>
                Pode demorar para responder.
              </D4Callout>
            ) : null}
            {dept ? (
              <D4Callout tone="info">
                {agent
                  ? `A conversa vai para ${agent.name}, no departamento ${dept.name}.`
                  : `Quem estiver disponível no departamento ${dept.name} assume a conversa.`}
              </D4Callout>
            ) : null}
          </div>

          <div className="d4-xfd-field">
            <p className="d4-xfd-l">
              <label htmlFor={noteId}>Nota interna</label>
              <D4PendingBadge title="A transferência ainda não grava nota. Para deixar um recado, use a nota interna no campo de mensagem da conversa." />
            </p>
            <textarea
              id={noteId}
              rows={3}
              disabled
              placeholder="Conte o contexto para quem vai assumir: o que já foi combinado e qual é o próximo passo."
            />
            <p className="d4-xfd-note">
              <IconLock aria-hidden />
              Só a equipe vê. A nota fica no histórico da conversa.
            </p>
          </div>

          <div className="d4-xfd-check">
            <label>
              <input type="checkbox" disabled />
              <span>Avisar {contactName?.split(/\s+/)[0] ?? "o cliente"} que outra pessoa vai continuar o atendimento</span>
            </label>
            <D4PendingBadge title="A transferência ainda não envia aviso ao cliente. Nenhuma mensagem é enviada." />
          </div>

          {/* Do CRM, depois dos blocos do protótipo: departamento junto da pessoa e o dono do negócio. */}
          {mode === "person" ? (
            <D4Field label="Departamento (opcional)">
              <D4Select
                title="Departamento"
                disabled={pending || loadingDepts}
                value={deptId ?? ""}
                onValueChange={(v) => onDept(v || null)}
                options={[
                  { value: "", label: "Não mudar" },
                  ...departments.map((d) => ({ value: d.id, label: d.id === currentDepartmentId ? `${d.name} (atual)` : d.name })),
                ]}
              />
            </D4Field>
          ) : null}
          <DealOwnerScopeChoice keepDealOwner={keepDealOwner} onChange={onKeepDealOwner} disabled={pending} />
        </div>

        <DialogFooter>
          {/* Os botões de `D4FootButtons`, aqui porque o de confirmar tem nome próprio para o leitor de tela. */}
          <ButtonGlass type="button" variant="glass" className="d4-btn-p" data-d4-role="cancel" disabled={pending} onClick={onClose}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            type="button"
            variant="primary"
            className="d4-btn-p d4-jan-go"
            disabled={!canConfirm}
            onClick={onConfirm}
            aria-label={!pending && (agent ?? dept) ? `Transferir para ${(agent ?? dept)?.name}` : undefined}
          >
            <IconArrowsShuffle aria-hidden />
            {pending ? "Transferindo…" : "Transferir"}
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

type RadioRow = { id: string; current?: boolean; icon: ReactNode; name: string; meta?: string; end?: ReactNode };

/** Lista de escolha única: visto à direita na linha escolhida, setas andam e escolhem. */
function RadioList({
  rows,
  picked,
  onPick,
  label,
  disabled,
  empty,
}: {
  rows: RadioRow[];
  picked: string | null;
  onPick: (id: string | null) => void;
  label: string;
  disabled: boolean;
  empty: string;
}) {
  if (rows.length === 0) return <p className="d4-xfd-empty">{empty}</p>;
  // Só uma linha entra no Tab: a escolhida, ou a primeira.
  const tabId = rows.some((r) => r.id === picked) ? picked : rows[0].id;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const last = items.length - 1;
    const next =
      e.key === "ArrowDown" || e.key === "ArrowRight" ? (at >= last ? 0 : at + 1)
      : e.key === "ArrowUp" || e.key === "ArrowLeft" ? (at <= 0 ? last : at - 1)
      : e.key === "Home" ? 0
      : e.key === "End" ? last
      : null;
    if (next === null) return;
    e.preventDefault();
    items[next].focus();
    onPick(rows[next].id);
  }

  return (
    // Enviando, as linhas ficam desligadas: a própria lista recebe o foco para poder rolar pelo teclado.
    <div className="d4-xfd-list" role="radiogroup" aria-label={label} tabIndex={disabled ? 0 : undefined} onKeyDown={onKeyDown}>
      {rows.map((r) => (
        <button
          key={r.id}
          type="button"
          role="radio"
          aria-checked={r.id === picked}
          tabIndex={r.id === tabId ? 0 : -1}
          disabled={disabled}
          className="d4-xfd-opt"
          data-current={r.current || undefined}
          // Como na produção: clicar de novo na marcada desmarca.
          onClick={() => onPick(r.id === picked ? null : r.id)}
        >
          {r.icon}
          <span className="d4-xfd-t">
            <b>{r.name}</b>
            {r.meta ? <span>{r.meta}</span> : null}
          </span>
          {r.end ? <span className="d4-xfd-end">{r.end}</span> : null}
          <span className="d4-xfd-mark" aria-hidden>
            <IconCheck />
          </span>
        </button>
      ))}
    </div>
  );
}
