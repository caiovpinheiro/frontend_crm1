"use client";

/**
 * Detalhe da campanha na nova interface (D4) — protótipo d4-m2.js `vCampaign`:
 * cabeçalho com as ações do status, resumo (Status, Canal, Mensagem, Público, Criada por),
 * "Funil de entrega", "Falhas por motivo" e "Respostas". A tabela de destinatários abre
 * pelo "Ver dados em tabela" do funil, num painel D4 (com a tabela do funil). O quadro
 * de datas já existia no CRM e fica no fim. O que a API não devolve (tempo até
 * responder, viraram conversa/negócio, lista de quem respondeu, duplicar) aparece
 * como "Dado pendente".
 */
import * as React from "react";
import Link from "next/link";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconBrandWhatsapp,
  IconCalendarX,
  IconChartFunnel,
  IconCircleCheck,
  IconCircleX,
  IconCopy,
  IconMessage2,
  IconPlayerPause,
  IconPlayerPlay,
  IconTable,
  IconRocket,
  IconWorld,
} from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";
import { D4Avatar } from "@/components/crm/d4/d4-avatar";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Panel } from "@/components/crm/d4/d4-panel";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import type { CampaignAction, CampaignDetail, CampaignStats } from "@/features/campaigns/types";
import { nf, rate } from "@/features/campaigns/viz";

import { StatusBadge } from "../campaigns-list-d4";
import { failureReasonInfo } from "./campaign-failure-reasons-d4";

const PENDING = "Dado pendente";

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
  /** Botão de reenvio ("Reenviar para falhas (N)") e a tabela de destinatários (já existiam). */
  retry: React.ReactNode;
  recipients: React.ReactNode;
  /** Template achado entre os aprovados do canal (`/api/whatsapp-template-configs/approved`). */
  templateApproved?: boolean;
  tagLabel: string;
  meta: { label: string; value: string }[];
}

