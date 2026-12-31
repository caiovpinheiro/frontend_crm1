"use client";

/**
 * CallsClientPage — histórico de chamadas dentro da Central de Widgets.
 *
 * Gating:
 *   - Se o widget `calls_history` está INSTALADO: renderiza a UI normal
 *     (filtros + lista).
 *   - Se NÃO está instalado: mostra `NotEnabledState` com CTA pra
 *     `/widgets` (espelha o padrão de `/widgets/distribution`).
 *   - Enquanto a query carrega: skeleton (evita flash do estado vazio).
 *
 * O SoftphoneWidget global e o DealCallButton nos cards usam o MESMO
 * gate (`useCallsWidget`) — quem desinstala aqui desliga TUDO de
 * telefonia, sem precisar mexer em mais nada.
 */

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconCalendarEvent, IconDots, IconPhone, IconRefresh, IconSettings, IconUsers, IconVolume } from "@tabler/icons-react";
import { toast } from "sonner";

import { AppLoading } from "@/components/crm/app-loading";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PageHeader } from "@/components/crm/page-header";
import { PageGhostButton, pageGhostButtonClass } from "@/components/crm/page-toolbar";
import { CallHistoryTimeline } from "@/features/softphone/components/call-history-timeline";
import {
  CallsSearchFilterBar,
  type CallsFilterState,
} from "@/features/softphone/components/calls-search-filter-bar";
import { useCallsWidget } from "@/features/softphone/hooks/use-calls-widget";
import { syncCalls } from "@/features/softphone/api/extensions";
import { useRouter } from "next/navigation";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4CardSkeleton, D4Menu, D4State } from "@/components/crm/d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Period, D4_PERIOD_PRESET_KEYS_90 } from "@/components/crm/d4/d4-period";
import { todayIso, triggerLabel } from "@/components/crm/d4/d4-period-presets";
import {
  CALLS_PENDING,
  CALLS_SEGMENTS,
  CallsSearchD4,
  CallsStatusSelectD4,
  CallsSubtitleD4,
  CallsToolbarD4,
  segmentOf,
  type CallsSegment,
} from "@/features/softphone/components/calls-d4";

const noopSubscribe = () => () => {};
const DIAL_PENDING = "Ainda não é possível discar por aqui.";

interface CallsClientPageProps {
  navRail?: React.ReactNode;
}

