"use client";

import * as React from "react";
import { IconTarget } from "@tabler/icons-react";

import { D4FichaBlock } from "@/components/crm/d4/d4-ficha";
import {
  TrackedInfoSection,
  trackedFilledCount,
  type TrackedAttribution,
} from "@/components/crm/tracked-info-section";

/** "Informação rastreada" no cartão recolhido da ficha (ícone + título + resumo), como Campos do contato e No site agora. */
export function D4TrackedBlock({
  values,
  contactId,
  editMode,
  invalidateKeys,
  onSaved,
}: {
  values: TrackedAttribution;
  contactId: string;
  editMode?: boolean;
  invalidateKeys?: unknown[][];
  onSaved?: (key: keyof TrackedAttribution, value: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  const n = trackedFilledCount(values);
  return (
    <D4FichaBlock
      title="Informação rastreada"
      icon={<IconTarget />}
      className="d4-ficha-fold d4-ficha-track"
      summary={`Preenchida ${n.filled} de ${n.total}${n.meta > 0 ? ` · Meta ${n.meta}` : ""}`}
      open={open}
      onToggle={() => setOpen((v) => !v)}
    >
      <TrackedInfoSection
        values={values}
        contactId={contactId}
        editMode={editMode}
        invalidateKeys={invalidateKeys}
        onSaved={onSaved}
        d4Open={open}
      />
    </D4FichaBlock>
  );
}
