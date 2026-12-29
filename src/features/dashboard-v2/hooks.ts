"use client";

import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import {
  fetchDashboardMe,
  type DashboardFiltersState,
  type DashboardMeData,
} from "./api";
import {
  fetchPainelAgora,
  fetchPainelDeals,
  fetchPainelInsights,
  fetchPainelService,
  fetchPainelTeam,
  LOSS_REASONS_EVENT,
  requestFilters,
  type PainelAgora,
  type PainelDealsResult,
  type PainelInsights,
  type PainelRequestFilters,
  type PainelServiceResult,
  type PainelTeamResult,
  type PainelTeamScope,
  type PainelTeamSection,
} from "./painel-api";

import type { FilterOptionsResponse } from "@/components/pipeline/kanban-filters/types";
import { filterOptionsQuery } from "@/components/pipeline/kanban-filters/use-filter-options";
import { fetchSystemUsageSummary } from "@/features/system-usage/api";
import type { SystemUsageSummaryResponse } from "@/features/system-usage/types";
import { useActivityStats } from "@/features/activity-feed/use-activity-stats";
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
import { useTeamUsersQuery } from "@/features/shared/queries/team-users";
import { isPageMockMode } from "@/lib/page-mock-mode";
import { isPreviewMode } from "@/lib/preview-mode";
import { useDocumentVisible } from "@/hooks/use-document-visible";
import {
  usePipelinesQuery,
  type PipelineListItemDto,
} from "@/features/shared/queries/pipelines";
import {
  mockEventCard,
  mockFilterOptions,
  mockSystemUsageToday,
} from "./mock-painel";
import type {
  PainelCustomFieldCard,
  PainelEventCard,
  PainelLossReasonsCard,
} from "./painel-api";
import type { NegociosCustomCard } from "./use-negocios-grid";
import { todayRangeISO, type DashboardPipelineOption } from "./use-dashboard-filters";
import {
  isBlockPending,
  isSectionKnownUnavailable,
  normalizeRequestedBlocks,
  rememberUnavailableSections,
  unavailableBlock,
  useUnavailableSections,
} from "./service-availability";
import {
  DEAL_SECTIONS,
  SERVICE_HEAVY_SECTIONS,
  SERVICE_REST_SECTIONS,
  eventCardsNeedActivityStats,
  growSections,
  splitServiceWaves,
  type DealSection,
  type ServiceSection,
} from "./visible-sections";

/**
 * Lista de funis (com etapas) — a query compartilhada do shell
 * (`GET /api/pipelines`). É daqui que o `?pipeline=7` da URL vira CUID e
 * que o painel de filtros lista funis/etapas; não depende das opções de
 * filtro (`useDashboardFilterOptions`), que só são buscadas ao abrir o painel.
 */
export function usePipelineOptions(enabled = true) {
  return usePipelinesQuery<PipelineListItemDto & DashboardPipelineOption>(enabled);
}

function emptyDealsResult(): PainelDealsResult {
  return {
    kpis: { ok: false, error: "omitido" },
    funnel: { ok: false, error: "omitido" },
    evolution: { ok: false, error: "omitido" },
    agents: { ok: false, error: "omitido" },
    sources: { ok: false, error: "omitido" },
    exceptions: { ok: false, error: "omitido" },
  };
}

function emptyServiceResult(): PainelServiceResult {
  return {
    agora: { ok: false, error: "omitido" },
    volume: { ok: false, error: "omitido" },
    tempo: { ok: false, error: "omitido" },
    heatmap: { ok: false, error: "omitido" },
    byDepartment: { ok: false, error: "omitido" },
    connections: { ok: false, error: "omitido" },
    attendants: { ok: false, error: "omitido" },
    channels: { ok: false, error: "omitido" },
    exceptions: { ok: false, error: "omitido" },
  };
}

/**
 * Lista que só cresce enquanto o componente vive: esconder um widget não troca a
 * chave da query (não refaz o GET); mostrar um novo acrescenta o bloco dele.
 */
function useGrowingList<T extends string>(next: readonly T[] | undefined): T[] | undefined {
  const [seen, setSeen] = useState<T[]>([]);
  const grown = next ? growSections(seen, next) : undefined;
  // Atualização durante o render (padrão do React para estado derivado de props).
  if (grown && grown !== seen) setSeen(grown);
  return grown;
}

