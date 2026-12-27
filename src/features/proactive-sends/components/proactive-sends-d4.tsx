"use client";

import { IconCircleCheck, IconHandStop, IconList, IconShieldCheck } from "@tabler/icons-react";

import { D4Badge, D4Callout, D4SettingsCard, D4Switch, type D4Tone } from "@/components/crm/d4";

/** Na nova interface, sem os termos de programador da lista comum. */
const PLAIN_TEXT: Record<string, string> = {
  "Formulário (flow) e modelo enviados pelo agente de IA": "Formulário e modelo enviados pelo agente de IA",
  "Envio por integração externa (token de API, ex.: n8n)": "Envio por integrações externas (por exemplo, n8n)",
};

/**
 * Envios proativos na nova interface. Sem par no protótipo: segue o padrão das
 * Configurações (cartão com ícone, título, contexto e a chave na linha, como
 * "Exigir motivo" em Motivos de perda). Só apresentação.
 */
export function ProactiveSendsD4({
  label,
  tone,
  stopped,
  meta,
  readable,
  pending,
  stopList,
  keepList,
  onToggle,
}: {
  label: string;
  tone: D4Tone;
  stopped: boolean;
  meta: string;
  readable: boolean;
  pending: boolean;
  stopList: readonly string[];
  keepList: readonly string[];
  onToggle: (next: boolean) => void;
}) {
  return (
    <>
      <D4SettingsCard
        icon={stopped ? IconHandStop : IconCircleCheck}
        title="Envios proativos"
        meta={meta}
        actions={
          <D4Badge tone={tone}>
            <span data-testid="proactive-sends-state">{label}</span>
          </D4Badge>
        }
        foot="O que estiver pendente quando você parar fica retido, não é apagado. Ao retomar, sai o que ainda estiver dentro da validade; o que passou do prazo é descartado e registrado, nunca enviado atrasado."
      >
        <D4Switch
          label="Parar envios proativos"
          description="Vale para toda a organização. Pede um motivo antes de mudar."
          checked={stopped}
          disabled={pending || !readable}
          onCheckedChange={onToggle}
        />
        {!readable ? (
          <D4Callout tone="warning">
            O servidor não conseguiu ler o estado agora. Por segurança, os envios proativos ficam retidos até a leitura
            voltar. Respostas e atendentes não são afetados.
          </D4Callout>
        ) : null}
      </D4SettingsCard>
      <div className="d4-s2-cols">
        <D4SettingsCard icon={IconList} title="O que para quando acionado">
          <ul className="d4-s2-bullets">
            {stopList.map((t) => (
              <li key={t}>{PLAIN_TEXT[t] ?? t}</li>
            ))}
          </ul>
        </D4SettingsCard>
        <D4SettingsCard icon={IconShieldCheck} title="O que continua funcionando">
          <ul className="d4-s2-bullets">
            {keepList.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </D4SettingsCard>
      </div>
    </>
  );
}
