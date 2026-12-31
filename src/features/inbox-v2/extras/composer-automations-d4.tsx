"use client";

/**
 * Engrenagem do campo de mensagem na nova interface (D4) — cópia do protótipo
 * (d4-jobs.js `btn`): ícone de automação com o número de automações do
 * contato; abre a janela "Automações de {contato}". Substitui o robô da barra.
 *
 * Mesmas chamadas do robô: GET /api/contacts/:id/active-automations (contagem)
 * e a janela do "Executar automação" (AgentAutomationPickerModal → D4).
 */
import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconSettingsAutomation } from "@tabler/icons-react";

import { useContactActiveAutomations } from "@/features/inbox-v2/hooks";

import { AgentAutomationPickerModal } from "./agent-automation-picker-modal";

export function ComposerAutomationsButtonD4({
  contactId,
  contactName = null,
  conversationId = null,
  dealId = null,
  head = false,
}: {
  contactId: string;
  contactName?: string | null;
  conversationId?: string | null;
  dealId?: string | null;
  /** Cópia do cabeçalho da conversa (só no celular); sem ela, a do campo de mensagem. */
  head?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const { data: active = [] } = useContactActiveAutomations(contactId);
  const total = active.length;
  const running = active.filter((a) => a.status !== "PAUSED").length;
  const paused = total - running;
  const label = total
    ? `Automações do contato: ${running} rodando${paused ? `, ${paused} pausada${paused > 1 ? "s" : ""}` : ""}`
    : "Automações do contato: nenhuma rodando";

  return (
    <>
      <D4Tip>
        <button
          type="button"
          className={head ? "d4-btn d4-ix-tool d4-ix-auto" : "d4-cp-auto"}
          data-variant={head ? "icon" : undefined}
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-label={label}
          title={total ? `Automações (${total})` : "Automações"}
          onClick={() => setOpen(true)}
        >
          <IconSettingsAutomation aria-hidden />
          {total ? (
            <span className="d4-cp-auto-n" aria-hidden="true" data-paused={running ? undefined : ""}>
              {total}
            </span>
          ) : null}
        </button>
      </D4Tip>
      <AgentAutomationPickerModal
        open={open}
        onClose={() => setOpen(false)}
        conversationId={conversationId}
        contactId={contactId}
        dealId={dealId}
        contactName={contactName}
      />
    </>
  );
}