export function usePainelDeals(
  filters: DashboardFiltersState,
  enabled = true,
  /**
   * Seções dos widgets visíveis da grade (ver `dealSectionsFor`); sem isto,
   * todas. Lista que só cresce: esconder um widget não refaz o GET, mostrar um
   * novo pede de novo com a seção dele.
   */
  sections?: readonly DealSection[],
) {
  const queryClient = useQueryClient();
  // Chave só com o que vai na URL: o filtro de usuário é aplicado no cliente.
  const reqFilters = useMemo(() => requestFilters(filters), [filters]);
  const grown = useGrowingList(sections);
  // Ordem fixa (a de DEAL_SECTIONS): a chave não muda com a ordem da grade.
  const sectionCsv = DEAL_SECTIONS.filter((s) => (grown ?? DEAL_SECTIONS).includes(s)).join(",");
  const queryKey = ["painel", "deals", reqFilters, sectionCsv] as const;
  const live =
    isPreviewMode() || isPageMockMode() ? true : enabled && sectionCsv.length > 0;

  useEffect(() => {
    if (live) return;
    void queryClient.cancelQueries({ queryKey: ["painel", "deals"] });
  }, [live, queryClient]);

  const query = useQuery<PainelDealsResult>({
    queryKey,
    // Uma chamada com as seções dos widgets visíveis: o backend aceita CSV em
    // `section` (`parseDealSections`) e roda os blocos em paralelo, devolvendo
    // `ok:false` por bloco em caso de erro. Antes eram 6 GETs simultâneos
    // que, pelo proxy do Next, se serializavam e refaziam auth/escopo/
    // período seis vezes.
    queryFn: async ({ signal }) => {
      const part = await fetchPainelDeals(filters, sectionCsv, undefined, signal);
      return { ...emptyDealsResult(), ...pickDefined(part) };
    },
    enabled: live,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });

  async function retrySection(section: string) {
    try {
      const next = await fetchPainelDeals(filters, section);
      queryClient.setQueryData<PainelDealsResult>(queryKey, (old) =>
        old ? { ...old, ...pickDefined(next) } : next,
      );
    } catch (e) {
      const error = e instanceof Error ? e.message : "Falha ao carregar este bloco.";
      queryClient.setQueryData<PainelDealsResult>(queryKey, (old) =>
        old
          ? { ...old, [section]: { ok: false, error } }
          : { ...emptyDealsResult(), [section]: { ok: false, error } },
      );
    }
  }

  return { ...query, retrySection };
}

export function usePainelAgora(
  clock: "business" | "elapsed",
  enabled = true,
) {
  const visible = useDocumentVisible();
  return useQuery<PainelAgora>({
    queryKey: ["painel", "agora", clock],
    queryFn: ({ signal }) => fetchPainelAgora(clock, signal),
    enabled: isPreviewMode() || isPageMockMode() ? true : enabled,
    staleTime: 30_000,
    refetchInterval: visible ? 120_000 : false,
    refetchIntervalInBackground: false,
  });
}

function servicePeriodStamp(
  filters: Pick<DashboardFiltersState, "period" | "startDate" | "endDate">,
  clock: "business" | "elapsed",
) {
  return `${filters.period}|${filters.startDate ?? ""}|${filters.endDate ?? ""}|${clock}`;
}

function isHeavyServiceSection(section: string) {
  return SERVICE_HEAVY_SECTIONS.some((key) => section.split(",").includes(key));
}

function isRestServiceSection(section: string) {
  return SERVICE_REST_SECTIONS.some((key) => section.split(",").includes(key));
}

