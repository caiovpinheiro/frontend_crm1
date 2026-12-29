import { IconCalendarX, IconCircleX } from "@tabler/icons-react";

import type { ConfirmOptions } from "@/components/ui/confirm-dialog";
import type { CampaignStatus } from "@/features/campaigns/types";
import { nf } from "@/features/campaigns/viz";

/**
 * Confirmação de Encerrar/Cancelar campanha (protótipo "Encerrar o envio?"): quantos deixam de
 * receber, o que acontece com as mensagens já enviadas e a saída por Pausar. Só o texto muda
 * com a situação; a ação é a mesma.
 */
export function campaignCancelConfirm({
  name,
  status,
  pending,
  sent,
}: {
  name: string;
  status: CampaignStatus;
  pending: number;
  sent: number;
}): ConfirmOptions {
  const scheduled = status === "SCHEDULED";
  const draft = status === "DRAFT";
  const running = status === "SENDING" || status === "PROCESSING";
  const verb = scheduled ? "cancelar o agendamento de" : draft ? "cancelar" : "encerrar";
  const consequences = [
    pending > 0
      ? `${nf(pending)} ${pending === 1 ? "contato da fila não vai" : "contatos da fila não vão"} receber a mensagem.`
      : null,
    sent > 0
      ? sent === 1
        ? "A mensagem já enviada não é cancelada."
        : `As ${nf(sent)} mensagens já enviadas não são canceladas.`
      : null,
    sent > 0
      ? "Não dá para retomar. Para enviar ao restante, crie outra campanha."
      : "Não dá para retomar. Para enviar, crie outra campanha.",
  ].filter((line): line is string => line !== null);

  return {
    title: scheduled ? "Cancelar o agendamento?" : draft ? "Cancelar a campanha?" : "Encerrar o envio?",
    description: (
      <>
        Você está prestes a {verb} <strong>{name}</strong>.
      </>
    ),
    consequences,
    extra: running ? <p className="d4-cd-hint">Se a ideia é só dar um tempo, use Pausar: a fila fica guardada.</p> : undefined,
    icon: scheduled ? <IconCalendarX size={24} /> : <IconCircleX size={24} />,
    confirmLabel: scheduled ? "Cancelar agendamento" : draft ? "Cancelar campanha" : "Encerrar envio",
    cancelLabel: running ? "Continuar enviando" : "Voltar",
    destructive: true,
  };
}
