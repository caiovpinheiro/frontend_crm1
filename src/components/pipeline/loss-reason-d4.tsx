"use client";

/**
 * "Marcar como perdido" da nova interface (protótipo d4-c1.js `dlg-c1-perda`).
 * Só apresentação: estado, validação e envio ficam em `loss-reason-dialog.tsx`.
 * Concorrente, nota e tarefa de retorno não têm campo na API: aparecem desligados.
 */

import { IconBriefcase, IconCircleX } from "@tabler/icons-react";

import { D4FootButtons } from "@/components/crm/janelas-d4/foot";
import { D4Callout } from "@/components/crm/d4/d4-callout";
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Checkbox, D4OptionCard, D4OptionGroup } from "@/components/crm/d4/d4-field-controls";
import { FormDialog, FormDialogIcon } from "@/components/ui/form-dialog";

export type LossDealSummary = { title: string; subtitle?: string; value?: string };

export function LossReasonDialogD4({
  open,
  onOpenChange,
  busy,
  title,
  description,
  summary,
  reasons,
  required,
  allowOther,
  selected,
  onSelect,
  customReason,
  onCustomReason,
  canSubmit,
  onSubmit,
  emptyText,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  busy?: boolean;
  title: string;
  description: string;
  summary?: LossDealSummary | null;
  reasons: { id: string; label: string }[];
  required: boolean;
  allowOther: boolean;
  selected: string | null;
  onSelect: (value: string | null) => void;
  customReason: string;
  onCustomReason: (value: string) => void;
  canSubmit: boolean;
  onSubmit: () => void;
  emptyText: string;
}) {
  const option = (value: string, label: string) => (
    <D4OptionCard
      key={value}
      type="radio"
      name="d4-loss-reason"
      title={label}
      checked={selected === value}
      onChange={() => {}}
      // Como na tela atual: clicar de novo na escolhida desmarca (motivo opcional).
      onClick={() => onSelect(selected === value ? null : value)}
    />
  );
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={busy}
      title={title}
      description={description}
      icon={
        <FormDialogIcon>
          <IconCircleX size={22} stroke={1.9} aria-hidden />
        </FormDialogIcon>
      }
      footer={
        <D4FootButtons
          onCancel={() => onOpenChange(false)}
          go="Marcar como perdido"
          onGo={onSubmit}
          disabled={!canSubmit || busy}
        />
      }
    >
      <div className="d4-jan-stack" onClick={(e) => e.stopPropagation()}>
        {summary ? (
          <div className="d4-jan-sum">
            <span className="d4-jan-sum-ic" aria-hidden>
              <IconBriefcase size={20} stroke={1.9} />
            </span>
            <span className="d4-jan-sum-t">
              <b>{summary.title}</b>
              {summary.subtitle ? <span>{summary.subtitle}</span> : null}
            </span>
            {summary.value ? <b className="d4-jan-sum-v">{summary.value}</b> : null}
          </div>
        ) : null}

        {reasons.length > 0 ? (
          <>
            <D4OptionGroup legend="Por que o negócio foi perdido?" hint={required ? undefined : "Opcional."}>
              {reasons.map((r) => option(r.label, r.label))}
              {allowOther ? option("__other__", "Outro…") : null}
            </D4OptionGroup>
            {allowOther && selected === "__other__" ? (
              <D4Field label="Descreva o motivo" required={required}>
                <D4Textarea value={customReason} onChange={(e) => onCustomReason(e.target.value)} rows={2} />
              </D4Field>
            ) : null}
          </>
        ) : allowOther ? (
          <D4Field label="Por que o negócio foi perdido?" required={required} optional={!required}>
            <D4Textarea
              value={customReason}
              onChange={(e) => onCustomReason(e.target.value)}
              placeholder="Ex.: concorrente, orçamento, sem retorno…"
              rows={3}
            />
          </D4Field>
        ) : (
          <D4Callout tone="warning">{emptyText}</D4Callout>
        )}

        <div title="Dado pendente: o CRM ainda não grava o concorrente da perda.">
          <D4Field label="Concorrente" optional disabled hint="Dado pendente: o CRM ainda não grava o concorrente.">
            <D4Input placeholder="Ex.: nome do sistema que o cliente escolheu" />
          </D4Field>
        </div>
        <div title="Dado pendente: o CRM ainda não grava nota junto do motivo da perda.">
          <D4Field label="Nota" optional disabled hint="Dado pendente: o CRM ainda não grava nota junto da perda.">
            <D4Textarea placeholder="O que aprendemos com esta perda?" rows={3} />
          </D4Field>
        </div>
        <div title="Dado pendente: a perda não cria tarefa de retorno no CRM.">
          <D4Checkbox
            label="Criar tarefa de retorno em 90 dias"
            description="Dado pendente: marcar como perdido ainda não cria tarefa."
            disabled
            checked={false}
            onChange={() => {}}
          />
        </div>
      </div>
    </FormDialog>
  );
}
