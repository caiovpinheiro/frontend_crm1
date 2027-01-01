"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  IconBriefcase,
  IconChecklist,
  IconChevronRight,
  IconHourglassHigh,
  IconMessage,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { EmptyState } from "@/components/crm/empty-state";
import { StatCard } from "@/components/crm/stat-card";
import { D4Kpi } from "@/components/crm/d4/d4-kpi";
import { D4State } from "@/components/crm/d4/d4-state";
import { PainelCard } from "@/components/crm/dashboard/painel-block";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";
import { ChartCard } from "@/components/crm/chart-card";
import { formatNumber, textMatchesQuery } from "@/features/dashboard-v2/format";
import type { DashboardMeData, DashboardMeInboundDeal, DashboardMeItem } from "@/features/dashboard-v2/api";
import type { OperatorWidgetId } from "@/features/dashboard-v2/use-dashboard-widget-order";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

export function OperatorDashboardWidget({
  id,
  data,
  search,
}: {
  id: OperatorWidgetId;
  data: DashboardMeData;
  search: string;
}) {
  const d4 = useUiD4Active();
  const q = search;
  const conversations = data.conversations.items.filter(
    (item) =>
      textMatchesQuery(item.title, q) ||
      textMatchesQuery(item.subtitle, q) ||
      textMatchesQuery(item.meta, q),
  );
  const tasks = data.activities.items.filter(
    (item) =>
      textMatchesQuery(item.title, q) ||
      textMatchesQuery(item.subtitle, q) ||
      textMatchesQuery(item.meta, q),
  );
  const stalled = data.stalled.items.filter(
    (item) =>
      textMatchesQuery(item.title, q) ||
      textMatchesQuery(item.subtitle, q) ||
      textMatchesQuery(item.meta, q),
  );

  switch (id) {
    case "kpis":
      if (d4) {
        return (
          <div className="d4-dz-kpi-grid" data-cols="3">
            <Link href="/inbox?tab=esperando" className="d4-est-kpi">
              <D4Kpi
                icon={<IconMessage />}
                label="Aguardando você"
                value={formatNumber(data.conversations.total)}
                hint="conversas sem resposta"
              />
            </Link>
            <Link href="/activities" className="d4-est-kpi">
              <D4Kpi
                icon={<IconChecklist />}
                label="Tarefas"
                value={formatNumber(data.activities.overdue + data.activities.today)}
                hint={`${formatNumber(data.activities.overdue)} atrasadas · ${formatNumber(data.activities.today)} hoje`}
              />
            </Link>
            <Link href="/pipeline" className="d4-est-kpi">
              <D4Kpi
                icon={<IconHourglassHigh />}
                label="Parados com você"
                value={formatNumber(data.stalled.total)}
                hint="negócios sem movimento"
              />
            </Link>
          </div>
        );
      }
      return (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
          <KpiLink href="/inbox?tab=esperando">
            <StatCard
              icon={<IconMessage size={18} />}
              label="Aguardando você"
              value={formatNumber(data.conversations.total)}
              accent="warning"
              caption="conversas sem resposta"
            />
          </KpiLink>
          <KpiLink href="/activities">
            <StatCard
              icon={<IconChecklist size={18} />}
              label="Tarefas"
              value={formatNumber(data.activities.overdue + data.activities.today)}
              accent="danger"
              caption={`${formatNumber(data.activities.overdue)} atrasadas · ${formatNumber(data.activities.today)} hoje`}
            />
          </KpiLink>
          <KpiLink href="/pipeline">
            <StatCard
              icon={<IconHourglassHigh size={18} />}
              label="Parados com você"
              value={formatNumber(data.stalled.total)}
              accent="teal"
              caption="negócios sem movimento"
            />
          </KpiLink>
        </div>
      );
    case "conversations":
      return (
        <WorkList
          title="Conversas"
          subtitle="Cliente falou por último"
          href="/inbox?tab=esperando"
          emptyTitle="Nada aguardando"
          emptyHint="Quando um contato responder, aparece aqui."
          icon={IconMessage}
          items={conversations}
        />
      );
    case "tasks":
      return (
        <WorkList
          title="Tarefas"
          subtitle="Atrasadas e do dia"
          href="/activities"
          emptyTitle="Sem tarefas pendentes"
          emptyHint="Sua fila de hoje está limpa."
          icon={IconChecklist}
          items={tasks}
        />
      );
    case "stalled":
      return (
        <WorkList
          title="Negócios parados"
          subtitle="Sem atualização além do prazo da etapa"
          href="/pipeline"
          emptyTitle="Nenhum negócio parado"
          emptyHint="Seus cards estão dentro do prazo."
          icon={IconBriefcase}
          items={stalled}
        />
      );
    case "inboundStages":
      return <InboundByStageCard rows={data.inboundDeals ?? []} search={q} />;
  }
}

