"use client";

/**
 * Peças do modo Por Leads usadas na Equipe e no Histórico: indicadores (mesmas
 * contas da clássica) e as funções de apoio das listas.
 */
import { useMemo } from "react";
import { IconTrophy, IconUserCheck, IconUsers } from "@tabler/icons-react";

import { D4Kpi } from "@/components/crm/d4";
import { useLeadsParticipants, useLeadsStats } from "@/features/distribution/leads-hooks";
import type { LeadsParticipantDto } from "@/features/distribution/leads-types";

import { num } from "./dist-parts";

/** Filtros de período (e de consultor) no formato da API de estatísticas e histórico. */
export function useLeadsFilters(period: { from: string; to: string }, userId = "") {
  return useMemo(
    () => ({ from: period.from || undefined, to: period.to || undefined, userId: userId || undefined }),
    [period.from, period.to, userId],
  );
}

/** Quem está no rodízio agora: ativo e com peso acima de 0 (conta da clássica). */
export function activeInRotation(participants: LeadsParticipantDto[]): number {
  return participants.filter((p) => p.status === "ACTIVE" && p.weight > 0).length;
}

export function LeadsKpis({ period, userId = "" }: { period: { from: string; to: string }; userId?: string }) {
  const participants = useLeadsParticipants().data?.participants ?? [];
  const stats = useLeadsStats(useLeadsFilters(period, userId)).data;
  const top = stats?.ranking[0] ?? null;
  return (
    <section className="d4-ag-kpis d4-dist-kpis" data-cols="3" aria-label="Indicadores da Distribuição por Leads">
      <D4Kpi
        icon={<IconTrophy />}
        tone="info"
        label="Leads distribuídos"
        value={num(stats?.total ?? 0)}
        hint={period.from || period.to ? "no período" : "todo o período"}
      />
      <D4Kpi
        icon={<IconUsers />}
        label="Consultores no rodízio"
        value={num(activeInRotation(participants))}
        hint={`de ${num(participants.length)} na equipe`}
      />
      <D4Kpi icon={<IconUserCheck />} tone="success" label="Quem mais recebeu" value={num(top?.count ?? 0)} hint={top?.name ?? undefined} />
    </section>
  );
}
