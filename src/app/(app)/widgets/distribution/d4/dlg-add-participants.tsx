"use client";

/**
 * Adicionar consultores ao rodízio (Por Leads): escolhe quem ainda não está e
 * adiciona todos ativos com peso 1 — a mesma chamada e os mesmos avisos da clássica.
 */
import { useState } from "react";
import { IconUserPlus } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import {
  FormDialog,
  FormDialogIcon,
  formDialogCancelClass,
  formDialogPrimaryClass,
} from "@/components/ui/form-dialog";
import { useBulkAddLeadsParticipants } from "@/features/distribution/leads-hooks";
import type { DistributionResponsibleDto } from "@/features/distribution/types";

export function AddParticipantsDialog({
  open,
  onClose,
  options,
}: {
  open: boolean;
  onClose: () => void;
  options: DistributionResponsibleDto[];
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
      description="Entram no rodízio como ativos, com peso 1. Depois dá para ajustar o peso de cada um."
      icon={
        <FormDialogIcon>
          <IconUserPlus className="size-4" />
        </FormDialogIcon>
      }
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
        <ul className="d4-dist-pick" aria-label="Consultores disponíveis">
          {options.map((r) => (
            <li key={r.userId}>
              <label className="d4-dist-pickr">
                <input type="checkbox" className="d4-check" checked={picked.includes(r.userId)} onChange={() => toggle(r.userId)} />
                <span className="d4-dist-whon">
                  <strong>{r.name ?? r.email ?? r.userId}</strong>
                  {r.email ? <span className="d4-meta">{r.email}</span> : null}
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </FormDialog>
  );
}
