"use client";

/**
 * Distribuição na nova interface (D4): cabeçalho de uma linha com as abas, os
 * controles da aba aberta, o interruptor geral e "Simular próximo lead"; e estados de página. O casco busca
 * o que todas as abas usam e entrega em `DistTabContext`; o conteúdo de cada
 * aba vem de `tab-registry.tsx`.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { IconAlertTriangle, IconLock, IconPlayerPlay, IconPlugConnected } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4State } from "@/components/crm/d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { Skeleton } from "@/components/ui/skeleton";
import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
import {
  DIST_PENDING_TOTAL_KEY,
  DIST_SMART_INSTALLED_KEY,
  SMART_DISTRIBUTION_SLUG,
  readSessionFlag,
  readSessionInt,
  useDistributionAccess,
  writeSessionFlag,
  writeSessionInt,
} from "@/features/distribution/access";
import {
  DISTRIBUTION_PENDING_KEY,
  DISTRIBUTION_RESPONSIBLES_KEY,
  useDistributionQueueRealtime,
  useDistributionResponsibles,
  useDistributionSettings,
  usePendingDistributions,
  useUpdateDistributionSettings,
} from "@/features/distribution/hooks";
import { useWidgets } from "@/features/widgets/hooks";
import { isPageMockMode } from "@/lib/page-mock-mode";

import { SimulateDialog } from "./simulate-dialog";
import { DIST_TAB_PANELS } from "./tab-registry";
import { DIST_TAB_ORDER, parseDistTab, type DistPeriod, type DistTab, type DistTabContext } from "./tabs";
import { ViewModeBar, num } from "./dist-parts";
import { AoVivoControls } from "./tab-ao-vivo";
import { useCanOpenTeamDepartments } from "./use-team-departments-access";

const noopSubscribe = () => () => {};
const sessionSnapshot = (key: string) => () => {
  const v = readSessionFlag(key);
  return v === null ? "n" : v ? "1" : "0";
};

/** Última resposta de "o módulo está instalado" guardada na sessão (evita piscar a tela). */
function useCachedInstalled(): boolean | null {
  const raw = useSyncExternalStore(noopSubscribe, sessionSnapshot(DIST_SMART_INSTALLED_KEY), () => "n");
  return raw === "n" ? null : raw === "1";
}

function useCachedPendingTotal(): number | null {
  const n = useSyncExternalStore(
    noopSubscribe,
    () => readSessionInt(DIST_PENDING_TOTAL_KEY) ?? -1,
    () => -1,
  );
  return n < 0 ? null : n;
}

function PanelSkeleton() {
  return (
    <div className="d4-ag-body" aria-hidden>
      <div className="d4-ag-kpis d4-dist-kpis">
        {[1, 2, 3, 4].map((i) => (
          <Skeleton key={i} className="d4-ag-sk" />
        ))}
      </div>
      <Skeleton className="d4-ag-sk d4-ag-sk-card" />
    </div>
  );
}