async function fetchServiceWaves(
  filters: DashboardFiltersState,
  clock: "business" | "elapsed",
  waves: string[],
  signal: AbortSignal,
  onPartial: (acc: PainelServiceResult) => void,
): Promise<PainelServiceResult> {
  const acc = emptyServiceResult();
  for (const section of waves) {
    if (signal.aborted) throw new DOMException("Aborted", "AbortError");
    const keys = section
      .split(",")
      .map((key) => key.trim())
      .filter(Boolean);
    // Seção que já voltou sem réplica nesta sessão não é pedida de novo.
    const live = keys.filter((key) => !isSectionKnownUnavailable(key));
    for (const key of keys) {
      if (!live.includes(key)) Object.assign(acc, { [key]: unavailableBlock() });
    }
    if (live.length === 0) {
      onPartial({ ...acc });
      continue;
    }
    try {
      const response = await fetchPainelService({
        filters,
        clock,
        section: live.join(","),
        signal,
      });
      const { blocks, unavailable } = normalizeRequestedBlocks(live, response);
      if (unavailable.length) rememberUnavailableSections(unavailable);
      Object.assign(acc, pickDefined(response), blocks);
    } catch (e) {
      if (signal.aborted) throw e;
      const error = e instanceof Error ? e.message : "Falha ao carregar este bloco.";
      for (const key of live) {
        Object.assign(acc, { [key]: { ok: false, error } });
      }
    }
    onPartial({ ...acc });
  }
  return acc;
}

