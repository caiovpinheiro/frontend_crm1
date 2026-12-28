"use client";

/**
 * Faturamento (/admin/billing) na nova interface (D4), copiado do protótipo #/billing:
 * cabeçalho com "Só super-admin", 4 números, busca + filtro por status em chips, uma
 * organização por cartão com o uso de cada medidor em barra e a tabela de planos em cartão.
 * Os dados são os mesmos do /api/admin/billing da clássica (nada é calculado a mais além da
 * ordem: quem excede limite e quem está inadimplente aparece primeiro, como no protótipo).
 */
import * as React from "react";
import {
  IconAlertTriangle,
  IconBuilding,
  IconCalendarEvent,
  IconCash,
  IconChartBar,
  IconGauge,
  IconPaperclip,
  IconPhone,
  IconReceipt,
  IconSearch,
  IconSend,
  IconSparkles,
  IconTrendingUp,
  IconUsers,
  type Icon,
} from "@tabler/icons-react";

import { D4Badge, D4Kpi, D4State, type D4Tone } from "@/components/crm/d4";
import { adminHeaderSlots } from "@/app/(admin)/_d4/admin-d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

import type { BillingResponse, OrgRow, PlanDescriptor } from "./page";
import { formatNumber, formatUsageD4 as formatUsage, pctD4 as pct } from "./billing-format";

const ST: Record<string, [D4Tone, string]> = {
  ACTIVE: ["success", "Ativa"],
  TRIALING: ["info", "Trial"],
  PAST_DUE: ["warning", "Atrasado"],
  UNPAID: ["danger", "Inadimplente"],
  CANCELED: ["neutral", "Cancelada"],
};
const FILTERS: [string, string][] = [
  ["all", "Todas"],
  ["ACTIVE", "Ativas"],
  ["TRIALING", "Trial"],
  ["PAST_DUE", "Atrasadas"],
  ["UNPAID", "Inadimplentes"],
  ["CANCELED", "Canceladas"],
  ["none", "Sem assinatura"],
];
const METER_ICON: Record<string, Icon> = {
  messages_sent: IconSend,
  ai_tokens: IconSparkles,
  contacts_active: IconUsers,
  storage_bytes: IconPaperclip,
  campaign_recipients: IconChartBar,
  whatsapp_call_minutes: IconPhone,
};

