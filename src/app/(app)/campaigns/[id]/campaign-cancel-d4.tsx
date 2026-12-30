/**
 * Texto da confirmação de encerrar campanha na D4 (protótipo d4-m2.js `openStop`).
 * Uma só chamada (`POST /campaigns/:id/cancel`) atende envio, agendamento e rascunho; cada frase
 * foi conferida no servidor (api/campaigns/[id]/cancel, resume e launch).
 */
import { IconCalendarX, IconCircleX } from "@tabler/icons-react";

import type { ConfirmOptions } from "@/components/ui/confirm-dialog";
import type { CampaignDetail } from "@/features/campaigns/types";

export function cancelCampaignPrompt(c: Pick<CampaignDetail, "name" | "status">): ConfirmOptions {
  const common = { destructive: true, closeButton: true, cancelLabel: "Voltar", icon: <IconCircleX size={24} stroke={2} /> };
  if (c.status === "DRAFT")
    return {
      ...common,
      title: "Cancelar a campanha?",
      description: (
        <>
          Você está prestes a cancelar <strong>{c.name}</strong>.
        </>
      ),
      consequences: ["A campanha não vai ser enviada.", "Não dá para lançar depois. Para enviar, crie outra campanha."],
      confirmLabel: "Cancelar campanha",
    };
  if (c.status === "SCHEDULED")
    return {
      ...common,
      icon: <IconCalendarX size={24} stroke={2} />,
      title: "Cancelar o agendamento?",
      description: (
        <>
          Você está prestes a cancelar o agendamento de <strong>{c.name}</strong>.
        </>
      ),
      consequences: [
        "A campanha não vai ser enviada na data marcada.",
        "Ela não volta a ser rascunho. Para enviar, crie outra campanha.",
      ],
      confirmLabel: "Cancelar agendamento",
    };
  return {
    ...common,
    title: "Encerrar o envio?",
    description: (
      <>
        Você está prestes a encerrar <strong>{c.name}</strong>.
      </>
    ),
    consequences: [
      // Com a fila ainda sendo montada, o servidor pode seguir com parte dela (campaigns-worker.ts:763).
      c.status === "PROCESSING"
        ? "O envio é interrompido. Alguns contatos ainda podem receber."
        : "Os contatos que ainda estão na fila não vão receber a mensagem.",
      "As mensagens já enviadas não são canceladas.",
      "Não dá para retomar. Para enviar ao restante, crie outra campanha.",
    ],
    // Só em SENDING: pausar enquanto a fila ainda é montada (PROCESSING) interrompe a montagem no servidor.
    extra: c.status === "SENDING" ? <p className="d4-meta">Se a ideia é só dar um tempo, use Pausar: a fila fica guardada.</p> : undefined,
    cancelLabel: c.status === "PAUSED" ? "Voltar" : "Continuar enviando",
    confirmLabel: "Encerrar envio",
  };
}
