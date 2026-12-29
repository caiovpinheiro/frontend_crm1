"use client";

import { useQuery } from "@tanstack/react-query";
import { apiUrl } from "@/lib/api";

export type ActivityStatsActorKey =
  | "HUMAN"
  | "AI"
  | "AUTOMATION"
  | "INTEGRATION"
  | "SYSTEM";

export type ActivityStatsTimelinePoint = {
  day: string;
  count: number;
};

export type ActivityStatsTimelineByActor = {
  day: string;
  HUMAN: number;
  AI: number;
  AUTOMATION: number;
  INTEGRATION: number;
  SYSTEM: number;
};

export type ActivityStatsHourPoint = {
  hour: number;
  count: number;
};

export type ActivityStats = {
  window: { from: string; to: string };
  totals: {
    total: number;
    byActorType: Record<string, number>;
    byEntityType: Record<string, number>;
    byType: Array<{ type: string; count: number }>;
  };
  timeline: ActivityStatsTimelinePoint[];
  timelineByActor?: ActivityStatsTimelineByActor[];
  hourly?: ActivityStatsHourPoint[];
};

/**
 * `dateFrom`/`dateTo` (aba Estatísticas de Logs) ou `period` (+ `startDate`/
 * `endDate` quando `custom`), o mesmo período de `/api/painel/*` — usado pelos
 * cards do Dashboard. Sem nenhum, o backend usa 30 dias.
 */
export type ActivityStatsRange = {
  dateFrom?: string;
  dateTo?: string;
  period?: string;
  startDate?: string;
  endDate?: string;
};

/** Erro da consulta, com o status da resposta (403 = perfil sem acesso às estatísticas). */
export class ActivityStatsError extends Error {
  constructor(readonly status: number) {
    super("Falha ao carregar estatísticas");
  }
}

/**
 * `/api/activity-feed/stats` (Logs › Estatísticas e cards de evento do
 * Dashboard): só o que a API devolve; falha vira erro.
 */
export function useActivityStats(enabled: boolean = true, range?: ActivityStatsRange) {
  const dateFrom = range?.dateFrom;
  const dateTo = range?.dateTo;
  const period = range?.period;
  const custom = period === "custom";
  const startDate = custom ? range?.startDate : undefined;
  const endDate = custom ? range?.endDate : undefined;

  return useQuery<ActivityStats>({
    queryKey: [
      "activity-feed-stats",
      dateFrom ?? null,
      dateTo ?? null,
      ...(period ? [period, startDate ?? null, endDate ?? null] : []),
    ],
    enabled,
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (dateFrom) sp.set("dateFrom", dateFrom);
      if (dateTo) sp.set("dateTo", dateTo);
      if (period) sp.set("period", period);
      if (startDate) sp.set("startDate", startDate);
      if (endDate) sp.set("endDate", endDate);
      const qs = sp.toString();
      const res = await fetch(
        apiUrl(`/api/activity-feed/stats${qs ? `?${qs}` : ""}`),
        { credentials: "include" },
      );
      if (!res.ok) throw new ActivityStatsError(res.status);
      const data = (await res.json()) as ActivityStats;
      // Resposta sem os totais é falha, não "sem dados".
      if (typeof data?.totals?.total !== "number") throw new ActivityStatsError(res.status);
      return data;
    },
    staleTime: 60_000,
  });
}