function FunnelRow({ label, sub, count, pct, ratio, tone }: { label: string; sub: string; count: number; pct: string; ratio: number; tone: string }) {
  return (
    <li className="d4-cd-fr">
      <div className="d4-cd-fl">
        <strong>{label}</strong>
        <span className="d4-meta">{sub}</span>
      </div>
      <div className="d4-cd-ft" aria-hidden>
        <span className="d4-cd-fb" data-tone={tone} style={{ width: `${Math.max(ratio, 2)}%` }} />
      </div>
      <div className="d4-cd-fv">
        <strong>{nf(count)}</strong>
        <span className="d4-meta">{pct}</span>
      </div>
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
  const channel = c.channel?.name ?? (c.useLastConversationChannel ? "Último canal conversado" : "Sem canal");
  const message =
    c.type === "TEMPLATE" ? `Template ${c.templateName ?? "—"}` : c.type === "AUTOMATION" ? `Automação ${c.automation?.name ?? ""}`.trim() : "Texto livre";
  const audience = c.segment?.name ?? (p.tagLabel !== "—" ? `Tag ${p.tagLabel}` : "Filtros");
  const reasons = p.stats?.failureReasons ?? [];
  const failBase = Math.max(1, failed, ...reasons.map((r) => r.count));
  const [tableOpen, setTableOpen] = React.useState(false);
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
    <button type="button" className="d4-btn" disabled={p.busy} onClick={() => p.onAction("resume")}>
      <IconPlayerPlay aria-hidden />
      <span>Retomar</span>
    </button>
  ) : null;

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-cd-page min-w-0 overflow-auto">
        <D4PageHeader
          as="header"
          back={{ href: "/campaigns", label: "Campanhas" }}
          title={<span title={c.name}>{c.name}</span>}
          subtitle={[channel, when(c)].filter(Boolean).join(" · ")}
          globalSearch={<D4Cmdk />}
          tools={
            canPause ? (
              <button type="button" className="d4-btn" disabled={p.busy} onClick={() => p.onAction("pause")}>
                <IconPlayerPause aria-hidden />
                <span>Pausar</span>
              </button>
            ) : undefined
          }
          secondaryAction={
            canCancel ? (
              <button type="button" className="d4-btn" disabled={p.busy} onClick={() => p.onAction("cancel")}>
                {c.status === "SCHEDULED" ? <IconCalendarX aria-hidden /> : <IconCircleX aria-hidden />}
                <span>{cancelLabel}</span>
              </button>
            ) : (
              <button type="button" className="d4-btn" disabled title="Duplicar: dado pendente (precisa de rota no backend)">
                <IconCopy aria-hidden />
                <span>Duplicar</span>
              </button>
            )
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
                <dd>
                  <span className="d4-channel-chip" data-d4-channel="whatsapp">
                    {c.channel ? <IconBrandWhatsapp aria-hidden stroke={2} /> : <IconWorld aria-hidden />}
                    <span>{channel}</span>
                  </span>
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
                  )}{" "}
                  · {nf(total)} {total === 1 ? "contato" : "contatos"}
                </dd>
              </div>
              <div>
                <dt>Criada por</dt>
                <dd>
                  {c.createdBy?.name ? (
                    <span className="d4-cd-by">
                      <D4Avatar name={c.createdBy.name} seed={c.createdBy.id} size="xs" srLabel={false} />
                      <span>{c.createdBy.name}</span>
                    </span>
                  ) : (
                    PENDING
                  )}
                </dd>
              </div>
            </dl>
          </section>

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
                <FunnelRow label="Público" sub="Contatos do segmento" count={total} pct="100% do público" ratio={100} tone="a" />
                <FunnelRow label="Enviados" sub={`${rate(sent, total)}% do público`} count={sent} pct={`${rate(sent, total)}% do público`} ratio={rate(sent, total)} tone="b" />
                <FunnelRow label="Entregues" sub={`${rate(delivered, sent)}% de enviados`} count={delivered} pct={`${rate(delivered, total)}% do público`} ratio={rate(delivered, total)} tone="c" />
                <FunnelRow label="Lidos" sub={`${rate(read, delivered)}% de entregues`} count={read} pct={`${rate(read, total)}% do público`} ratio={rate(read, total)} tone="d" />
                <FunnelRow label="Respostas" sub={`${rate(replied, read)}% de lidos`} count={replied} pct={`${rate(replied, total)}% do público`} ratio={rate(replied, total)} tone="e" />
              </ul>
              <button type="button" className="d4-btn d4-cd-tbl" data-variant="ghost" aria-haspopup="dialog" onClick={() => setTableOpen(true)}>
                <IconTable aria-hidden />
                <span>Ver dados em tabela</span>
              </button>
            </section>

            <section className="d4-scard" aria-label="Falhas por motivo">
              <div className="d4-scard-head">
                <span className="d4-scard-ic" data-d4-tone="danger" aria-hidden>
                  <IconAlertTriangle />
                </span>
                <h2 className="d4-cd-h">Falhas por motivo</h2>
                <span className="d4-meta d4-cd-hr">
                  {nf(failed)} de {nf(total)}
                </span>
              </div>
              {failed === 0 ? (
                <p className="d4-ag-hint">Nenhuma falha nesta campanha.</p>
              ) : reasons.length === 0 ? (
                <p className="d4-ag-hint">{PENDING}: a API ainda não devolveu o motivo de cada falha.</p>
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
              </div>
              <div>
                <dt>Tempo até responder</dt>
                <dd>—</dd>
                <dd className="d4-meta">{PENDING}</dd>
              </div>
              <div>
                <dt>Viraram conversa</dt>
                <dd>—</dd>
                <dd className="d4-meta">{PENDING}</dd>
              </div>
              <div>
                <dt>Viraram negócio</dt>
                <dd>—</dd>
                <dd className="d4-meta">{PENDING}</dd>
              </div>
            </dl>
            <ul className="d4-cd-replies" aria-label="Quem respondeu">
              <li className="d4-cd-none">
                <IconMessage2 aria-hidden />
                <span>{PENDING}: a API ainda não devolve quem respondeu nem o texto da resposta. Veja as respostas na Inbox.</span>
              </li>
            </ul>
          </section>

          <D4Panel
            open={tableOpen}
            onOpenChange={setTableOpen}
            size="lg"
            className="d4-cd-panel"
            title="Dados da campanha"
            description={c.name}
            icon={<IconTable className="size-5" aria-hidden />}
          >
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
                      <td>{nf(s.count)}</td>
                      <td>{rate(s.count, total)}%</td>
                      <td>{s.prev === null ? "—" : `${rate(s.count, s.prev)}%`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="d4-cd-data">{p.recipients}</div>
          </D4Panel>

          <section className="d4-scard" aria-label="Dados da campanha">
            <dl className="d4-cd-meta">
              {p.meta.map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>{m.value}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </main>
    </div>
  );
}
