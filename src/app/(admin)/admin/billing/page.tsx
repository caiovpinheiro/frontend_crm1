import { IconCreditCard as CreditCard, IconAlertTriangle as AlertTriangle, IconTrendingUp as TrendingUp } from "@tabler/icons-react";

import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/page-header";
import { apiServerGet } from "@/lib/api-server";

import { AdminD4Switch } from "../../_d4/admin-d4";
import { BillingD4 } from "./billing-d4";
import { formatNumber, formatUsage, pct } from "./billing-format";

export const dynamic = "force-dynamic";

export type MeterDescriptor = { key: string; label?: string };
export type PlanDescriptor = {
  key: string;
  name: string;
  priceUsd: number;
  limits: Record<string, number | null>;
};
export type OrgRow = {
  id: string;
  name: string;
  slug: string;
  status: string;
  subscription: {
    planKey: string;
    status: string;
    stripeSubscriptionId: string | null;
    currentPeriodStart: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    limitsOverride: Record<string, number> | null;
  } | null;
  usage: Record<string, number>;
  limits: Record<string, number | null>;
  overLimit: Record<string, boolean>;
};
export type BillingResponse = {
  organizations: OrgRow[];
  totals: {
    mrrUsd: number;
    orgsActive: number;
    orgsPastDue: number;
    orgsCanceled: number;
  };
  plans: Record<string, PlanDescriptor>;
  meters: MeterDescriptor[];
};

const STATUS_BADGE: Record<
  string,
  { label: string; variant: "success" | "warning" | "destructive" | "secondary" }
> = {
  ACTIVE: { label: "Ativa", variant: "success" },
  TRIALING: { label: "Trial", variant: "secondary" },
  PAST_DUE: { label: "Atrasado", variant: "warning" },
  UNPAID: { label: "Inadimplente", variant: "destructive" },
  CANCELED: { label: "Cancelada", variant: "secondary" },
};

