"use client";

/**
 * "Nova demanda" na nova interface (D4) — protótipo d4-m3.js (`openNewDemand`): Título, Tipo em
 * chips de escolha, Descrição com dica, Prioridade e Coluna, Responsável e Cliente relacionado.
 * A gravação é a mesma da clássica (`onSubmit` de `CreateItemDialog`). "Cliente relacionado" não
 * existe na API e fica desligado (dado pendente).
 */
import * as React from "react";

import { D4Field, D4Input, D4Select, D4Textarea } from "@/components/crm/d4";
import { Button } from "@/components/ui/button";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { useTeamUsersQuery } from "@/features/shared/queries/team-users";
import { KIND_LABEL, PRIORITY_LABEL, type DemandItemKind, type DemandPriority } from "@/features/demands/types";
import { DEMAND_PENDING, KIND_META, KIND_ORDER } from "./demands-d4";

const PRIOS: DemandPriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];

export interface NewDemandInput {
  boardId: string;
  title: string;
  description?: string;
  kind: DemandItemKind;
  priority: DemandPriority;
  stageId?: string;
  assigneeId?: string | null;
}

export function NewDemandDialogD4({
  open,
  onOpenChange,
  boardId,
  stageId,
  stages,
  defaultKind,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  boardId: string | null;
  stageId?: string;
  stages: { id: string; name: string }[];
  defaultKind: DemandItemKind;
  pending: boolean;
  onSubmit: (input: NewDemandInput) => Promise<void>;
}) {
  const { data: users = [] } = useTeamUsersQuery(open);
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Nova demanda"
      description="Registre um bug, uma melhoria ou um pedido. A equipe vota no que importa mais."
      className="d4-dm-dlg max-w-[560px]"
      busy={pending}
      footer={
        <>
          <Button type="button" variant="ghost" className={formDialogCancelClass} onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button type="submit" form="d4-new-demand-form" className={formDialogPrimaryClass} disabled={pending || !boardId}>
            {pending ? "Criando…" : "Criar demanda"}
          </Button>
        </>
      }
    >
      {open ? (
        <NewDemandForm
          key={`${stageId ?? ""}-${defaultKind}`}
          boardId={boardId}
          stageId={stageId}
          stages={stages}
          defaultKind={defaultKind}
          users={users}
          onSubmit={onSubmit}
        />
      ) : null}
    </FormDialog>
  );
}

function NewDemandForm({
  boardId,
  stageId,
  stages,
  defaultKind,
  users,
  onSubmit,
}: {
  boardId: string | null;
  stageId?: string;
  stages: { id: string; name: string }[];
  defaultKind: DemandItemKind;
  users: { id: string; name: string }[];
  onSubmit: (input: NewDemandInput) => Promise<void>;
}) {
  const [title, setTitle] = React.useState("");
  const [titleErr, setTitleErr] = React.useState(false);
  const [kind, setKind] = React.useState<DemandItemKind>(defaultKind);
  const [desc, setDesc] = React.useState("");
  const [priority, setPriority] = React.useState<DemandPriority>("NONE");
  const [col, setCol] = React.useState(stageId ?? stages[0]?.id ?? "");
  const [owner, setOwner] = React.useState("");
  const titleRef = React.useRef<HTMLInputElement>(null);

  return (
    <form
      id="d4-new-demand-form"
      className="d4-dm-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!boardId) return;
        if (!title.trim()) {
          setTitleErr(true);
          titleRef.current?.focus();
          return;
        }
        void onSubmit({
          boardId,
          title: title.trim(),
          description: desc.trim() || undefined,
          kind,
          priority,
          stageId: col || undefined,
          assigneeId: owner || undefined,
        });
      }}
    >
      <D4Field label="Título" error={titleErr ? "Dê um título à demanda para salvar." : undefined}>
        <D4Input
          ref={titleRef}
          type="text"
          value={title}
          placeholder="Ex.: Exportar contatos por tag"
          autoComplete="off"
          onChange={(e) => {
            setTitle(e.target.value);
            if (titleErr && e.target.value.trim()) setTitleErr(false);
          }}
        />
      </D4Field>
      <fieldset className="d4-dm-fieldset">
        <legend>Tipo</legend>
        <div className="d4-dm-radios">
          {KIND_ORDER.map((k) => {
            const Icon = KIND_META[k].icon;
            return (
              <label key={k} className="d4-dm-radio">
                <input type="radio" name="d4-nd-kind" value={k} checked={kind === k} onChange={() => setKind(k)} />
                <span className="d4-tchip">
                  <Icon aria-hidden />
                  {KIND_LABEL[k]}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      <D4Field label="Descrição" hint="Se for um bug, conte como reproduzir.">
        <D4Textarea rows={3} value={desc} placeholder="O que acontece hoje e o que você espera?" onChange={(e) => setDesc(e.target.value)} />
      </D4Field>
      <div className="d4-dm-form2">
        <D4Field label="Prioridade">
          <D4Select
            value={priority}
            onValueChange={(v) => setPriority(v as DemandPriority)}
            options={PRIOS.map((k) => ({ value: k, label: k === "NONE" ? "Sem prioridade" : PRIORITY_LABEL[k] }))}
          />
        </D4Field>
        <D4Field label="Coluna">
          <D4Select value={col} onValueChange={setCol} options={stages.map((s) => ({ value: s.id, label: s.name }))} />
        </D4Field>
      </div>
      <div className="d4-dm-form2">
        <D4Field label="Responsável">
          <D4Select
            value={owner}
            onValueChange={setOwner}
            options={[{ value: "", label: "Definir depois" }, ...users.map((u) => ({ value: u.id, label: u.name }))]}
          />
        </D4Field>
        <D4Field label="Cliente relacionado" optional>
          <D4Select value="" disabled title={DEMAND_PENDING} onValueChange={() => undefined} options={[{ value: "", label: "Nenhum" }]} />
        </D4Field>
      </div>
    </form>
  );
}
