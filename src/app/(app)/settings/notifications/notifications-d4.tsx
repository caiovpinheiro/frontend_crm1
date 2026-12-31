"use client";

import { IconBell, IconBellRinging, IconMoon } from "@tabler/icons-react";

import { D4Badge, D4SettingsCard } from "@/components/crm/d4";

/**
 * Protótipo d4-s1 Notificações: "O que avisar e por onde" e "Horário
 * silencioso". O backend ainda não guarda avisos por evento e canal nem
 * horário silencioso por pessoa, então os controles ficam no lugar do
 * protótipo, desmarcados e desligados como "Dado pendente". Nada é marcado
 * por padrão: seria estado inventado.
 */
const PENDENTE_MATRIZ =
  "Dado pendente: a escolha de avisos por evento e canal ainda não pode ser salva.";
const PENDENTE_SILENCIO = "Dado pendente: o horário silencioso ainda não está disponível.";
const PENDENTE_TESTE = "Dado pendente: a notificação de teste ainda não está disponível.";

const CANAIS = ["No app", "E-mail", "Push"] as const;

const EVENTOS: { g: string; items: { id: string; label: string; desc: string; na?: number[] }[] }[] = [
  {
    g: "Atendimento",
    items: [
      { id: "conv-new", label: "Nova conversa atribuída a mim", desc: "Quando a distribuição ou um colega passa uma conversa para você" },
      { id: "conv-msg", label: "Mensagem em conversa minha", desc: "Cliente respondeu em uma conversa que está com você" },
      { id: "mention", label: "Menção em nota ou no chat interno", desc: "Alguém escreveu @ com o seu nome" },
      { id: "sla", label: "Tempo de resposta perto do limite", desc: "Faltam poucos minutos para a primeira resposta combinada" },
    ],
  },
  {
    g: "Vendas",
    items: [
      { id: "deal-new", label: "Negócio atribuído a mim", desc: "Um negócio entrou na sua carteira" },
      { id: "deal-stage", label: "Negócio meu mudou de etapa", desc: "Outra pessoa ou uma automação moveu o negócio" },
      { id: "task-due", label: "Tarefa vence hoje", desc: "Um aviso no dia em que a tarefa vence" },
      { id: "deal-won", label: "Negócio ganho pela equipe", desc: "Comemoração no app quando alguém fecha" },
    ],
  },
  {
    g: "Sistema",
    items: [
      { id: "ch-down", label: "Canal desconectado", desc: "WhatsApp, Instagram ou e-mail parou de receber mensagens" },
      { id: "auto-err", label: "Automação com erro", desc: "Um fluxo seu parou de rodar" },
      { id: "digest", label: "Resumo diário", desc: "O que ficou pendente, todo dia útil", na: [0, 2] },
    ],
  },
];

const DIAS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

function Pendente({ why }: { why: string }) {
  return (
    <span className="d4-cj-pendbadge" title={why}>
      <D4Badge tone="warning" className="d4-pend">Dado pendente</D4Badge>
      <span className="sr-only">: {why.replace(/^Dado pendente: /, "")}</span>
    </span>
  );
}

export function NotificationsMatrixD4() {
  return (
    <D4SettingsCard
      icon={IconBell}
      title="O que avisar e por onde"
      className="d4-cj-fullact"
      meta={
        <>
          Marque o canal de cada aviso <Pendente why={PENDENTE_MATRIZ} />
        </>
      }
      actions={
        <span title={PENDENTE_TESTE}>
          <button type="button" className="d4-btn d4-cj-btn-soft" disabled data-d4-pending="">
            <IconBellRinging aria-hidden />
            Testar notificação
          </button>
        </span>
      }
    >
      <div className="d4-cj-mxs" title={PENDENTE_MATRIZ}>
        {EVENTOS.map((g) => (
          <table key={g.g} className="d4-cj-mx" aria-label={`Avisos de ${g.g}`}>
            <thead>
              <tr>
                <th scope="col">{g.g}</th>
                {CANAIS.map((c) => (
                  <th key={c} scope="col" className="d4-cj-mx-c">
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {g.items.map((e) => (
                <tr key={e.id}>
                  <th scope="row">
                    <span className="d4-cj-mx-name">{e.label}</span>
                    <span className="d4-meta">{e.desc}</span>
                  </th>
                  {CANAIS.map((c, i) =>
                    e.na?.includes(i) ? (
                      <td key={c} className="d4-cj-mx-na">
                        <span className="d4-meta" aria-hidden>
                          —
                        </span>
                        <span className="sr-only">{c}: não se aplica</span>
                      </td>
                    ) : (
                      <td key={c}>
                        <label className="d4-cj-nx">
                          <input type="checkbox" className="d4-check" disabled aria-label={`${e.label}: ${c}`} />
                          <span className="d4-cj-nx-l">{c}</span>
                        </label>
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        ))}
      </div>
    </D4SettingsCard>
  );
}

function OptRow({ id, title, desc }: { id: string; title: string; desc: string }) {
  return (
    <div className="d4-sopt">
      <div className="d4-sopt-t">
        <span className="d4-sopt-title" id={id}>
          {title}
        </span>
        <span className="d4-meta">{desc}</span>
      </div>
      <div className="d4-sopt-c">
        <span title={PENDENTE_SILENCIO}>
          <button type="button" role="switch" className="d4-sw" aria-checked={false} aria-labelledby={id} disabled />
        </span>
      </div>
    </div>
  );
}

export function QuietHoursD4() {
  return (
    <D4SettingsCard
      icon={IconMoon}
      title="Horário silencioso"
      className="d4-cj-badgecard"
      meta="Sem som nem push fora do seu expediente"
      actions={<Pendente why={PENDENTE_SILENCIO} />}
    >
      <div className="d4-sform" title={PENDENTE_SILENCIO}>
        <OptRow
          id="d4-q-l"
          title="Silenciar fora do horário"
          desc="Os avisos continuam chegando no sino, sem interromper"
        />
        <div className="d4-sform-2">
          <div className="d4-sfld">
            <label htmlFor="d4-q-from">Das</label>
            <input id="d4-q-from" type="time" disabled />
          </div>
          <div className="d4-sfld">
            <label htmlFor="d4-q-to">Até</label>
            <input id="d4-q-to" type="time" disabled />
          </div>
        </div>
        <div className="d4-sfld">
          <span className="d4-cj-flabel" id="d4-q-days-l">
            Dias inteiros em silêncio
          </span>
          <div className="d4-cj-chips" role="group" aria-labelledby="d4-q-days-l">
            {DIAS.map((d) => (
              <button key={d} type="button" className="d4-chip" aria-pressed={false} disabled>
                {d}
              </button>
            ))}
          </div>
        </div>
        <OptRow
          id="d4-urg-l"
          title="Deixar passar o que é urgente"
          desc="Canal desconectado e tempo de resposta perto do limite avisam mesmo em silêncio"
        />
        <OptRow id="d4-snd-l" title="Som ao chegar mensagem" desc="Um toque curto quando o Bwipo está aberto" />
      </div>
    </D4SettingsCard>
  );
}