export default async function AdminBillingPage() {
  /**
   * No frontend separado todos os dados de billing vivem no backend.
   * Aqui só agregamos a UI a partir do `/api/admin/billing` (rewrite
   * pro backend). O endpoint já faz o cálculo de `totals` e devolve
   * `plans` + `meters` pra evitar duplicação de tabela de planos.
   */
  const data = await apiServerGet<BillingResponse>("/api/admin/billing");

  if (!data) {
    return (
      <AdminD4Switch d4={<BillingD4 data={null} />}>
      <div className="flex flex-col gap-6">
        <PageHeader
          icon={<CreditCard />}
          eyebrow="Plataforma"
          title="Billing"
          description="Conecte um super-admin para visualizar."
        />
        <div className="rounded-xl border border-border bg-background p-10 text-center text-sm text-muted-foreground">
          Sem permissão ou backend indisponível.
        </div>
      </div>
      </AdminD4Switch>
    );
  }

  const { organizations: rows, totals, plans, meters } = data;
  const { mrrUsd, orgsActive, orgsPastDue } = totals;
  const orgsOverLimit = rows.filter((o) =>
    Object.values(o.overLimit).some((v) => v),
  ).length;

  return (
    <AdminD4Switch d4={<BillingD4 data={data} />}>
    <div className="flex flex-col gap-6">
      <PageHeader
        icon={<CreditCard />}
        eyebrow="Plataforma"
        title="Billing"
        description="Subscriptions, uso por meter no periodo atual e overage por organizacao."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard
          icon={<TrendingUp className="size-4" />}
          label="MRR estimado"
          value={`$${formatNumber(mrrUsd)}`}
          hint="Soma do priceUsd dos planos ativos."
        />
        <SummaryCard
          label="Orgs ativas"
          value={String(orgsActive)}
          hint="Status ACTIVE ou TRIALING."
        />
        <SummaryCard
          icon={<AlertTriangle className="size-4 text-warning" />}
          label="Inadimplentes"
          value={String(orgsPastDue)}
          hint="Status PAST_DUE ou UNPAID."
        />
        <SummaryCard
          icon={<AlertTriangle className="size-4 text-destructive" />}
          label="Excederam limite"
          value={String(orgsOverLimit)}
          hint="Pelo menos 1 meter acima do limite do plano."
        />
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background p-10 text-center">
          <CreditCard className="mx-auto size-10 text-muted-foreground" />
          <h2 className="mt-4 text-lg font-semibold">
            Nenhuma organizacao com billing ainda
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Subscriptions sao criadas via Stripe webhook ou manualmente em
            cada organizacao.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-background shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Organizacao</th>
                <th className="px-4 py-3 text-left font-semibold">Plano</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                {meters.map((m) => (
                  <th
                    key={m.key}
                    className="px-4 py-3 text-right font-semibold"
                  >
                    {m.key.replace(/_/g, " ")}
                  </th>
                ))}
                <th className="px-4 py-3 text-left font-semibold">Renova</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((org) => {
                const sub = org.subscription;
                const planKey = sub?.planKey ?? "free";
                const plan = plans[planKey] ?? plans.free;
                const badge = STATUS_BADGE[sub?.status ?? "CANCELED"] ?? {
                  label: "—",
                  variant: "secondary" as const,
                };
                return (
                  <tr key={org.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-semibold text-foreground">
                          {org.name}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {org.slug}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col">
                        <span className="font-medium">{plan?.name ?? planKey}</span>
                        <span className="text-xs text-muted-foreground">
                          ${plan?.priceUsd ?? 0}/mo
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {sub ? (
                        <Badge variant={badge.variant}>{badge.label}</Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          sem subscription
                        </span>
                      )}
                    </td>
                    {meters.map((m) => {
                      const used = Number(org.usage[m.key] ?? 0);
                      const limit = org.limits[m.key] ?? null;
                      const percent = pct(used, limit);
                      const over = Boolean(org.overLimit[m.key]);
                      return (
                        <td
                          key={m.key}
                          className="px-4 py-3 text-right tabular-nums"
                        >
                          <div className="flex flex-col items-end">
                            <span
                              className={
                                over
                                  ? "font-semibold text-destructive"
                                  : "text-foreground"
                              }
                            >
                              {formatUsage(m.key, used)}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {limit === null
                                ? "ilim."
                                : `de ${formatUsage(m.key, limit)}${
                                    percent !== null ? ` · ${percent}%` : ""
                                  }`}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {sub?.currentPeriodEnd
                        ? new Date(sub.currentPeriodEnd).toLocaleDateString(
                            "pt-BR",
                          )
                        : "—"}
                      {sub?.cancelAtPeriodEnd ? (
                        <Badge variant="warning" className="ml-1">
                          cancela
                        </Badge>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <details className="rounded-xl border border-border bg-background p-4 text-sm">
        <summary className="cursor-pointer font-medium text-foreground">
          Tabela de planos
        </summary>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {Object.values(plans).map((p) => (
            <div
              key={p.key}
              className="rounded-lg border border-border bg-muted/20 p-3"
            >
              <div className="mb-2 flex items-baseline justify-between">
                <span className="font-semibold">{p.name}</span>
                <span className="text-xs text-muted-foreground">
                  ${p.priceUsd}/mo
                </span>
              </div>
              <ul className="space-y-1 text-xs text-muted-foreground">
                {Object.entries(p.limits).map(([k, v]) => (
                  <li key={k}>
                    <span className="font-medium text-foreground">
                      {k.replace(/_/g, " ")}
                    </span>
                    : {v === null ? "ilim." : formatUsage(k, v)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </div>
    </AdminD4Switch>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  hint,
}: {
  icon?: React.ReactNode;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-background p-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground">
        {icon}
        {label}
      </div>
      <div className="mt-2 text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-muted-foreground">{hint}</div>
    </div>
  );
}
