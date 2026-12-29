"use client";

/**
 * Janela "Como foi a ligação?" da nova interface (protótipo `openTab`, d4-m3.js). O servidor
 * ainda não guarda resultado, nota nem cria a tarefa de retorno: tudo desligado, com o selo
 * junto do rótulo. Por isso ela NÃO abre ao encerrar; por enquanto só aparece na vitrine.
 */
import {
  IconArrowForwardUp,
  IconBan,
  IconCalendarEvent,
  IconCircleX,
  IconClock,
  IconMicrophone,
  IconPhoneOff,
  IconThumbUp,
} from "@tabler/icons-react";

import { D4Callout, D4Checkbox, D4Field, D4Textarea } from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { callDuration } from "./calls-d4";

const PENDING = "Dado pendente: o servidor ainda não guarda o resultado nem a nota da ligação.";

const OUTCOMES = [
  { label: "Interessado", Icon: IconThumbUp },
  { label: "Agendou reunião", Icon: IconCalendarEvent },
  { label: "Retornar depois", Icon: IconClock },
  { label: "Sem interesse", Icon: IconBan },
  { label: "Não atendeu", Icon: IconPhoneOff },
  { label: "Caixa postal", Icon: IconMicrophone },
  { label: "Número errado", Icon: IconCircleX },
  { label: "Transferida", Icon: IconArrowForwardUp },
] as const;

export function CallTabulationD4({
  open,
  onOpenChange,
  who,
  seconds,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  who: string;
  /** Duração em segundos; 0 = não atendida. */
  seconds: number;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm" className="d4-cl-tabdialog">
        <DialogHeader>
          <DialogTitle>Como foi a ligação?</DialogTitle>
          <DialogDescription>
            {who} · {seconds ? `duração ${callDuration(seconds)}` : "não atendida"}. O resultado entra no histórico e nos relatórios.
          </DialogDescription>
        </DialogHeader>
        <DialogClose />
        <D4Callout tone="info">Ainda não é possível guardar o resultado, a nota nem a tarefa de retorno.</D4Callout>
        <fieldset className="d4-fld d4-fld-set" disabled>
          <legend className="d4-fld-label">
            Resultado <D4PendingBadge title={PENDING} />
          </legend>
          <div className="d4-cl-outs">
            {OUTCOMES.map(({ label, Icon }) => (
              <label key={label} className="d4-cl-out">
                <input type="radio" name="d4-call-outcome" className="d4-sr" />
                <span>
                  <Icon aria-hidden />
                  {label}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <D4Field
          disabled
          label={
            <>
              Nota (opcional) <D4PendingBadge title={PENDING} />
            </>
          }
        >
          <D4Textarea rows={3} placeholder="O que foi combinado?" />
        </D4Field>
        <D4Checkbox disabled label="Criar tarefa de retorno para amanhã, às 10h" />
        <DialogFooter>
          <button type="button" className="d4-btn" data-variant="ghost" data-d4-role="cancel" onClick={() => onOpenChange(false)}>
            Tabular depois
          </button>
          <button type="button" className="d4-btn d4-cl-primary" disabled title={PENDING}>
            Salvar tabulação
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