const meterLabel = (m: { key: string; label?: string }) => m.label ?? m.key.replace(/_/g, " ");
/** Como no protótipo: plano sem preço é "Grátis"; o Enterprise é fechado em contrato (o cadastro de planos traz 0). */
const price = (p?: PlanDescriptor) => (p?.priceUsd ? `US$ ${formatNumber(p.priceUsd)}/mês` : p?.key === "enterprise" ? "Sob contrato" : "Grátis");
const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
const listBr = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}` : (xs[0] ?? ""));
const statusOf = (o: OrgRow) => o.subscription?.status ?? null;
const overKeys = (o: OrgRow) => Object.keys(o.overLimit).filter((k) => o.overLimit[k]);
const isDue = (o: OrgRow) => statusOf(o) === "PAST_DUE" || statusOf(o) === "UNPAID";

export function BillingD4({ data }: { data: BillingResponse | null }) {
  const [q, setQ] = React.useState("");
  const [seg, setSeg] = React.useState("all");

  const header = (
    <D4PageHeader
      as="header"
      title="Faturamento"
      subtitle="Plataforma · assinaturas, uso no período atual e excedentes por organização"
      {...adminHeaderSlots()}
    />
  );

  if (!data) {
    return (
      <>
        {header}
        <D4State kind="denied" title="Faturamento indisponível" text="Só um super-admin vê esta tela. Se a sua conta tem esse acesso, tente de novo em alguns minutos." />
      </>
    );
  }

  const { organizations: rows, totals, plans, meters } = data;
  const over = rows.filter((o) => overKeys(o).length > 0).length;
  const count = (k: string) => (k === "all" ? rows.length : rows.filter((o) => (k === "none" ? !o.subscription : statusOf(o) === k)).length);
  const needle = q.trim().toLowerCase();
  const list = rows
    .filter((o) => (seg === "all" || (seg === "none" ? !o.subscription : statusOf(o) === seg)) && (!needle || `${o.name} ${o.slug}`.toLowerCase().includes(needle)))
    .map((o, i) => ({ o, i, rank: (overKeys(o).length ? 0 : 2) + (isDue(o) ? 0 : 1) }))
    .sort((a, b) => a.rank - b.rank || a.i - b.i)
    .map((x) => x.o);
  const unlimited = meters.filter((m) => Object.values(plans).every((p) => p.limits[m.key] == null));

  return (
    <>
      {header}
      <section className="d4-ag-kpis" aria-label="Resumo">
        <D4Kpi icon={<IconCash aria-hidden />} label="MRR estimado" value={`US$ ${formatNumber(totals.mrrUsd)}`} hint="soma dos planos ativos" />
        <D4Kpi icon={<IconBuilding aria-hidden />} label="Organizações ativas" value={
            <>
              {totals.orgsActive} <span className="d4-k1-bi-of">de {rows.length}</span>
            </>
          } hint="ativas ou em trial" />
        <D4Kpi
          icon={<IconAlertTriangle aria-hidden />}
          tone={totals.orgsPastDue ? "warning" : "neutral"}
          label="Inadimplentes"
          value={String(totals.orgsPastDue)}
          hint={
            totals.orgsPastDue ? "pagamento atrasado ou em aberto" : "tudo em dia"
          }
        />
        <D4Kpi
          icon={<IconTrendingUp aria-hidden />}
          tone={over ? "danger" : "neutral"}
          label="Excederam limite"
          value={String(over)}
          hint="ao menos 1 medidor acima do plano"
        />
      </section>

      <div className="d4-ag-tools">
        <label className="d4-search d4-k1-bi-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar organização ou identificador"
            aria-label="Buscar organização ou identificador"
            autoComplete="off"
          />
        </label>
        <div className="d4-ag-filters" role="group" aria-label="Filtrar por status da assinatura">
          {FILTERS.map(([k, label]) => {
            const n = count(k);
            // Como no protótipo: filtro sem nenhuma organização some, menos "Todas" e o que está marcado.
            if (!n && k !== "all" && seg !== k) return null;
            return (
              <button key={k} type="button" className="d4-tchip" aria-pressed={seg === k} onClick={() => setSeg(k)}>
                {label} <span className="d4-ag-n">{n}</span>
              </button>
            );
          })}
        </div>
      </div>

      {rows.length === 0 ? (
        <D4State icon={IconBuilding} title="Nenhuma organização com assinatura ainda" text="As assinaturas são criadas pelo Stripe ou manualmente em cada organização." />
      ) : list.length === 0 ? (
        <D4State
          kind="noresults"
          title={needle ? `Nenhuma organização para “${q.trim()}”` : "Nenhuma organização neste filtro"}
          text="Confira a grafia ou mostre todas."
          actions={
            <button
              type="button"
              className="d4-btn"
              onClick={() => {
                setQ("");
                setSeg("all");
              }}
            >
              Mostrar todas
            </button>
          }
        />
      ) : (
        <ul className="d4-ag-cards d4-k1-bi-orgs" aria-label="Organizações">
          {list.map((o) => (
            <OrgCardD4 key={o.id} o={o} plans={plans} meters={meters} />
          ))}
        </ul>
      )}

      <section className="d4-scard d4-k1-bi-plans" aria-labelledby="d4-k1-bi-plans-t">
        <header className="d4-k1-bi-ph">
          <span className="d4-scard-ic" aria-hidden>
            <IconReceipt />
          </span>
          <h2 id="d4-k1-bi-plans-t">Tabela de planos</h2>
          <span className="d4-k1-bi-meta">limites por período</span>
        </header>
        <ul className="d4-k1-bi-pgrid">
          {Object.values(plans).map((p) => {
            const ks = Object.keys(p.limits).filter((k) => !unlimited.some((m) => m.key === k));
            return (
              <li key={p.key} className="d4-k1-bi-plan">
                <div className="d4-k1-bi-plan-h">
                  <strong>{p.name}</strong>
                  <span className="d4-k1-bi-meta d4-k1-num">{price(p)}</span>
                </div>
                {ks.length ? (
                  <dl className="d4-k1-bi-lim">
                    {ks.map((k) => {
                      const v = p.limits[k];
                      const m = meters.find((x) => x.key === k);
                      return (
                        <div key={k}>
                          <dt>{m ? meterLabel(m) : k.replace(/_/g, " ")}</dt>
                          <dd className="d4-k1-num">{v === null ? "sem limite" : formatUsage(k, v)}</dd>
                        </div>
                      );
                    })}
                  </dl>
                ) : (
                  <p className="d4-k1-bi-meta">Sem limite em nenhum medidor</p>
                )}
              </li>
            );
          })}
        </ul>
        {unlimited.length ? (
          <p className="d4-k1-bi-meta">
            {listBr(unlimited.map((m, i) => (i ? lowerFirst(meterLabel(m)) : meterLabel(m))))} não {unlimited.length === 1 ? "tem" : "têm"} limite em nenhum plano; {unlimited.length === 1 ? "conta" : "contam"} no uso para excedente.
          </p>
        ) : null}
      </section>
    </>
  );
}

function OrgCardD4({ o, plans, meters }: { o: OrgRow; plans: BillingResponse["plans"]; meters: BillingResponse["meters"] }) {
  const sub = o.subscription;
  const plan = plans[sub?.planKey ?? "free"] ?? plans.free;
  const st = sub ? (ST[sub.status] ?? ["neutral", "—"]) : null;
  const ov = overKeys(o);
  const nameId = `d4-k1-bi-${o.id}`;
  const end = sub?.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString("pt-BR") : null;
  return (
    <li className="d4-scard d4-ag-card d4-k1-bi-org" aria-labelledby={nameId} data-over={ov.length ? "" : undefined}>
      <div className="d4-ag-top">
        <span className="d4-scard-ic d4-ag-ic" data-d4-tone={ov.length ? "danger" : isDue(o) ? "warning" : undefined} aria-hidden>
          <IconBuilding />
        </span>
        {st ? <D4Badge tone={st[0]}>{st[1]}</D4Badge> : <span className="d4-k1-bi-meta">Sem assinatura</span>}
        {sub?.cancelAtPeriodEnd ? (
          <D4Badge tone="warning" icon={<IconCalendarEvent aria-hidden />}>
            Cancela ao fim do período
          </D4Badge>
        ) : null}
      </div>
      <div>
        <h2 className="d4-ag-name" id={nameId}>
          {o.name}
        </h2>
        <p className="d4-ag-goal">
          {o.slug} · Plano {plan?.name ?? sub?.planKey ?? "free"} · {price(plan)}
        </p>
      </div>
      {ov.length ? (
        <p className="d4-k1-bi-err">
          <IconAlertTriangle aria-hidden />
          <span>
            Acima do limite em{" "}
            {ov
              .map((k) => {
                const m = meters.find((x) => x.key === k);
                return lowerFirst(m ? meterLabel(m) : k.replace(/_/g, " "));
              })
              .join(" e ")}
          </span>
        </p>
      ) : null}
      <dl className="d4-k1-bi-use">
        {meters.map((m) => {
          const used = Number(o.usage[m.key] ?? 0);
          const limit = o.limits[m.key] ?? null;
          const percent = pct(used, limit);
          const isOver = Boolean(o.overLimit[m.key]);
          const MIcon = METER_ICON[m.key] ?? IconGauge;
          return (
            <div key={m.key} data-over={isOver ? "" : undefined}>
              <dt>
                <MIcon aria-hidden />
                <span>{meterLabel(m)}</span>
              </dt>
              <dd>
                <span className="d4-k1-num d4-k1-bi-v">{formatUsage(m.key, used)}</span>
                <span className="d4-k1-bi-meta d4-k1-num">
                  {limit === null ? "sem limite" : `de ${formatUsage(m.key, limit)}${percent !== null ? ` · ${percent}%` : ""}`}
                </span>
                {percent !== null ? (
                  <span className="d4-k1-bi-meter" role="img" aria-label={`${meterLabel(m)}: ${percent}% do limite`}>
                    <span style={{ width: `${Math.min(100, percent)}%` }} data-tone={isOver ? "danger" : percent >= 80 ? "warning" : undefined} />
                  </span>
                ) : null}
              </dd>
            </div>
          );
        })}
      </dl>
      <div className="d4-scard-foot">
        <span className="d4-k1-bi-meta d4-k1-bi-renew">
          <IconCalendarEvent aria-hidden />
          {end ? `${sub?.cancelAtPeriodEnd ? "Encerra em" : "Renova em"} ${end}` : "Sem renovação"}
        </span>
      </div>
    </li>
  );
}