export default function CallsClientPage({ navRail }: CallsClientPageProps = {}) {
  const { status: sessionStatus } = useSession();
  const canFetch = sessionStatus !== "unauthenticated";
  const callsWidget = useCallsWidget(canFetch);
  const d4 = useUiD4Active();
  // O widget pode vir do cache salvo do React Query já no 1º render do
  // navegador; o servidor não tem esse cache e mostra o esqueleto. Segura o
  // esqueleto até hidratar para os dois baterem (React #418).
  const hydrated = useSyncExternalStore(noopSubscribe, () => true, () => false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filters, setFilters] = useState<CallsFilterState>({});
  const queryClient = useQueryClient();
  const router = useRouter();
  // Nova interface: "Período" do ⋯ abre o seletor de datas (dateFrom/dateTo dos filtros de sempre).
  const [periodOpen, setPeriodOpen] = useState(false);
  const menuWrapRef = useRef<HTMLSpanElement>(null);
  const autoSyncedRef = useRef(false);

  // Debounce search → query
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(t);
  }, [search]);

  const syncMutation = useMutation({
    mutationFn: syncCalls,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["calls"] });
      if (res?.reason === "no_api4com_token") {
        // Sem conta Api4com conectada — silencioso (a UI de settings cobre isso).
        return;
      }
      const total = (res?.created ?? 0) + (res?.updated ?? 0);
      if (total > 0) {
        toast.success(
          `Chamadas sincronizadas (${res.created} nova(s), ${res.updated} atualizada(s)).`,
        );
      }
    },
    onError: () => {
      toast.error("Não foi possível sincronizar as chamadas agora.");
    },
  });

  // Sync automático ao abrir a página (uma vez, quando o widget está ativo).
  useEffect(() => {
    if (callsWidget.enabled === true && !autoSyncedRef.current) {
      autoSyncedRef.current = true;
      syncMutation.mutate();
    }
  }, [callsWidget.enabled, syncMutation]);

  // O corte do CSS do cabeçalho: até aqui os filtros ficam na barra de baixo e no ⋯.
  const phone = useMediaQuery("(max-width: 760px)");
  const [total, setTotal] = useState<number>();
  const ready = hydrated && !callsWidget.isLoading;
  const enabled = ready && callsWidget.enabled === true;

  if (d4) {
    const segment = segmentOf(filters.direction, filters.status);
    const onSegment = (sg: CallsSegment) =>
      setFilters((f) => ({
        ...f,
        direction: sg === "in" ? "INBOUND" : sg === "out" ? "OUTBOUND" : undefined,
        status: sg === "missed" ? "MISSED" : f.status === "MISSED" ? undefined : f.status,
      }));
    const onStatus = (v: string) => setFilters((f) => ({ ...f, status: (v || undefined) as CallsFilterState["status"] }));
    // No computador é um botão do cabeçalho; no celular abre pelo "Período" do ⋯.
    const periodPicker = (fromMenu: boolean) => (
      <D4Period
        className="d4-fbtn"
        {...(fromMenu
          ? {
              anchorOnly: true,
              open: periodOpen,
              onOpenChange: (next: boolean) => {
                setPeriodOpen(next);
                if (!next) menuWrapRef.current?.querySelector("button")?.focus();
              },
            }
          : null)}
        presets={D4_PERIOD_PRESET_KEYS_90}
        value={{ from: filters.dateFrom ?? "", to: filters.dateTo ?? "" }}
        onChange={({ from, to }) => setFilters((f) => ({ ...f, dateFrom: from || undefined, dateTo: to || undefined }))}
      />
    );
    return (
      <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
        {navRail ?? <NavRailSpacer />}
        <main className="d4-tk-page d4-cl-page min-w-0 overflow-auto">
          <D4PageHeader
            as="header"
            title="Ligações"
            standard={{
              phoneGap: 8,
              phoneSubtitle: <CallsSubtitleD4 enabled={enabled} />,
              summary: enabled
                ? {
                    items: [
                      total === undefined ? null : <><strong>{total.toLocaleString("pt-BR")}</strong> {total === 1 ? "ligação" : "ligações"}</>,
                      <CallsSubtitleD4 key="ramal" enabled />,
                    ],
                  }
                : undefined,
              ...(phone || !enabled
                ? null
                : {
                    search: <CallsSearchD4 placeholder="Nome ou número…" value={search} onChange={setSearch} />,
                    filters: (
                      <>
                        {periodPicker(false)}
                        <CallsStatusSelectD4 value={filters.status ?? ""} onChange={onStatus} />
                      </>
                    ),
                    shortcuts: <D4HeaderChips label="Direção" options={CALLS_SEGMENTS} value={segment} onChange={onSegment} />,
                    // Traz as ligações novas da Api4com e recarrega a lista: é o "atualizar" desta tela.
                    refresh: {
                      label: "Sincronizar com a Api4com",
                      onRefresh: () => syncMutation.mutate(),
                      refreshing: syncMutation.isPending,
                      status: "Sincronizando…",
                    },
                  }),
              primary: (
                <>
                  {phone ? <D4PendingBadge title={DIAL_PENDING} /> : null}
                  <button type="button" className="d4-btn d4-tk-new" data-d4-cta disabled title={DIAL_PENDING}>
                    <IconPhone aria-hidden />
                    <span>Discar</span>
                  </button>
                </>
              ),
              menu: (
                <span ref={menuWrapRef} className="d4-cl-menuwrap">
                  <D4Menu
                    label="Mais ações de ligações"
                    tip
                    menuLabel="Ações de ligações"
                    icon={phone ? undefined : IconDots}
                    align="end"
                    items={[
                      ...(phone
                        ? [
                            {
                              label: "Período",
                              icon: IconCalendarEvent,
                              description: filters.dateFrom || filters.dateTo
                                ? triggerLabel({ from: filters.dateFrom ?? "", to: filters.dateTo ?? "" }, todayIso(), D4_PERIOD_PRESET_KEYS_90)
                                : "Todas as datas",
                              disabled: !enabled,
                              onSelect: () => setPeriodOpen(true),
                            },
                            {
                              label: syncMutation.isPending ? "Sincronizando…" : "Sincronizar com a Api4com",
                              icon: IconRefresh,
                              loading: syncMutation.isPending,
                              disabled: !enabled,
                              onSelect: () => syncMutation.mutate(),
                            },
                          ]
                        : []),
                      { label: "Configurações do softphone", icon: IconSettings, onSelect: () => router.push("/widgets?configure=calls_history") },
                      // sem dado na API: no celular são botões desligados da barra; no computador ficam aqui
                      ...(phone
                        ? []
                        : [
                            { label: "Discar", icon: IconPhone, disabled: true, pending: DIAL_PENDING, separated: true },
                            { label: "Só com gravação", icon: IconVolume, disabled: true, pending: CALLS_PENDING },
                            { label: "Filtrar por atendente", icon: IconUsers, disabled: true, pending: CALLS_PENDING },
                          ]),
                    ]}
                  />
                  {phone ? periodPicker(true) : null}
                </span>
              ),
            }}
          />
          {!ready ? (
            <D4CardSkeleton cards={4} label="Carregando o histórico…" />
          ) : !enabled ? (
            <D4State
              icon={IconPhone}
              title="Módulo de Telefonia não habilitado"
              text="O histórico de ligações, o softphone e o botão de ligar nos cards fazem parte do widget de Telefonia. Ative-o na Central de Widgets."
              actions={
                <Link href="/widgets" className="d4-btn d4-cl-primary">
                  Ir para a Central de Widgets
                </Link>
              }
            />
          ) : (
            <CallHistoryTimeline
              search={debouncedSearch}
              filters={filters}
              onClearFilters={() => {
                setSearch("");
                setFilters({});
              }}
              onTotal={setTotal}
              d4Toolbar={
                phone ? (
                  <CallsToolbarD4
                    search={search}
                    onSearch={setSearch}
                    segment={segment}
                    onSegment={onSegment}
                    status={filters.status ?? ""}
                    onStatus={onStatus}
                  />
                ) : null
              }
            />
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="v2-screen grid min-w-0 grid-cols-[var(--nav-rail-w,72px)_minmax(0,1fr)] gap-3 overflow-hidden p-3 sm:gap-4 sm:p-4">
      {navRail ?? <NavRailSpacer />}

      <main className="flex min-h-0 min-w-0 flex-col gap-3 overflow-hidden sm:gap-4">
        <PageHeader
          icon={<IconPhone size={22} stroke={2.2} />}
          title="Chamadas"
          center={
            <CallsSearchFilterBar
              search={search}
              onSearch={setSearch}
              filters={filters}
              onFiltersChange={setFilters}
            />
          }
          actions={
            <div className="flex shrink-0 items-center gap-2">
              <PageGhostButton
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
                title="Sincronizar chamadas com a Api4com"
              >
                <IconRefresh
                  size={15}
                  className={syncMutation.isPending ? "animate-spin" : undefined}
                />
                <span className="hidden sm:inline">
                  {syncMutation.isPending ? "Sincronizando…" : "Sincronizar"}
                </span>
                <span className="sm:hidden">
                  {syncMutation.isPending ? "Sinc…" : "Sinc"}
                </span>
              </PageGhostButton>
              <Link
                href="/widgets?configure=calls_history"
                className={pageGhostButtonClass()}
                title="Configurações do softphone"
              >
                <IconSettings size={15} />
                <span className="hidden sm:inline">Configurações</span>
              </Link>
            </div>
          }
        />

        <div data-d4-part={d4 ? "sbody" : undefined} className="contents">
        {!hydrated || callsWidget.isLoading ? (
          <SkeletonState />
        ) : callsWidget.enabled !== true ? (
          <NotEnabledState />
        ) : (
          <CallHistoryTimeline search={debouncedSearch} filters={filters} />
        )}
        </div>
      </main>
    </div>
  );
}

function NotEnabledState() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] p-12 text-center shadow-[var(--glass-shadow-sm)] backdrop-blur-md">
      <IconPhone size={36} className="text-[var(--text-muted)]" />
      <p className="font-display text-[16px] font-bold text-[var(--text-primary)]">
        Módulo de Telefonia não habilitado
      </p>
      <p className="max-w-md font-body text-[13px] text-[var(--text-muted)]">
        O histórico de chamadas, o softphone integrado e o botão de ligar nos
        cards fazem parte do widget de Telefonia. Ative-o na Central de Widgets
        para liberar esta área.
      </p>
      <a
        href="/widgets"
        className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)] px-4 py-2 font-display text-[13px] font-bold text-white transition-all hover:-translate-y-px"
      >
        Ir para a Central de Widgets
      </a>
    </div>
  );
}

function SkeletonState() {
  return (
    <AppLoading />
  );
}