export function usePainelService(
  filters: DashboardFiltersState,
  clock: "business" | "elapsed",
  enabled = true,
  mode: "full" | "light" = "full",
  /**
   * Seções que os widgets visíveis leem (ver `serviceSectionsFor`). Sem isto
   * (cards da aba Negócios) vale o modo: `full` = tudo, `light` = só o volume.
   */
  sections?: readonly ServiceSection[],
  /**
   * Seções dos widgets que já entraram na tela (ou estão perto dela). Cada
   * grupo (volume, leves, pesadas) sai quando alguma seção dele é pedida aqui —
   * na hora, sem temporizador. Sem isto, todos os grupos saem na abertura.
   */
  wanted?: readonly ServiceSection[],
) {
  const queryClient = useQueryClient();
  const reqFilters = useMemo(() => requestFilters(filters), [filters]);
  const grown = useGrowingList(sections);
  const waves = useMemo(
    () => splitServiceWaves(grown ?? ["volume", ...SERVICE_REST_SECTIONS, ...SERVICE_HEAVY_SECTIONS]),
    [grown],
  );
  const wantVolume = waves.volume.length > 0;
  const restSections = mode === "full" ? waves.rest : [];
  const heavySections = mode === "full" ? waves.heavy : [];
  const restCsv = restSections.join(",");
  const heavyCsv = heavySections.join(",");
  const volumeKey = ["painel", "service", reqFilters, clock, "volume"] as const;
  const restKey = ["painel", "service", reqFilters, clock, "rest", restCsv] as const;
  const heavyKey = ["painel", "service", reqFilters, clock, "heavy", heavyCsv] as const;
  const live = isPreviewMode() || isPageMockMode() ? true : enabled;
  const stamp = servicePeriodStamp(reqFilters, clock);

  useEffect(() => {
    if (!live) return;
    void queryClient.cancelQueries({
      predicate: (q) => {
        const key = q.queryKey;
        if (key[0] !== "painel" || key[1] !== "service") return false;
        const f = key[2] as PainelRequestFilters | undefined;
        const c = key[3] as "business" | "elapsed" | undefined;
        if (!f || !c) return false;
        return servicePeriodStamp(f, c) !== stamp;
      },
    });
  }, [live, stamp, queryClient]);

  // Só a instância "full" cria os grupos leve/pesado: a instância "light" (cards
  // de Negócios) desligada não pode cancelar o que a aba Atendimentos pediu.
  useEffect(() => {
    if (live || mode !== "full") return;
    void queryClient.cancelQueries({
      predicate: (q) => {
        const key = q.queryKey;
        return (
          key[0] === "painel" &&
          key[1] === "service" &&
          (key[4] === "rest" || key[4] === "heavy")
        );
      },
    });
  }, [live, mode, queryClient]);

  const wants = (group: readonly ServiceSection[]) =>
    group.length > 0 && (!wanted || group.some((s) => wanted.includes(s)));

  const volume = useQuery<PainelServiceResult>({
    queryKey: volumeKey,
    queryFn: ({ signal }) =>
      fetchServiceWaves(filters, clock, ["volume"], signal, (acc) =>
        queryClient.setQueryData<PainelServiceResult>(volumeKey, acc),
      ),
    enabled: live && wantVolume && wants(waves.volume),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });

  // Cada grupo é um único GET com as seções visíveis dele em CSV (o backend roda
  // os blocos em paralelo e responde `ok:false` por bloco em caso de erro). Os
  // grupos saem em paralelo: antes leves e pesadas esperavam o volume e mais
  // 2 s / 6 s fixos (e nunca saíam se o volume falhasse).
  const rest = useQuery<PainelServiceResult>({
    queryKey: restKey,
    queryFn: ({ signal }) =>
      fetchServiceWaves(filters, clock, [restCsv], signal, (acc) =>
        queryClient.setQueryData<PainelServiceResult>(restKey, acc),
      ),
    enabled: live && wants(restSections),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const heavy = useQuery<PainelServiceResult>({
    queryKey: heavyKey,
    queryFn: ({ signal }) =>
      fetchServiceWaves(filters, clock, [heavyCsv], signal, (acc) =>
        queryClient.setQueryData<PainelServiceResult>(heavyKey, acc),
      ),
    enabled: live && wants(heavySections),
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });

  const unavailableKeys = useUnavailableSections();
  const data = useMemo(() => {
    if (!volume.data && !rest.data && !heavy.data) return undefined;
    const merged: PainelServiceResult = {
      ...emptyServiceResult(),
      ...pickDefined(volume.data ?? emptyServiceResult()),
      ...pickDefined(rest.data ?? emptyServiceResult()),
      ...pickDefined(heavy.data ?? emptyServiceResult()),
    };
    // Seção já conhecida como indisponível, ainda sem resposta nesta chave
    // (ex.: trocou o período): aparece como indisponível, não como esqueleto.
    for (const key of unavailableKeys) {
      const block = merged[key as keyof PainelServiceResult];
      if (block && isBlockPending(block)) {
        Object.assign(merged, { [key]: unavailableBlock() });
      }
    }
    return merged;
  }, [volume.data, rest.data, heavy.data, unavailableKeys]);

  async function retrySection(section: string) {
    const next = await fetchPainelService({ filters, clock, section });
    const key = isHeavyServiceSection(section)
      ? heavyKey
      : isRestServiceSection(section)
        ? restKey
        : volumeKey;
    queryClient.setQueryData<PainelServiceResult>(key, (old) =>
      old ? { ...old, ...pickDefined(next) } : { ...emptyServiceResult(), ...pickDefined(next) },
    );
  }

  return {
    ...volume,
    data,
    isFetching: volume.isFetching || rest.isFetching || heavy.isFetching,
    refetch: async () => {
      const result = await volume.refetch();
      if (restSections.length) await rest.refetch();
      if (heavySections.length) await heavy.refetch();
      return result;
    },
    retrySection,
  };
}

/**
 * Equipe da aba Atendimentos (departamento × hora, rankings e transferências).
 * `sections` = blocos dos widgets visíveis; vira `section=` do GET. A chave só
 * leva período/escopo e, se o ranking estiver visível, o relógio: trocar funil
 * ou etapa não refaz o GET, e esconder um widget também não.
 */
export function usePainelTeam(
  filters: Pick<DashboardFiltersState, "period" | "startDate" | "endDate">,
  clock: "business" | "elapsed",
  scope: PainelTeamScope,
  enabled = true,
  sections: readonly PainelTeamSection[] = ["deptHour", "ranking", "transfers"],
) {
  const grown = useGrowingList(sections) ?? [];
  const period = `${filters.period}|${filters.startDate ?? ""}|${filters.endDate ?? ""}`;
  const deptKey = [...scope.departmentIds].sort().join(",");
  const userKey = [...scope.userIds].sort().join(",");
  const wantsRanking = grown.includes("ranking");
  const live = isPreviewMode() || isPageMockMode() ? true : enabled;
  return useQuery<PainelTeamResult>({
    queryKey: [
      "painel",
      "team",
      period,
      wantsRanking ? clock : "-",
      deptKey,
      userKey,
      grown.join(","),
    ],
    queryFn: ({ signal }) =>
      fetchPainelTeam({ filters, clock, scope, sections: grown, signal }),
    enabled: live && grown.length > 0,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });
}

function pickDefined<T extends Record<string, { ok: boolean; error?: string }>>(
  next: T,
): Partial<T> {
  const out: Partial<T> = {};
  for (const [key, value] of Object.entries(next)) {
    if (value && !(value.ok === false && value.error === "omitido")) {
      (out as Record<string, unknown>)[key] = value;
    }
  }
  return out;
}

/**
 * Departamentos e usuários que alimentam os filtros da aba Atendimentos. Mudam
 * raramente: ficam frescos por 5 min. Com a validade curta padrão (30–60 s) e o
 * `enabled` ligando/desligando a cada troca de aba, voltar para Atendimentos
 * refazia `GET /api/settings/departments` e `GET /api/users` toda vez.
 */
export const DASHBOARD_REFERENCE_STALE_MS = 5 * 60_000;

export function useDashboardReferenceData(enabled = true) {
  const departments = useDepartments(enabled, { staleTime: DASHBOARD_REFERENCE_STALE_MS });
  const users = useTeamUsersQuery(enabled, { staleTime: DASHBOARD_REFERENCE_STALE_MS });
  return { departments, users };
}

export function useDashboardMe(enabled = true) {
  const visible = useDocumentVisible();
  return useQuery<DashboardMeData>({
    queryKey: ["dashboard-v2", "me"],
    queryFn: fetchDashboardMe,
    enabled: isPreviewMode() || isPageMockMode() ? true : enabled,
    staleTime: 0,
    refetchInterval: visible ? 60_000 : false,
    refetchIntervalInBackground: false,
  });
}

/**
 * Opções do painel de filtros (tags, usuários, origens, campos). Mesma
 * chave e validade (10 min) do Kanban/Flow/Lista — a rota é cara e só
 * serve dentro do painel: `enabled` deve ser "painel aberto" (ou o diálogo
 * que precisa dos campos personalizados), nunca a montagem da página.
 */
export function useDashboardFilterOptions(enabled = true) {
  const mock = isPageMockMode();
  return useQuery<FilterOptionsResponse>(
    mock
      ? {
          queryKey: ["dashboard-filter-options", "mock"],
          queryFn: () => mockFilterOptions(),
          enabled: true,
          staleTime: 5 * 60_000,
        }
      : { ...filterOptionsQuery, enabled: isPreviewMode() ? true : enabled },
  );
}

export function useSystemUsageToday(enabled = true) {
  const range = todayRangeISO();
  return useQuery<SystemUsageSummaryResponse>({
    queryKey: ["painel", "system-usage-today"],
    queryFn: () =>
      isPageMockMode()
        ? Promise.resolve(mockSystemUsageToday())
        : fetchSystemUsageSummary(range.from, range.to),
    enabled: isPreviewMode() || isPageMockMode() ? true : enabled,
    staleTime: 30_000,
  });
}

export function usePainelCustomFields(
  filters: DashboardFiltersState,
  fieldIds: string[],
  enabled = true,
) {
  const reqFilters = useMemo(() => requestFilters(filters), [filters]);
  return useQuery<PainelCustomFieldCard[]>({
    queryKey: ["painel", "custom-fields", reqFilters, fieldIds],
    queryFn: async ({ signal }) => {
      const data = await fetchPainelDeals(filters, "customFields", fieldIds, signal);
      if (!data.customFields?.ok) return [];
      return data.customFields.data;
    },
    enabled: (isPreviewMode() || isPageMockMode() ? true : enabled) && fieldIds.length > 0,
    staleTime: 30_000,
  });
}

/** Card "Motivo de perda": perdidos no período com os filtros do painel. */
export function usePainelLossReasons(filters: DashboardFiltersState, enabled = true) {
  const reqFilters = useMemo(() => requestFilters(filters), [filters]);
  return useQuery<PainelLossReasonsCard | null>({
    queryKey: ["painel", "loss-reasons", reqFilters],
    queryFn: async ({ signal }) => {
      const data = await fetchPainelDeals(filters, "lossReasons", undefined, signal);
      return data.lossReasons?.ok ? data.lossReasons.data : null;
    },
    enabled: isPreviewMode() || isPageMockMode() ? true : enabled,
    staleTime: 30_000,
  });
}

/**
 * Valores dos cards de evento da grade de Negócios. `cards` = só os visíveis.
 *  - mensagens recebidas/respondidas e fila: volume de `/api/painel/service`;
 *  - demais tipos (eventos do log): `/api/activity-feed/stats` com o PERÍODO do
 *    filtro do dashboard (`period`, + `startDate`/`endDate` se `custom` — be
 *    #182). Sem card desses na tela, sem GET: antes saía sempre que havia
 *    qualquer card de evento (inclusive os de mensagens, que nem usavam o
 *    resultado), sem período — 30 dias, ~1,8 s.
 */
export function usePainelEventCards(
  filters: DashboardFiltersState,
  cards: NegociosCustomCard[],
  enabled = true,
) {
  // "Motivo de perda" tem query própria (`usePainelLossReasons`).
  const eventCards = cards.filter(
    (c) => c.type === "event" && c.eventType !== LOSS_REASONS_EVENT,
  );
  const stats = useActivityStats(
    enabled && !isPageMockMode() && eventCardsNeedActivityStats(eventCards),
    {
      period: filters.period ?? "today",
      startDate: filters.startDate,
      endDate: filters.endDate,
    },
  );
  const service = usePainelService(
    filters,
    "business",
    enabled &&
      eventCards.some((c) =>
        ["messages_in", "messages_out", "queue"].includes(c.eventType ?? ""),
      ),
    "light",
  );

  return eventCards.map((card) => {
    const type = card.eventType ?? "";
    if (isPageMockMode()) {
      return { card, data: mockEventCard(type, 1), stats: null };
    }
    const built: PainelEventCard = {
      eventType: type,
      title: card.title,
      // Sem resposta (não pedido, carregando ou falha) não há número: o card mostra "—".
      value: null,
      unit: type === "avg_response" ? "duration" : "count",
      byUser: [],
      href: type.startsWith("MESSAGE") || type === "messages_in" || type === "messages_out"
        ? `/logs?type=${encodeURIComponent(type === "messages_in" ? "MESSAGE_RECEIVED" : type === "messages_out" ? "MESSAGE_SENT" : type)}`
        : type === "queue" || type === "avg_response"
          ? "/inbox"
          : `/logs?type=${encodeURIComponent(type)}`,
    };
    if (type === "messages_in" && service.data?.volume.ok) {
      built.value = service.data.volume.data.messagesIn;
    } else if (type === "messages_out" && service.data?.volume.ok) {
      built.value = service.data.volume.data.messagesOut;
    } else if (type === "avg_response" && service.data?.tempo.ok) {
      built.value = service.data.tempo.data.firstResponse.medianMs;
      built.unit = "duration";
    } else if (type === "queue" && service.data?.volume.ok) {
      built.value = service.data.volume.data.stillOpen.value;
    } else if (stats.data && eventCardsNeedActivityStats([card])) {
      const hit = stats.data.totals.byType.find((r) => r.type === type);
      built.value = hit?.count ?? 0;
    }
    // Só o card que conta eventos do log depende do `stats` (carregando/erro).
    return { card, data: built, stats: eventCardsNeedActivityStats([card]) ? stats : null };
  });
}

export function usePainelInsights(
  filters: DashboardFiltersState,
  cards: NegociosCustomCard[],
  enabled = true,
) {
  const inboundOwners = cards.some((c) => c.type === "inboundOwners");
  const stageIds = [
    ...new Set(
      cards
        .filter((c) => c.type === "inboundStage" && c.stageId)
        .map((c) => c.stageId as string),
    ),
  ];
  const taskGroups = [
    ...new Set(
      cards
        .filter((c) => c.type === "tasks")
        .map((c) => c.taskGroup ?? "user"),
    ),
  ];
  const active = inboundOwners || stageIds.length > 0 || taskGroups.length > 0;
  const reqFilters = useMemo(() => requestFilters(filters), [filters]);
  return useQuery<PainelInsights>({
    queryKey: ["painel", "insights", reqFilters, inboundOwners, stageIds, taskGroups],
    queryFn: ({ signal }) =>
      fetchPainelInsights(filters, { inboundOwners, stageIds, taskGroups }, signal),
    enabled: (isPreviewMode() || isPageMockMode() ? false : enabled) && active,
    staleTime: 30_000,
  });
}
