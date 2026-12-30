"use client";

/**
 * Dados das abas Vendas e Atendimento do Relatórios na nova interface (D4).
 * Só as rotas que o CRM já tem em /analytics; só buscam quando `enabled`
 * (a interface clássica não faz nenhuma chamada nova).
 */
import { useQuery } from "@tanstack/react-query";

import { apiUrl } from "@/lib/api";

export type SalesMetrics = {
  totalDeals: number;
  wonDeals: number;
  lostDeals: number;
  totalRevenue: number;
  avgDealSize: number;
  conversionRate: number;
};
export type SalesCompare = { current: SalesMetrics; previous: SalesMetrics };
export type FunnelRow = {
  stageName: string;
  stagePosition: number;
  dealCount: number;
  totalValue: number;
  conversionFromPrevious: number | null;
};
export type RevenueRow = { date: string; revenue: number; count: number };
export type TeamRow = {
  userId: string;
  userName: string;
  dealsWon: number;
  dealsLost: number;
  revenue: number;
};
export type InboxMetrics = {
  totalConversations: number;
  openConversations: number;
  resolvedConversations: number;
  avgFirstResponseMinutes: number;
  byAgent: { userId: string; userName: string; conversations: number; messagesSent: number; avgResponseMinutes: number }[];
  byChannel: { channel: string; count: number }[];
};

export type ReportQuery<T> = { data: T | undefined; loading: boolean; error: boolean; refetch: () => void };
export type ReportsSalesData = {
  compare: ReportQuery<SalesCompare>;
  funnel: ReportQuery<FunnelRow[]>;
  funnelName: string | null;
  revenue: ReportQuery<RevenueRow[]>;
  /** Último dia pedido em `revenue` ("AAAA-MM-DD"). */
  revenueTo?: string;
  team: ReportQuery<TeamRow[]>;
};
export type ReportsServiceData = { inbox: ReportQuery<InboxMetrics> };

const DAY = 864e5;
const startIso = (d: string) => new Date(`${d}T00:00:00`).toISOString();
const endIso = (d: string) => new Date(`${d}T23:59:59.999`).toISOString();

async function getJson<T>(path: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(apiUrl(`${path}?${new URLSearchParams(params)}`));
  if (!res.ok) throw new Error("Falha ao carregar");
  return (await res.json()) as T;
}

function wrap<T>(q: { data: T | undefined; isLoading: boolean; isError: boolean; refetch: () => unknown }): ReportQuery<T> {
  return { data: q.data, loading: q.isLoading, error: q.isError, refetch: () => void q.refetch() };
}

/** Período anterior de mesma duração, logo antes de `from`. */
export function previousRange(from: string, to: string): { from: string; to: string } {
  const a = new Date(`${from}T12:00:00`).getTime();
  const b = new Date(`${to}T12:00:00`).getTime();
  const days = Math.max(1, Math.round((b - a) / DAY) + 1);
  const iso = (t: number) => new Date(t).toISOString().slice(0, 10);
  return { from: iso(a - days * DAY), to: iso(a - DAY) };
}

export function useReportsSalesData(from: string, to: string, enabled: boolean): ReportsSalesData {
  const prev = previousRange(from, to);
  const compare = useQuery({
    queryKey: ["report-d4-compare", from, to],
    enabled,
    queryFn: async () => {
      const j = await getJson<Partial<SalesCompare>>("/api/analytics/dashboard/compare", {
        from: startIso(from),
        to: endIso(to),
        compFrom: startIso(prev.from),
        compTo: endIso(prev.to),
      });
      if (!j.current || !j.previous) throw new Error("Resposta inesperada");
      return { current: j.current, previous: j.previous } satisfies SalesCompare;
    },
  });
  const pipelines = useQuery({
    queryKey: ["report-d4-pipelines"],
    enabled,
    queryFn: async () => {
      const json = await getJson<unknown>("/api/pipelines", {});
      const list = Array.isArray(json) ? json : ((json as { pipelines?: unknown[] })?.pipelines ?? []);
      return list as { id: string; name: string }[];
    },
  });
  const pipeline = pipelines.data?.[0];
  const funnel = useQuery({
    queryKey: ["report-d4-funnel", pipeline?.id],
    enabled: enabled && Boolean(pipeline?.id),
    queryFn: async () => {
      const json = await getJson<unknown>("/api/analytics/funnel", { pipelineId: pipeline!.id });
      const rows = Array.isArray(json) ? json : ((json as { funnel?: unknown[] })?.funnel ?? []);
      return rows as FunnelRow[];
    },
  });
  const year = to.slice(0, 4);
  const revenue = useQuery({
    queryKey: ["report-d4-revenue", year, to],
    enabled,
    queryFn: async () => {
      const json = await getJson<unknown>("/api/analytics/revenue", {
        from: startIso(`${year}-01-01`),
        to: endIso(to),
        groupBy: "month",
      });
      const rows = Array.isArray(json) ? json : ((json as { data?: unknown[] })?.data ?? []);
      return rows as RevenueRow[];
    },
  });
  const team = useQuery({
    queryKey: ["report-d4-team", from, to],
    enabled,
    queryFn: async () => {
      const json = await getJson<unknown>("/api/analytics/team", { from: startIso(from), to: endIso(to) });
      const rows = Array.isArray(json) ? json : ((json as { team?: unknown[] })?.team ?? []);
      return rows as TeamRow[];
    },
  });
  const f = wrap(funnel);
  // Sem funil cadastrado: não é erro nem carregando.
  if (enabled && pipelines.isSuccess && !pipeline) {
    f.loading = false;
    f.data = [];
  } else if (pipelines.isLoading) f.loading = true;
  if (pipelines.isError) f.error = true;
  return { compare: wrap(compare), funnel: f, funnelName: pipeline?.name ?? null, revenue: wrap(revenue), revenueTo: to, team: wrap(team) };
}

export function useReportsServiceData(from: string, to: string, enabled: boolean): ReportsServiceData {
  const inbox = useQuery({
    queryKey: ["report-d4-inbox", from, to],
    enabled,
    queryFn: async () => {
      const j = await getJson<Partial<InboxMetrics>>("/api/analytics/inbox", { from: startIso(from), to: endIso(to) });
      return {
        totalConversations: j.totalConversations ?? 0,
        openConversations: j.openConversations ?? 0,
        resolvedConversations: j.resolvedConversations ?? 0,
        avgFirstResponseMinutes: j.avgFirstResponseMinutes ?? 0,
        byAgent: Array.isArray(j.byAgent) ? j.byAgent : [],
        byChannel: Array.isArray(j.byChannel) ? j.byChannel : [],
      } satisfies InboxMetrics;
    },
  });
  return { inbox: wrap(inbox) };
}
