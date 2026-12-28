"use client";

import * as React from "react";
import { IconHandStop, IconPlayerPlay } from "@tabler/icons-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import { D4Callout, D4Checkbox, D4Field, D4Textarea } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import {
  FormDialog,
  FormDialogIcon,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";

import { REASON_MAX, validateToggleDraft } from "../rules";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Estado pedido: true = parar envios proativos; false = retomar. */
  nextStopped: boolean;
  /** Envia o pedido; lança em erro (mensagem já tratada por quem chama). */
  onSubmit: (reason: string) => Promise<void>;
};

/**
 * Pede motivo (vai para a trilha) e confirmação explícita antes de mudar o
 * kill switch. Quem abre remonta o componente (`key`) a cada abertura, então
 * o formulário sempre começa vazio.
 */
export function ProactiveSendsToggleDialog({ open, onOpenChange, nextStopped, onSubmit }: Props) {
  const [reason, setReason] = React.useState("");
  const [confirmed, setConfirmed] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const d4 = useUiD4Active();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const invalid = validateToggleDraft({ reason, confirmed });
    if (invalid) return setError(invalid);
    setError(null);
    setSubmitting(true);
    try {
      await onSubmit(reason.trim());
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível alterar os envios proativos.");
    } finally {
      setSubmitting(false);
    }
  }

  const ready = validateToggleDraft({ reason, confirmed }) === null;
  const title = nextStopped ? "Parar envios proativos?" : "Retomar envios proativos?";
  const confirmText = nextStopped
    ? "Entendo que nenhum envio proativo desta organização vai sair até alguém retomar. O que estiver pendente fica retido e é descartado se passar da validade."
    : "Entendo que os envios proativos voltam a sair agora, inclusive os que ficaram retidos dentro da validade.";

  if (d4) {
    return (
      <FormDialog
        open={open}
        onOpenChange={onOpenChange}
        busy={submitting}
        size="sm"
        title={title}
        description="A mudança vale para toda a organização e fica registrada com o seu nome e o motivo."
        footer={
          <>
            <ButtonGlass
              variant="glass"
              className="d4-btn-p"
              data-d4-role="cancel"
              onClick={() => onOpenChange(false)}
              disabled={submitting}
            >
              Cancelar
            </ButtonGlass>
            <ButtonGlass
              variant={nextStopped ? "danger" : "primary"}
              className="d4-btn-p"
              type="submit"
              form="proactive-sends-form"
              disabled={submitting || !ready}
            >
              {submitting ? "Aplicando…" : nextStopped ? "Parar envios proativos" : "Retomar envios proativos"}
            </ButtonGlass>
          </>
        }
      >
        <form id="proactive-sends-form" onSubmit={submit} className="flex flex-col gap-4">
          <D4Field label="Motivo" required hint="Não escreva dados de clientes: o motivo vai para a trilha de auditoria.">
            <D4Textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              maxLength={REASON_MAX}
              rows={3}
              placeholder="Ex.: campanha com texto errado saindo; régua revisada e aprovada"
            />
          </D4Field>
          <D4Checkbox label={confirmText} checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          {error ? <D4Callout tone="danger">{error}</D4Callout> : null}
        </form>
      </FormDialog>
    );
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={submitting}
      title={title}
      description="A mudança vale para toda a organização e fica registrada com o seu nome e o motivo."
      icon={
        <FormDialogIcon>
          {nextStopped ? <IconHandStop className="size-4" /> : <IconPlayerPlay className="size-4" />}
        </FormDialogIcon>
      }
      footer={
        <>
          <ButtonGlass
            variant="glass"
            className={formDialogCancelClass}
            onClick={() => onOpenChange(false)}
            disabled={submitting}
          >
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            variant="primary"
            className={formDialogPrimaryClass}
            type="submit"
            form="proactive-sends-form"
            disabled={submitting || !ready}
          >
            {submitting ? "Aplicando…" : nextStopped ? "Parar envios proativos" : "Retomar envios proativos"}
          </ButtonGlass>
        </>
      }
    >
      <form id="proactive-sends-form" onSubmit={submit} className="flex flex-col gap-4">
        <div>
          <label htmlFor="proactive-sends-reason" className={formLabelClass}>
            Motivo *
          </label>
          <textarea
            id="proactive-sends-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={REASON_MAX}
            rows={3}
            placeholder="Ex.: campanha com texto errado saindo; régua revisada e aprovada"
            className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm"
          />
          <p className="mt-1 text-[12px] text-muted-foreground">
            Não escreva dados de clientes: o motivo vai para a trilha de auditoria.
          </p>
        </div>
        <label className="flex items-start gap-2.5 text-[13px] text-foreground">
          <input
            type="checkbox"
            checked={confirmed}
            onChange={(e) => setConfirmed(e.target.checked)}
            className="mt-0.5 size-4 shrink-0"
          />
          <span>{confirmText}</span>
        </label>
        {error ? (
          <p role="alert" className="rounded-xl bg-destructive/10 px-3 py-2 text-[12.5px] text-destructive">
            {error}
          </p>
        ) : null}
      </form>
    </FormDialog>
  );
}