export function DistributionD4() {
  // Os diálogos vão para o <body>: a marca ali deixa o CSS da D4 prendê-los embaixo no celular.
  useEffect(() => {
    document.body.classList.add("d4-dist-on");
    return () => document.body.classList.remove("d4-dist-on");
  }, []);
  const access = useDistributionAccess();
  const { canOpen, accessReady, canFetch, canManage, currentUserId, currentUserImage } = access;
  const canOpenTeamDepartments = useCanOpenTeamDepartments();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const qc = useQueryClient();

  const widgetsQuery = useWidgets(canFetch);
  const cachedInstalled = useCachedInstalled();
  const cachedPendingTotal = useCachedPendingTotal();
  const widgetFromApi = widgetsQuery.data?.items.find((w) => w.slug === SMART_DISTRIBUTION_SLUG)?.installed;
  useEffect(() => {
    if (widgetFromApi !== undefined) writeSessionFlag(DIST_SMART_INSTALLED_KEY, widgetFromApi);
  }, [widgetFromApi]);

  const queueLive =
    canFetch && (isPageMockMode() || widgetFromApi === true || (widgetFromApi === undefined && cachedInstalled !== false));

  // Aba ativa: `?tab=` (vocabulário novo e antigo; `?mode=leads` abre a Equipe ou, com `pane`, o Histórico).
  const visibleTabs = DIST_TAB_ORDER.filter((t) => DIST_TAB_PANELS[t.id]);
  // Links antigos de Por Leads: `?mode=leads&pane=ranking|history` abre o Histórico; sem `pane`, a Equipe.
  const legacyPane = searchParams.get("pane");
  const requested =
    parseDistTab(searchParams.get("tab")) ??
    (searchParams.get("mode") === "leads" ? (legacyPane === "ranking" || legacyPane === "history" ? "historico" : "equipe") : null);
  const tab: DistTab = visibleTabs.some((t) => t.id === requested) ? requested! : "aovivo";
  const [liveDept, setLiveDept] = useState<string | null>(null);
  const goTab = useCallback(
    (next: DistTab) => {
      setLiveDept(null);
      const params = new URLSearchParams(searchParams.toString());
      params.delete("pane");
      if (next === "aovivo") params.delete("tab");
      else params.set("tab", next);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, searchParams, setLiveDept],
  );

  // "Ver: Inteligente | Por Leads" é só visualização (como na clássica): não troca o motor da organização.
  // Semente: `?mode=`; sem ele, o modo da organização.
  const [viewOverride, setViewOverride] = useState<"smart" | "leads" | null>(() => {
    const m = searchParams.get("mode");
    return m === "leads" || m === "smart" ? m : null;
  });

  const [paused, setPausedState] = useState(false);
  const setPaused = useCallback(
    (next: boolean) => {
      setPausedState(next);
      if (!next) {
        void qc.invalidateQueries({ queryKey: DISTRIBUTION_RESPONSIBLES_KEY });
        void qc.invalidateQueries({ queryKey: DISTRIBUTION_PENDING_KEY });
      }
    },
    [qc],
  );
  // A pausa vale só enquanto a aba Ao vivo está aberta; nas outras abas tudo segue normal.
  const onAoVivo = tab === "aovivo";
  const live = !(paused && onAoVivo);

  // Só a Ao vivo e a Equipe atualizam sozinhas; a fila só na Ao vivo (nas outras abas basta a carga inicial).
  const respQuery = useDistributionResponsibles(queueLive, { poll: live && (onAoVivo || tab === "equipe") });
  const pendingQuery = usePendingDistributions(queueLive, null, { poll: live && onAoVivo });
  useDistributionQueueRealtime(queueLive && live && (onAoVivo || tab === "equipe"), { pending: onAoVivo });
  // Ao voltar para a Ao vivo, a fila é recarregada (nas outras abas ela não atualiza).
  const prevTab = useRef(tab);
  useEffect(() => {
    if (tab === "aovivo" && prevTab.current !== "aovivo") void qc.invalidateQueries({ queryKey: DISTRIBUTION_PENDING_KEY });
    prevTab.current = tab;
  }, [tab, qc]);
  // A aba ativa fica à vista na lista rolável do celular.
  useEffect(() => {
    document.getElementById(`d4-dist-t-${tab}`)?.scrollIntoView?.({ inline: "nearest", block: "nearest" });
  }, [tab]);
  const settingsQuery = useDistributionSettings(queueLive);
  const deptsQuery = useDepartments(canFetch);
  const updateSettings = useUpdateDistributionSettings();
  const [simOpen, setSimOpen] = useState(false);
  const [period, setPeriod] = useState<DistPeriod>({ from: "", to: "" });

  const pendingData = pendingQuery.data;
  const pendingTotal = pendingData ? (pendingData.total ?? pendingData.pending.length) : (cachedPendingTotal ?? undefined);
  useEffect(() => {
    if (pendingData) writeSessionInt(DIST_PENDING_TOTAL_KEY, pendingData.total ?? pendingData.pending.length);
  }, [pendingData]);

  const smartInstalled =
    isPageMockMode() || widgetFromApi === true || (widgetFromApi !== false && (cachedInstalled === true || Boolean(respQuery.data)));
  const settings = settingsQuery.data;
  const enabled = updateSettings.isPending ? (updateSettings.variables?.enabled ?? settings?.enabled ?? true) : (settings?.enabled ?? true);
  // Sem as configurações (a busca falhou) não se sabe se está ligada: não afirmar nada.
  const settingsFailed = settingsQuery.isError && !settings;
  const mode = settings?.mode ?? "smart";
  const viewMode = viewOverride ?? mode;

  const toggleEnabled = () => {
    // Sem as configurações carregadas não se sabe o valor real: grava só depois delas.
    if (updateSettings.isPending || !settings) return;
    updateSettings.mutate(
      { enabled: !enabled },
      {
        onSuccess: (data) => toast.success(data.enabled ? "Distribuição ligada." : "Distribuição desligada."),
        onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao salvar configuração."),
      },
    );
  };

  const ctx: DistTabContext = {
    canOpen,
    canManage,
    canOpenTeamDepartments,
    currentUserId,
    currentUserImage,
    responsibles: respQuery.data?.responsibles ?? [],
    responsiblesUpdatedAt: respQuery.dataUpdatedAt,
    pending: pendingData?.pending ?? [],
    pendingTotal,
    pendingNextCursor: pendingData?.nextCursor ?? null,
    pendingLoading: pendingQuery.isLoading,
    pendingError: pendingQuery.error ?? null,
    refetchPending: () => void pendingQuery.refetch(),
    departments: deptsQuery.data ?? [],
    settings,
    enabled,
    mode,
    viewMode,
    setViewMode: setViewOverride,
    paused,
    setPaused,
    liveDept,
    period,
    setPeriod,
    openSimulate: () => setSimOpen(true),
    goTab,
  };

  // A Cobertura é independente do módulo Inteligente (como na clássica): não espera nem exige o módulo.
  const coverageOnly = tab === "cobertura" && accessReady && canOpen;
  const widgetsBlocking = widgetsQuery.isLoading && cachedInstalled !== true && !respQuery.data && !coverageOnly;
  const Panel = DIST_TAB_PANELS[tab];

  let body: React.ReactNode;
  // Só a aba aberta tem painel, e só quando o conteúdo (não o esqueleto, o erro ou o aviso) está na tela.
  let panelShown = false;
  if (accessReady && !canOpen) {
    body = (
      <D4State
        kind="denied"
        icon={IconLock}
        title="Sem acesso à Distribuição"
        text="Peça a um administrador para liberar esta tela para o seu perfil."
      />
    );
  } else if (!accessReady || widgetsBlocking) {
    body = (
      <>
        <span className="d4-sr" role="status">
          Carregando a distribuição…
        </span>
        <PanelSkeleton />
      </>
    );
  } else if (!smartInstalled && !coverageOnly) {
    body = (
      <D4State
        icon={IconPlugConnected}
        title="Distribuição Inteligente não habilitada"
        text="Ative o módulo na Central de Widgets para distribuir conversas automaticamente."
        actions={
          <Link href="/widgets" className="d4-btn">
            Abrir a Central de Widgets
          </Link>
        }
      />
    );
  } else if (!coverageOnly && respQuery.isLoading) {
    body = (
      <>
        <span className="d4-sr" role="status">
          Carregando a equipe…
        </span>
        <PanelSkeleton />
      </>
    );
  } else if (!coverageOnly && respQuery.error) {
    body = (
      <D4State
        kind="error"
        icon={IconAlertTriangle}
        title="Não foi possível carregar a distribuição"
        text={respQuery.error.message}
        actions={
          <button type="button" className="d4-btn" onClick={() => void respQuery.refetch()}>
            Tentar de novo
          </button>
        }
      />
    );
  } else {
    panelShown = true;
    body = (
      <div role="tabpanel" id={`d4-dist-p-${tab}`} aria-labelledby={`d4-dist-t-${tab}`} tabIndex={-1}>
        {isPageMockMode() ? (
          <section className="d4-callout d4-dist-demo" aria-label="Dados de exemplo">
            <IconAlertTriangle aria-hidden />
            <div>
              <p className="d4-callout-text">Dados de exemplo: equipe, fila e elegibilidade ilustrativas.</p>
            </div>
          </section>
        ) : null}
        {!enabled ? (
          <section className="d4-callout" data-d4-tone="warning" aria-label="Distribuição desligada">
            <IconAlertTriangle aria-hidden />
            <div>
              <p className="d4-callout-title">Distribuição desligada</p>
              <p className="d4-callout-text">Ninguém é atribuído enquanto estiver desligada.</p>
            </div>
            {canManage ? (
              <button type="button" className="d4-btn" onClick={toggleEnabled}>
                Ligar distribuição
              </button>
            ) : null}
          </section>
        ) : null}
        {Panel ? <Panel ctx={ctx} /> : null}
      </div>
    );
  }

  const onTabKey = (e: React.KeyboardEvent) => {
    const i = visibleTabs.findIndex((t) => t.id === tab);
    const to =
      e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? visibleTabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    const target = visibleTabs[(to + visibleTabs.length) % visibleTabs.length]!;
    goTab(target.id);
    document.getElementById(`d4-dist-t-${target.id}`)?.focus();
  };

  const interactive = (smartInstalled || coverageOnly) && accessReady && canOpen;
  const showActions = smartInstalled && accessReady && canOpen;
  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page d4-dist-page min-w-0 overflow-auto" aria-busy={!accessReady || respQuery.isLoading}>
        <D4PageHeader
          as="header"
          className="d4-dist-ph"
          title="Distribuição"
          hint="Quem recebe cada conversa, por departamento e por pessoa, ao vivo"
          tabs={
            interactive ? (
              <div className="d4-dist-tabs" role="tablist" aria-label="Seções da distribuição" onKeyDown={onTabKey}>
                {visibleTabs.map((t) => (
                  <button
                    key={t.id}
                    id={`d4-dist-t-${t.id}`}
                    type="button"
                    role="tab"
                    className="d4-dist-tab"
                    aria-selected={tab === t.id}
                    aria-controls={tab === t.id && !panelShown ? undefined : `d4-dist-p-${t.id}`}
                    tabIndex={tab === t.id ? 0 : -1}
                    onClick={() => goTab(t.id)}
                  >
                    {t.label}
                    {t.id === "aovivo" && pendingTotal !== undefined ? <span className="d4-count">{num(pendingTotal)}</span> : null}
                  </button>
                ))}
              </div>
            ) : null
          }
          tools={
            showActions ? (
              <>
                {panelShown && onAoVivo ? (
                  <AoVivoControls
                    enabled={enabled}
                    paused={paused}
                    setPaused={setPaused}
                    updatedAt={respQuery.dataUpdatedAt}
                    departments={ctx.departments}
                    deptId={liveDept}
                    setDeptId={setLiveDept}
                  />
                ) : null}
                {panelShown && (tab === "equipe" || tab === "historico" || tab === "departamentos") ? (
                  <ViewModeBar view={viewMode} onChange={setViewOverride} />
                ) : null}
                <span className="d4-swl d4-dist-onoff" data-long={settingsFailed ? "" : undefined}>
                  <span id="d4-dist-onoff-l" role={settingsFailed ? "status" : undefined}>
                    {settingsFailed ? "Não foi possível carregar a configuração" : `Distribuição ${enabled ? "ligada" : "desligada"}`}
                  </span>
                  {/* celular: ao lado do título "Distribuição" basta a situação */}
                  {settingsFailed ? null : (
                    <span className="d4-dist-onoff-m" aria-hidden>
                      {enabled ? "Ligada" : "Desligada"}
                    </span>
                  )}
                  {settingsFailed ? (
                    <button type="button" className="d4-btn" onClick={() => void settingsQuery.refetch()}>
                      Tentar de novo
                    </button>
                  ) : canManage ? (
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      aria-labelledby="d4-dist-onoff-l"
                      className="d4-sw"
                      data-size="lg"
                      aria-disabled={updateSettings.isPending || settingsQuery.isLoading}
                      onClick={toggleEnabled}
                    />
                  ) : null}
                </span>
              </>
            ) : null
          }
          primary={
            showActions ? (
              <button type="button" className="d4-btn d4-btn-primary" aria-haspopup="dialog" title="Simular próximo lead" onClick={() => setSimOpen(true)}>
                <IconPlayerPlay aria-hidden />
                <span>Simular próximo lead</span>
              </button>
            ) : null
          }
        />

        {body}
      </main>
      <SimulateDialog open={simOpen} onOpenChange={setSimOpen} />
    </div>
  );
}
