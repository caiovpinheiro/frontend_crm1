"use client";

/**
 * Detalhe da campanha na nova interface (D4) — protótipo d4-m2.js `vCampaign`:
 * cabeçalho com as ações do status, resumo (Status, Canal, Mensagem, Público, Criada por),
 * "Funil de entrega" (com "Ver dados em tabela"), "Falhas por motivo", "Respostas" e
 * "Contatos" (o relatório de destinatários). As datas vão na dica do subtítulo; velocidade
 * e tag, embaixo de Canal e Mensagem. O que a API não devolve (tempo até
 * responder, viraram conversa/negócio, lista de quem respondeu, duplicar) aparece
 * como "Dado pendente".
 */
import * as React from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBrandWhatsapp,
  IconCalendarTime,
  IconCalendarX,
  IconChartFunnel,
  IconCircleCheck,
  IconCircleX,
  IconCopy,
  IconMessage2,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconTable,
  IconRocket,
  IconWorld,
} from "@tabler/icons-react";

import { D4Badge, D4State } from "@/components/crm/d4";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4SeeIn } from "@/components/crm/d4/d4-see-in";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import type { CampaignAction, CampaignDetail, CampaignStats } from "@/features/campaigns/types";
import { nf, rate } from "@/features/campaigns/viz";

import { Progress, StatusBadge } from "../campaigns-list-d4";
import { failureReasonInfo } from "./campaign-failure-reasons-d4";


function when(c: CampaignDetail): string {
  const iso = c.completedAt ?? c.startedAt ?? c.scheduledAt;
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const label = c.completedAt || c.startedAt ? "Enviada em" : "Agendada para";
  return `${label} ${d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} às ${d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`;
}

export interface CampaignDetailD4Props {
  campaign: CampaignDetail;
  stats?: CampaignStats;
  total: number;
  sent: number;
  delivered: number;
  read: number;
  replied: number;
  failed: number;
  busy: boolean;
  onAction: (a: CampaignAction) => void;
  /** Botão de reenvio ("Reenviar para falhas") e a tabela de destinatários (já existiam). */
  retry: React.ReactNode;
  recipients: React.ReactNode;
  /** Filtro dos contatos por status (o mesmo dos chips): as etapas do funil também filtram. */
  recipientFilter?: string;
  onRecipientFilter?: (status: string) => void;
  /** Template achado entre os aprovados do canal (`/api/whatsapp-template-configs/approved`). */
  templateApproved?: boolean;
  tagLabel: string;
  /** Datas da campanha (criada, iniciada, concluída, agendada): dica do subtítulo. */
  dates?: string;
}

type FunnelRowProps = {
  label: string;
  sub: string;
  count: number;
  pct: string;
  ratio: number;
  tone: string;
  /** Filtra os contatos por esta etapa; sem ela a linha só informa (Respostas: a API não filtra). */
  onSelect?: () => void;
  active?: boolean;
};

function FunnelRow({ label, sub, count, pct, ratio, tone, onSelect, active = false }: FunnelRowProps) {
  const body = (
    <>
      <span className="d4-cd-fl">
        <strong>{label}</strong>
        <span className="d4-meta">{sub}</span>
      </span>
      <span className="d4-cd-ft" aria-hidden>
        <span className="d4-cd-fb" data-tone={tone} style={{ width: `${Math.max(ratio, 2)}%` }} />
      </span>
      <span className="d4-cd-fv">
        <strong>{nf(count)}</strong>
        <span className="d4-meta">{pct}</span>
      </span>
    </>
  );
  return (
    <li>
      {onSelect ? (
        <button type="button" className="d4-cd-fr" aria-pressed={active} onClick={onSelect}>
          {body}
        </button>
      ) : (
        <div className="d4-cd-fr">{body}</div>
      )}
    </li>
  );
}