function waitingLabel(iso: string | undefined): string {
  if (!iso) return "";
  const at = new Date(iso).getTime();
  if (Number.isNaN(at)) return "";
  const mins = Math.max(0, Math.floor((Date.now() - at) / 60_000));
  if (mins < 1) return "sem resposta agora";
  if (mins < 60) return `sem resposta há ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `sem resposta há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "sem resposta há 1 dia";
  return `sem resposta há ${days} dias`;
}

function InboundByStageCard({
  rows,
  search,
}: {
  rows: DashboardMeInboundDeal[];
  search: string;
}) {
  const d4 = useUiD4Active();
  const [stageId, setStageId] = useState("all");
  const stages = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) {
      if (!map.has(row.stageId)) map.set(row.stageId, `${row.pipelineName} · ${row.stageName}`);
    }
    return [...map.entries()].map(([id, label]) => ({ id, label }));
  }, [rows]);
  const stageOk = stageId === "all" || stages.some((stage) => stage.id === stageId);
  const selected = stageOk ? stageId : "all";
  const visible = rows.filter((row) => {
    if (selected !== "all" && row.stageId !== selected) return false;
    return (
      textMatchesQuery(row.title, search) ||
      textMatchesQuery(row.stageName, search) ||
      textMatchesQuery(row.pipelineName, search)
    );
  });

  const stageFilter =
    stages.length > 1 ? (
      <SelectSwitch
        aria-label="Filtrar etapa"
        value={selected}
        onValueChange={setStageId}
        className="h-8 max-w-[14rem] rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-2.5 font-body text-[11px] text-[var(--text-primary)]"
        d4ClassName="d4-sel-sm"
        options={[{ value: "all", label: "Todas as etapas" }, ...stages.map((stage) => ({ value: stage.id, label: stage.label }))]}
      />
    ) : null;

  if (d4) {
    return (
      <PainelCard
        className="d4-ct-card"
        icon={IconMessage}
        title="Mensagens recebidas"
        subtitle="Sem resposta sua, só nos seus negócios"
        action={stageFilter}
      >
        {visible.length === 0 ? (
          <D4State
            icon={IconMessage}
            title="Nenhuma mensagem sem resposta"
            text="Quando um cliente falar e você ainda não responder, o negócio aparece aqui."
            headingLevel={3}
          />
        ) : (
          <ul className="d4-ct-rows d4-est-rows">
            {visible.map((row) => (
              <RowD4
                key={row.id}
                href={`/pipeline?deal=${row.number}`}
                title={`#${row.number} · ${row.title}`}
                sub={`${row.pipelineName} · ${row.stageName}${row.waitingSince ? ` · ${waitingLabel(row.waitingSince)}` : ""}`}
                end={<strong className="d4-ct-num">{formatNumber(row.count)}</strong>}
              />
            ))}
          </ul>
        )}
      </PainelCard>
    );
  }

  return (
    <ChartCard
      title="Mensagens recebidas"
      subtitle="Sem resposta sua, só nos seus negócios"
      action={stageFilter}
      bodyClassName="p-0"
    >
      {visible.length === 0 ? (
        <EmptyState
          icon={<IconMessage size={24} />}
          title="Nenhuma mensagem sem resposta"
          description="Quando um cliente falar e você ainda não responder, o negócio aparece aqui."
          className="py-10"
        />
      ) : (
        <ul className="divide-y divide-[var(--glass-border-subtle)]">
          {visible.map((row) => (
            <li key={row.id}>
              <Link
                href={`/pipeline?deal=${row.number}`}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--glass-bg-subtle)]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[13px] font-semibold text-[var(--text-primary)]">
                    #{row.number} · {row.title}
                  </p>
                  <p className="truncate font-body text-[11px] text-[var(--text-muted)]">
                    {row.pipelineName} · {row.stageName}
                    {row.waitingSince ? ` · ${waitingLabel(row.waitingSince)}` : ""}
                  </p>
                </div>
                <span className="shrink-0 font-display text-[16px] font-bold tabular-nums text-[var(--text-primary)]">
                  {formatNumber(row.count)}
                </span>
                <IconChevronRight size={14} className="shrink-0 text-[var(--text-muted)]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}

/** Linha de lista da nova interface: a mesma da ficha do contato (protótipo `.row`). */
function RowD4({ href, title, sub, end }: { href: string; title: string; sub?: string | null; end?: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="d4-ct-row">
        <span className="d4-ct-row-main">
          <span className="d4-ct-row-title">{title}</span>
          {sub ? <span className="d4-ct-row-meta">{sub}</span> : null}
        </span>
        <span className="d4-ct-row-end">
          {end}
          <IconChevronRight aria-hidden="true" />
        </span>
      </Link>
    </li>
  );
}

function KpiLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block min-w-0 rounded-xl outline-none ring-primary focus-visible:ring-2">
      {children}
    </Link>
  );
}

function WorkList({
  title,
  subtitle,
  href,
  emptyTitle,
  emptyHint,
  icon: Icon,
  items,
}: {
  title: string;
  subtitle: string;
  href: string;
  emptyTitle: string;
  emptyHint: string;
  icon: TablerIcon;
  items: DashboardMeItem[];
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <PainelCard
        className="d4-ct-card"
        icon={Icon}
        title={title}
        subtitle={subtitle}
        action={
          <Link href={href} className="d4-btn" data-variant="ghost">
            Ver tudo
          </Link>
        }
      >
        {items.length === 0 ? (
          <D4State icon={Icon} title={emptyTitle} text={emptyHint} headingLevel={3} />
        ) : (
          <ul className="d4-ct-rows d4-est-rows">
            {items.map((item) => (
              <RowD4
                key={item.id}
                href={item.href}
                title={item.number != null ? `#${item.number} · ${item.title}` : item.title}
                sub={item.subtitle}
                end={item.meta ? <span className="d4-meta">{item.meta}</span> : null}
              />
            ))}
          </ul>
        )}
      </PainelCard>
    );
  }
  return (
    <ChartCard
      title={title}
      subtitle={subtitle}
      action={
        <Link
          href={href}
          className="font-display text-[11px] font-semibold text-[var(--brand-primary)] hover:underline"
        >
          Ver tudo
        </Link>
      }
      bodyClassName="p-0"
    >
      {items.length === 0 ? (
        <EmptyState icon={<Icon size={24} />} title={emptyTitle} description={emptyHint} className="py-10" />
      ) : (
        <ul className="divide-y divide-[var(--glass-border-subtle)]">
          {items.map((item) => (
            <li key={item.id}>
              <Link
                href={item.href}
                className="flex items-center gap-3 px-4 py-2.5 transition-colors hover:bg-[var(--glass-bg-subtle)]"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-[13px] font-semibold text-[var(--text-primary)]">
                    {item.number != null ? `#${item.number} · ${item.title}` : item.title}
                  </p>
                  {item.subtitle ? (
                    <p className="truncate font-body text-[11px] text-[var(--text-muted)]">
                      {item.subtitle}
                    </p>
                  ) : null}
                </div>
                {item.meta ? (
                  <span className="shrink-0 font-body text-[11px] text-[var(--text-muted)]">
                    {item.meta}
                  </span>
                ) : null}
                <IconChevronRight size={14} className="shrink-0 text-[var(--text-muted)]" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
