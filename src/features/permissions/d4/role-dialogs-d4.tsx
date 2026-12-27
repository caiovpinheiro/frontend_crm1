"use client";

import { useState } from "react";
import { IconAlertTriangle, IconTrash } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { DialogFooter } from "@/components/ui/dialog";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { roleDisplayName } from "@/lib/access-role-label";

import type { RoleSummary, RoleUser } from "../types";
import { peopleCount, peopleNames, roleErrorText, type Loss } from "./role-draft";

export type RoleDialogState = { kind: "new" } | { kind: "dup"; base: RoleSummary } | { kind: "edit"; role: RoleSummary };

const BLANK = "";

/** Novo papel, Duplicar papel e Renomear papel (protótipo `dlg-s1-papel`). */
export function RoleDialogD4({
  state,
  roles,
  onClose,
  onSubmit,
}: {
  state: RoleDialogState | null;
  roles: RoleSummary[];
  onClose: () => void;
  /** Lança erro quando o servidor recusa; a janela mostra e fica aberta. */
  onSubmit: (data: { name: string; description: string; baseId: string | null }) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  // "Começar de" trocado dentro da janela Duplicar: o texto acompanha.
  const [picked, setPicked] = useState<string | null>(null);
  const close = () => {
    setDirty(false);
    setPicked(null);
    onClose();
  };
  const title = !state ? "" : state.kind === "new" ? "Novo papel" : state.kind === "dup" ? "Duplicar papel" : "Renomear papel";
  const text = !state
    ? ""
    : state.kind === "new"
      ? "Dê um nome e escolha de onde partir. Você ajusta as permissões em seguida."
      : state.kind === "dup"
        ? picked === BLANK
          ? "O novo papel começa sem nenhum acesso."
          : `O novo papel começa com as mesmas permissões de ${roleDisplayName(roles.find((r) => r.id === picked) ?? state.base)}.`
        : "As permissões não mudam.";
  return (
    <FormDialog open={!!state} onOpenChange={(o) => !o && close()} size="sm" title={title} description={text} busy={busy} dirty={dirty}>
      {state ? (
        <RoleForm
          key={state.kind === "new" ? "new" : state.kind === "dup" ? `dup-${state.base.id}` : `edit-${state.role.id}`}
          state={state}
          roles={roles}
          busy={busy}
          onDirty={setDirty}
          onBase={setPicked}
          onCancel={close}
          onSubmit={async (data) => {
            setBusy(true);
            try {
              await onSubmit(data);
              setDirty(false);
              setPicked(null);
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </FormDialog>
  );
}

function RoleForm({
  state,
  roles,
  busy,
  onDirty,
  onBase,
  onCancel,
  onSubmit,
}: {
  state: RoleDialogState;
  roles: RoleSummary[];
  busy: boolean;
  onDirty: (dirty: boolean) => void;
  onBase: (id: string) => void;
  onCancel: () => void;
  onSubmit: (data: { name: string; description: string; baseId: string | null }) => Promise<void>;
}) {
  const [name, setName] = useState(
    state.kind === "dup" ? `${roleDisplayName(state.base)} (cópia)` : state.kind === "edit" ? state.role.name : "",
  );
  const [desc, setDesc] = useState(
    state.kind === "dup" ? (state.base.description ?? "") : state.kind === "edit" ? (state.role.description ?? "") : "",
  );
  const [base, setBase] = useState(state.kind === "dup" ? state.base.id : BLANK);
  const [nameError, setNameError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const editing = state.kind === "edit";

  async function submit() {
    if (busy) return;
    setError(null);
    if (!name.trim()) {
      setNameError("Dê um nome ao papel.");
      return;
    }
    setNameError(null);
    try {
      await onSubmit({
        name: name.trim(),
        description: desc.trim(),
        baseId: base || null,
      });
    } catch (e) {
      const msg = roleErrorText(e, "Não foi possível salvar o papel. Tente de novo.");
      if (msg.startsWith("Já existe um papel")) setNameError(`Já existe um papel chamado ${name.trim()}. Escolha outro nome.`);
      else setError(msg);
    }
  }

  return (
    <form
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <D4Field label="Nome do papel" error={nameError} required>
        <D4Input
          value={name}
          // O protótipo limita a 40; um nome já salvo maior que isso continua editável.
          maxLength={Math.max(40, editing ? name.length : 0)}
          placeholder="Ex.: Financeiro"
          autoComplete="off"
          autoFocus
          onChange={(e) => {
            setName(e.target.value);
            onDirty(true);
          }}
        />
      </D4Field>
      <D4Field label="Para que serve" hint="Ajuda quem for convidar pessoas a escolher o papel certo.">
        <D4Textarea
          rows={2}
          value={desc}
          maxLength={Math.max(120, desc.length)}
          placeholder="Ex.: Vê negócios ganhos e exporta relatórios"
          onChange={(e) => {
            setDesc(e.target.value);
            onDirty(true);
          }}
        />
      </D4Field>
      {!editing ? (
        <D4Field label="Começar de">
          <D4Select
            value={base}
            onValueChange={(v) => {
              setBase(v);
              onBase(v);
              onDirty(true);
            }}
            options={[
              { value: BLANK, label: "Em branco (sem nenhum acesso)" },
              ...roles.map((r) => ({ value: r.id, label: `Cópia de ${roleDisplayName(r)}` })),
            ]}
          />
        </D4Field>
      ) : null}
      {error ? (
        <p className="d4-fld-err" role="alert">
          <IconAlertTriangle aria-hidden />
          <span>{error}</span>
        </p>
      ) : null}
      <DialogFooter>
        <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} data-d4-role="cancel" disabled={busy} onClick={onCancel}>
          Cancelar
        </ButtonGlass>
        <ButtonGlass variant="primary" type="submit" className={formDialogPrimaryClass} disabled={busy}>
          {busy ? "Salvando…" : editing ? "Salvar nome" : "Criar papel"}
        </ButtonGlass>
      </DialogFooter>
    </form>
  );
}

/** "Retirar permissões de quem está usando?" (protótipo `dlg-s1-perm`). */
export function RemoveAccessDialogD4({
  open,
  roleName,
  losses,
  people,
  count,
  onlineIds,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  roleName: string;
  losses: Loss[];
  people: RoleUser[];
  count: number;
  onlineIds: ReadonlySet<string>;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const online = people.filter((u) => onlineIds.has(u.id)).length;
  return (
    <ConfirmDialogD4
      open={open}
      destructive
      tone="warning"
      size="md"
      listLabel="O que deixa de ser permitido"
      icon={<IconAlertTriangle size={24} stroke={2} />}
      title="Retirar permissões de quem está usando?"
      description={`${peopleCount(count)} ${count === 1 ? "tem" : "têm"} o papel ${roleName}.`}
      consequences={losses.map((l, i) => (
        <span key={i}>
          <strong>{l.where}:</strong> {l.what}
        </span>
      ))}
      extra={
        <div className="d4-pm-lose">
          {people.length ? (
            <div className="d4-pm-losewho">
              <span className="d4-pm-avs" aria-hidden>
                {people.slice(0, 5).map((u) => (
                  <D4Avatar key={u.id} name={u.name} imageUrl={u.avatarUrl} size="sm" srLabel={false} />
                ))}
              </span>
              <p className="d4-meta">
                {peopleNames(people.map((u) => u.name))}.
                {online === 1
                  ? " 1 está online agora e perde o acesso na hora, mesmo com a tela aberta."
                  : online > 1
                    ? ` ${online} estão online agora e perdem o acesso na hora, mesmo com a tela aberta.`
                    : null}
              </p>
            </div>
          ) : null}
          <p>Dá para devolver as permissões depois, editando o papel de novo.</p>
        </div>
      }
      cancelLabel="Voltar e revisar"
      confirmLabel="Retirar e salvar"
      pendingLabel="Salvando…"
      pending={pending}
      error={error}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}

/** Excluir papel: o servidor apaga de vez e recusa se ainda houver pessoas. */
export function DeleteRoleDialogD4({
  role,
  pending,
  error,
  onCancel,
  onConfirm,
}: {
  role: RoleSummary | null;
  pending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const n = role?._count?.assignments ?? 0;
  return (
    <ConfirmDialogD4
      open={!!role}
      destructive
      icon={<IconTrash size={24} stroke={2} />}
      title={`Excluir o papel ${role?.name ?? ""}?`}
      description="O papel é apagado de vez. Não dá para desfazer."
      consequences={[
        n === 0
          ? "Ninguém usa este papel hoje, então ninguém perde acesso."
          : `${peopleCount(n)} ${n === 1 ? "usa" : "usam"} este papel. Ele só pode ser excluído depois que ${n === 1 ? "ela mudar" : "elas mudarem"} de papel.`,
        "As permissões, os bloqueios de funil e campo e o menu lateral configurados aqui são apagados junto.",
      ]}
      confirmLabel="Excluir papel"
      pendingLabel="Excluindo…"
      pending={pending}
      error={error}
      onCancel={onCancel}
      onConfirm={onConfirm}
    />
  );
}