export function CampaignDetailD4(p: CampaignDetailD4Props) {
  const c = p.campaign;
  const { total, sent, delivered, read, replied, failed } = p;
  const canPause = c.status === "SENDING" || c.status === "PROCESSING";
  const canResume = c.status === "PAUSED";
  const canLaunch = c.status === "DRAFT";
  const canCancel = ["DRAFT", "SCHEDULED", "PROCESSING", "SENDING", "PAUSED"].includes(c.status);
  // Protótipo `started(c)`: sem envio não há funil, respostas nem contatos (o servidor só os cria ao enviar).
  const notStarted = c.status === "DRAFT" || c.status === "SCHEDULED";
  const channel = c.channel?.name ?? (c.useLastConversationChannel ? "Último canal conversado" : "Sem canal");
  const message =
    c.type === "TEMPLATE" ? `Template ${c.templateName ?? "—"}` : c.type === "AUTOMATION" ? `Automação ${c.automation?.name ?? ""}`.trim() : "Texto livre";
  const audience = c.segment?.name ?? (p.tagLabel !== "—" ? `Tag ${p.tagLabel}` : "Filtros");
  const pick = (status: string) =>
    p.onRecipientFilter ? { onSelect: () => p.onRecipientFilter?.(status), active: p.recipientFilter === status } : {};
  const reasons = p.stats?.failureReasons ?? [];
  const failBase = Math.max(1, failed, ...reasons.map((r) => r.count));
  const steps = [
    { label: "Público", count: total, prev: null as number | null },
    { label: "Enviados", count: sent, prev: total },
    { label: "Entregues", count: delivered, prev: sent },
    { label: "Lidos", count: read, prev: delivered },
    { label: "Respostas", count: replied, prev: read },
  ];
  const cancelLabel = c.status === "SCHEDULED" ? "Cancelar agendamento" : c.status === "DRAFT" ? "Cancelar campanha" : "Encerrar envio";

  const primary = canLaunch ? (
    <button type="button" className="d4-btn d4-tk-new" data-d4-cta disabled={p.busy} onClick={() => p.onAction("launch")}>
      <IconRocket aria-hidden />
      <span>Lançar</span>
    </button>
  ) : canResume ? (
    <button type="button" className="d4-btn d4-tk-new" data-d4-cta disabled={p.busy} onClick={() => p.onAction("resume")}>
      <IconPlayerPlay aria-hidden />
      <span>Retomar envio</span>
    </button>
  ) : null;

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-cd-page min-w-0 overflow-auto">
        <D4PageHeader
          as="header"
          back={{ href: "/campaigns", label: "Campanhas", text: true, className: "d4-k1-back" }}
          title={<span title={c.name}>{c.name}</span>}
          subtitle={<span title={p.dates || undefined}>{[channel, when(c)].filter(Boolean).join(" · ")}</span>}
          globalSearch={<D4Cmdk />}
          tools={
            canPause ? (
              <button type="button" className="d4-btn" disabled={p.busy} onClick={() => p.onAction("pause")}>
                <IconPlayerPause aria-hidden />
                <span>Pausar</span>
              </button>
            ) : undefined
          }
          extras={
            canCancel ? (
              <button type="button" className="d4-btn" disabled={p.busy} onClick={() => p.onAction("cancel")}>
                {c.status === "SCHEDULED" ? <IconCalendarX aria-hidden /> : <IconCircleX aria-hidden />}
                <span>{cancelLabel}</span>
              </button>
            ) : undefined
          }
          secondaryAction={
            <button type="button" className="d4-btn" disabled title="Dado pendente: ainda não dá para duplicar uma campanha.">
              <IconCopy aria-hidden />
              <span>Duplicar</span>
            </button>
          }
          primary={primary ?? undefined}
        />

        <div className="d4-ag-body">
          <section className="d4-scard d4-cd-sum" aria-label="Resumo da campanha">
            <dl>
              <div>
                <dt>Status</dt>
                <dd>
                  <StatusBadge status={c.status} />
                </dd>
              </div>
              <div>
                <dt>Canal</dt>
                <dd className="d4-cd-msg">
                  <span className="d4-channel-chip" data-d4-channel="whatsapp">
                    {c.channel ? <IconBrandWhatsapp aria-hidden stroke={2} /> : <IconWorld aria-hidden />}
                    <span>{channel}</span>
                  </span>
                  {c.sendRate ? <span className="d4-meta">{nf(c.sendRate)} msgs/s</span> : null}
                </dd>
              </div>
              <div>
                <dt>Mensagem</dt>
                <dd className="d4-cd-msg">
                  <span>{message}</span>
                  {c.type === "TEMPLATE" && p.templateApproved ? (
                    <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
                      Aprovado
                    </D4Badge>
                  ) : null}
                  {p.tagLabel !== "—" ? <span className="d4-meta">Tag {p.tagLabel}</span> : null}
                </dd>
              </div>
              <div>
                <dt>Público</dt>
                <dd>
                  {c.segment?.name ? (
                    <Link href="/campaigns/segments" className="d4-cd-seg">
                      {c.segment.name}
                    </Link>
                  ) : (
                    audience
                  )}
                  {notStarted && total === 0 ? null : ` · ${nf(total)} ${total === 1 ? "contato" : "contatos"}`}
                </dd>
              </div>
              <div>
                <dt>
                  Criada por {c.createdBy?.name ? null : <D4PendingBadge title="Dado pendente: ainda não recebemos quem criou esta campanha." />}
                </dt>
                <dd>
                  {c.createdBy?.name ? (
                    <span className="d4-cd-by">
                      <D4Avatar name={c.createdBy.name} size="xs" srLabel={false} />
                      <span>{c.createdBy.name}</span>
                    </span>
                  ) : (
                    "—"
                  )}
                </dd>
              </div>
            </dl>
            {canResume || c.status === "SENDING" ? <Progress campaign={{ status: c.status, sentCount: sent, failedCount: failed, totalRecipients: total }} /> : null}
          </section>

          {notStarted ? (
            <section className="d4-scard" aria-label="Situação da campanha">
              {c.status === "SCHEDULED" ? (
                <D4State
                  icon={IconCalendarTime}
                  title={when(c) || "Campanha agendada"}
                  text="O funil de entrega, as respostas e a lista de contatos aparecem aqui assim que o envio começar. Até lá, você pode cancelar o agendamento."
                />
              ) : (
                <D4State
                  icon={IconPencil}
                  title="Esta campanha ainda é um rascunho"
                  text="Nada é enviado até você lançar. O funil de entrega, as respostas e a lista de contatos aparecem aqui assim que o envio começar."
                />
              )}
            </section>
          ) : (
            <>
              <div className="d4-cd-two">
                <section className="d4-scard" aria-label="Funil de entrega">
                  <div className="d4-scard-head">
                    <span className="d4-scard-ic" aria-hidden>
                      <IconChartFunnel />
                    </span>
                    <h2 className="d4-cd-h">Funil de entrega</h2>
                    <span className="d4-meta d4-cd-hr">Cada etapa em relação à anterior</span>
                  </div>
                  <ul className="d4-cd-funnel">
                    <FunnelRow label="Público" sub="Contatos do segmento" count={total} pct="100% do público" ratio={100} tone="a" {...pick("")} />
                    <FunnelRow label="Enviados" sub={`${rate(sent, total)}% do público`} count={sent} pct={`${rate(sent, total)}% do público`} ratio={rate(sent, total)} tone="b" {...pick("SENT")} />
                    <FunnelRow label="Entregues" sub={`${rate(delivered, sent)}% de enviados`} count={delivered} pct={`${rate(delivered, total)}% do público`} ratio={rate(delivered, total)} tone="c" {...pick("DELIVERED")} />
                    <FunnelRow label="Lidos" sub={`${rate(read, delivered)}% de entregues`} count={read} pct={`${rate(read, total)}% do público`} ratio={rate(read, total)} tone="d" {...pick("READ")} />
                    <FunnelRow label="Respostas" sub={`${rate(replied, read)}% de lidos`} count={replied} pct={`${rate(replied, total)}% do público`} ratio={rate(replied, total)} tone="e" />
                  </ul>
                  <details className="d4-cd-fdata">
                    <summary>
                      <IconTable aria-hidden />
                      <span>Ver dados em tabela</span>
                    </summary>
                    <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Funil de entrega em tabela">
                      <table className="d4-stbl">
                        <caption className="d4-sr">Funil de entrega de {c.name}</caption>
                        <thead>
                          <tr>
                            <th scope="col">Etapa</th>
                            <th scope="col">Contatos</th>
                            <th scope="col">Do público</th>
                            <th scope="col">Da etapa anterior</th>
                          </tr>
                        </thead>
                        <tbody>
                          {steps.map((s) => (
                            <tr key={s.label}>
                              <th scope="row">{s.label}</th>
                              <td data-label="Contatos">{nf(s.count)}</td>
                              <td data-label="Do público">{rate(s.count, total)}%</td>
                              <td data-label="Da etapa anterior">{s.prev === null ? "—" : `${rate(s.count, s.prev)}%`}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </details>
                </section>

                <section className="d4-scard" aria-label="Falhas por motivo">
                  <div className="d4-scard-head">
                    <span className="d4-scard-ic" data-d4-tone="danger" aria-hidden>
                      <IconAlertTriangle />
                    </span>
                    <h2 className="d4-cd-h">Falhas por motivo</h2>
                    {failed > 0 && reasons.length === 0 ? <D4PendingBadge title="Dado pendente: ainda não recebemos o motivo de cada falha." /> : null}
                    <span className="d4-meta d4-cd-hr">
                      {nf(failed)} de {nf(total)}
                    </span>
                  </div>
                  {failed === 0 ? (
                    <p className="d4-ag-hint">Nenhuma falha nesta campanha.</p>
                  ) : reasons.length === 0 ? (
                    <p className="d4-ag-hint">Os motivos aparecem aqui quando forem informados.</p>
                  ) : (
                    <ul className="d4-cd-reasons">
                      {reasons.map((r) => {
                        const info = failureReasonInfo(r.code, r.reason, r.action);
                        const Icon = info.icon;
                        return (
                          <li key={`${r.code ?? ""}-${r.reason}`}>
                            <div className="d4-cd-rr">
                              <Icon aria-hidden />
                              <strong title={info.label === r.reason ? undefined : r.reason}>{info.label}</strong>
                              <span>{nf(r.count)}</span>
                            </div>
                            <div className="d4-cd-ft" aria-hidden>
                              <span className="d4-cd-fb" data-tone={info.temporary ? "warning" : "danger"} style={{ width: `${Math.max(4, (r.count / failBase) * 100)}%` }} />
                            </div>
                            <p className="d4-meta">{info.text}</p>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  {failed > 0 ? <div className="d4-cd-foot">{p.retry}</div> : null}
                </section>
              </div>

              <section className="d4-scard" aria-label="Respostas">
                <div className="d4-scard-head">
                  <span className="d4-scard-ic" aria-hidden>
                    <IconMessage2 />
                  </span>
                  <h2 className="d4-cd-h">Respostas</h2>
                  <D4PendingBadge title="Dado pendente: ainda não recebemos o tempo até responder nem o que virou conversa ou negócio." />
                  <Link href="/inbox" className="d4-btn d4-cd-hr" data-variant="ghost">
                    <span>Abrir na Inbox</span>
                    <IconArrowRight aria-hidden />
                  </Link>
                </div>
                <dl className="d4-ag-stats d4-cd-stats">
                  <div>
                    <dt>Responderam</dt>
                    <dd>{nf(replied)}</dd>
                    <dd className="d4-meta">{rate(replied, delivered)}% dos entregues</dd>
                    <dd>
                      <D4SeeIn screen="Contatos da campanha" href="#d4-cd-recipients" title="Quem respondeu aparece com “Respondeu” na lista" />
                    </dd>
                  </div>
                  <div>
                    <dt>Tempo até responder</dt>
                    <dd>—</dd>
                  </div>
                  <div>
                    <dt>Viraram conversa</dt>
                    <dd>—</dd>
                  </div>
                  <div>
                    <dt>Viraram negócio</dt>
                    <dd>—</dd>
                  </div>
                </dl>
                <ul className="d4-cd-replies" aria-label="Quem respondeu">
                  <li className="d4-cd-none">
                    <IconMessage2 aria-hidden />
                    <span>Quem respondeu e o texto da resposta estão na Inbox.</span>
                  </li>
                </ul>
              </section>

              {p.recipients}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
