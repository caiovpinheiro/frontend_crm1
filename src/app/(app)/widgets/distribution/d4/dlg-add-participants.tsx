"use client";

/**
 * Adicionar consultores ao rodízio (Por Leads): escolhe quem ainda não está e
 * adiciona todos ativos com peso 1 — a mesma chamada e os mesmos avisos da clássica.
 * Desenho do protótipo (d4-dist.js `bulkDlg`): departamentos, situação, peso e cotas
 * ficam à vista e desligados, porque hoje não dá para escolhê-los ao adicionar.
 */
import { useState } from "react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Field, D4Select } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import {
  FormDialog,
  formDialogCancelClass,
  formDialogPrimaryClass,
} from "@/components/ui/form-dialog";
import { useBulkAddLeadsParticipants } from "@/features/distribution/leads-hooks";
import type { DistributionResponsibleDto } from "@/features/distribution/types";

const noop = () => undefined;

export function AddParticipantsDialog({
  open,
  onClose,
  options,
  departments = [],
}: {
  open: boolean;
  onClose: () => void;
  options: DistributionResponsibleDto[];
  departments?: { id: string; name: string }[];
}) {
  const bulk = useBulkAddLeadsParticipants();
  const [picked, setPicked] = useState<string[]>([]);
  const busy = bulk.isPending;
  const close = () => {
    setPicked([]);
    onClose();
  };
  const add = () => {
    if (picked.length === 0) return;
    bulk.mutate(
      { userIds: picked, status: "ACTIVE", weight: 1 },
      {
        onSuccess: (data) => {
          const n = data.added;
          toast.success(n === 1 ? "Consultor adicionado ao rodízio." : `${n} consultores adicionados ao rodízio.`);
          close();
        },
        onError: (e) => toast.error(e.message || "Erro ao adicionar."),
      },
    );
  };
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <FormDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) close();
      }}
      title="Adicionar consultores"
      description="Coloque várias pessoas no rodízio de uma vez. Elas entram ativas, com 1 de 5 cotas; depois dá para ajustar uma a uma."
      busy={busy}
      footer={
        <>
          <ButtonGlass type="button" variant="glass" className={formDialogCancelClass} onClick={close} disabled={busy}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass type="button" variant="primary" className={formDialogPrimaryClass} onClick={add} disabled={picked.length === 0 || busy}>
            {busy ? "Adicionando…" : picked.length > 0 ? `Adicionar (${picked.length})` : "Adicionar"}
          </ButtonGlass>
        </>
      }
    >
      {options.length === 0 ? (
        <p className="d4-meta">Todo o time já está no rodízio.</p>
      ) : (
        <div className="d4-dist-fb">
          <fieldset className="d4-dist-fs">
            <legend>Consultores</legend>
            <div className="d4-dist-chks" data-col="">
              {options.map((r) => (
                <label key={r.userId} className="d4-dist-chk">
                  <input type="checkbox" className="d4-check" checked={picked.includes(r.userId)} onChange={() => toggle(r.userId)} />
                  <span>
                    {r.name ?? r.email ?? r.userId}
                    {r.name && r.email ? <span className="d4-meta">{r.email}</span> : null}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {departments.length > 0 ? (
            <fieldset className="d4-dist-fs">
              <legend>
                Departamentos <D4PendingBadge title="Ainda não dá para escolher o departamento ao adicionar. Cada pessoa mantém os que já tem." />
              </legend>
              <div className="d4-dist-chks">
                {departments.map((d) => (
                  <label key={d.id} className="d4-dist-chk" data-off="">
                    <input type="checkbox" className="d4-check" checked={false} disabled readOnly />
                    <span>{d.name}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          <fieldset className="d4-dist-fs">
            <legend>
              Situação <D4PendingBadge title="Ainda não dá para escolher a situação ao adicionar: todos entram ativos. Depois, mude na lista de consultores." />
            </legend>
            <div className="d4-dist-chks">
              <label className="d4-dist-chk" data-off="">
                <input type="radio" name="d4-dist-add-status" className="d4-dist-radio" checked disabled readOnly />
                <span>Ativo: entra na vez agora</span>
              </label>
              <label className="d4-dist-chk" data-off="">
                <input type="radio" name="d4-dist-add-status" className="d4-dist-radio" checked={false} disabled readOnly />
                <span>Inativo: entra fora da distribuição</span>
              </label>
            </div>
          </fieldset>
          <div className="d4-dist-fg">
            <D4Field
              label="Peso no rodízio"
              badge={<D4PendingBadge title="O modo Por Leads não usa este peso. Ele vale no modo Inteligente, em Editar, na aba Equipe." />}
              disabled
            >
              <D4Select value="" disabled onValueChange={noop} options={[{ value: "", label: "—" }]} />
            </D4Field>
            <D4Field
              label="Cotas por leads"
              badge={<D4PendingBadge title="Ainda não dá para escolher as cotas ao adicionar: todos entram com 1 de 5. Depois, mude na lista de consultores." />}
              disabled
            >
              <D4Select value="1" disabled onValueChange={noop} options={[{ value: "1", label: "1 de 5" }]} />
            </D4Field>
          </div>
        </div>
      )}
    </FormDialog>
  );
}
