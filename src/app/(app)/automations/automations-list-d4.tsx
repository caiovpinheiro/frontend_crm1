"use client";

/**
 * Lista de Automações na nova interface (D4) — protótipo d4-b.js
 * (`automationsPage`/`autosBody`): indicadores, aviso "Com erro", busca
 * com filtros e cartões. "Com erro" vem da auditoria de configuração da
 * API (a conferência só vê configuração, não falhas de envio); a tabela, a
 * miniatura do fluxo, Importar e Excluir já existiam no CRM e ficam, mas as
 * ações de escrita somem sem a permissão que o servidor confere em cada rota.
 */
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4ViewSeg } from "@/components/crm/d4/d4-segment-chips";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconAlertTriangle,
  IconBolt,
  IconChevronRight,
  IconDots,
  IconHistory,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconSearch,
  IconSpeakerphone,
  IconTrash,
  IconUpload,
} from "@tabler/icons-react";

import type { CardsTableView } from "@/components/automations/view-toggle";
import type { AutomationActions } from "@/features/automations-v2/permissions";
import { D4Badge, D4Kpi, D4Menu, D4State } from "@/components/crm/d4";
import { blockKeyForStepType } from "@/components/crm/flow-block-icon";
import { MiniFlow } from "@/components/crm/mini-flow";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import type {
  AutomationListSummary,
  AutomationsAudit,
} from "@/features/automations-v2/api";
import { useMediaQuery } from "@/hooks/use-media-query";
import type { Automation } from "@/lib/automations-data";

const PER_PAGE = [25, 50, 100] as const;

/** 0 = todas, 1 = ativas, 2 = pausadas (mesmos valores da lista clássica). */
export type AutomationsStatusFilter = 0 | 1 | 2;

/** `trigger` em texto livre: a nova interface usa o nome completo do gatilho. */
export type AutomationRowD4 = Omit<Automation, "trigger"> & { trigger: string };

type AuditState = { data?: AutomationsAudit; failed: boolean };
type BrokenAutomation = { id: string; name: string; message: string };

const PENDING_FILTER = "Dado pendente: ainda não dá para filtrar a lista por este estado.";

const num = (n: number) => n.toLocaleString("pt-BR");
const plural = (n: number, one: string, many: string) =>
  `${num(n)} ${n === 1 ? one : many}`;
const hrefOf = (id: string) => `/automations/${id}`;

/** Automações ativas com erro de configuração e o primeiro problema de cada uma. */
export function brokenAutomations(
  audit?: AutomationsAudit,
): BrokenAutomation[] {
  return (audit?.reports ?? [])
    .filter((r) => r.errorCount > 0)
    .map((r) => ({
      id: r.automationId,
      name: r.automationName,
      message:
        r.issues.find((i) => i.severity === "error")?.message ??
        "Configuração incompleta.",
    }));
}

export interface AutomationsListD4Props {
  rows: AutomationRowD4[];
  /** `undefined` enquanto carrega ou se a API falhou: os números mostram "—". */
  summary?: AutomationListSummary;
  audit: AuditState;
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: string | null;
  onRetry: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  filter: AutomationsStatusFilter;
  onFilterChange: (f: AutomationsStatusFilter) => void;
  /** Há busca ou filtro aplicado (decide entre "nenhuma ainda" e "nenhum resultado"). */
  filtered: boolean;
  view: CardsTableView;
  onViewChange: (v: CardsTableView) => void;
  total: number;
  page: number;
  lastPage: number;
  onPageChange: (page: number) => void;
  perPage: number;
  onPerPageChange: (n: number) => void;
  togglingId?: string | null;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onImport: () => void;
  importing: boolean;
  /** Ações de escrita que o servidor permite — sem elas, os controles somem. */
  can: AutomationActions;
}

export function AutomationsListD4(props: AutomationsListD4Props) {
  const {
    rows,
    summary,
    audit,
    loading,
    error,
    query,
    filter,
    total,
    page,
    lastPage,
  } = props;
  // No celular a lista é sempre em cartões: a tabela não cabe e a escolha salva fica para a tela grande.
  const phone = useMediaQuery("(max-width: 760px)");
  const view = phone ? "cards" : props.view;
  const router = useRouter();

  const broken = React.useMemo(
    () => brokenAutomations(audit.data),
    [audit.data],
  );
  const problems = React.useMemo(
    () => new Map(broken.map((b) => [b.id, b.message])),
    [broken],
  );

  const filters: {
    id: AutomationsStatusFilter;
    label: string;
    count?: number;
  }[] = [
    { id: 0, label: "Todas", count: summary?.total },
    { id: 1, label: "Ativas", count: summary?.active },
    { id: 2, label: "Pausadas", count: summary?.paused },
  ];

  const newButton = props.can.create ? (
    <Link href="/automations/new" className="d4-btn d4-tk-new" data-d4-cta>
      <IconPlus aria-hidden />
      <span>Nova automação</span>
    </Link>
  ) : null;

  const errorCount = audit.data ? num(broken.length) : "—";
  const moreMenu = (
  <D4Menu
    align="end"
    icon={phone ? undefined : IconDots}
    label="Mais ações de automações"
    tip
    menuLabel="Ações de automações"
    items={[
      {
        label: "Ir para Campanhas",
        icon: IconSpeakerphone,
        onSelect: () => router.push("/campaigns"),
      },
      ...(props.can.create
        ? [
            {
              label: props.importing ? "Importando…" : "Importar .json",
              icon: IconUpload,
              disabled: props.importing,
              onSelect: props.onImport,
            },
          ]
        : []),
      // No celular estes dois ficam na linha dos atalhos; aqui, no computador.
      ...(phone
        ? []
        : [
            { label: `Só com erro (${errorCount})`, icon: IconAlertTriangle, disabled: true, separated: true, pending: PENDING_FILTER },
            { label: "Só rascunhos", icon: IconPencil, disabled: true, pending: PENDING_FILTER },
          ]),
    ]}
  />
  );

  const searchField = (
    <label className="d4-search d4-ag-search d4-au-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(e) => props.onQueryChange(e.target.value)}
        placeholder={phone ? "Buscar automação ou gatilho" : "Buscar automação…"}
        aria-label="Buscar automação por nome ou descrição"
        autoComplete="off"
      />
    </label>
  );
  const filterChips = filters.map((f) => (
    <button
      key={f.id}
      type="button"
      className="d4-tchip"
      aria-pressed={filter === f.id}
      onClick={() => props.onFilterChange(f.id)}
    >
      {f.label}{" "}
      {f.count === undefined ? null : (
        <span className="d4-ag-n">{num(f.count)}</span>
      )}
    </button>
  ));

  // Celular: busca e atalhos seguem abaixo dos indicadores.
  const toolbar = (
    <div className="d4-ag-tools d4-au-bar">
      {searchField}
      <div
        className="d4-ag-filters"
        role="group"
        aria-label="Filtrar automações"
      >
        {filterChips}
        {[
          { label: "Com erro", count: errorCount },
          { label: "Rascunhos", count: "—" },
        ].map((c) => (
          <button
            key={c.label}
            type="button"
            className="d4-tchip"
            aria-pressed={false}
            disabled
            title={PENDING_FILTER}
          >
            {c.label} <span className="d4-ag-n">{c.count}</span>
          </button>
        ))}
      </div>
    </div>
  );

  let body: React.ReactNode;
  if (total === 0 && !props.filtered) {
    body = (
      <D4State
        icon={IconBolt}
        title="Nenhuma automação ainda"
        text="Crie sua primeira automação ou importe um fluxo em .json."
        actions={newButton}
      />
    );
  } else if (rows.length === 0) {
    body = (
      <D4State
        icon={IconSearch}
        title={
          query.trim()
            ? `Nenhuma automação para “${query.trim()}”`
            : "Nenhuma automação neste filtro"
        }
        text="Confira a grafia ou mostre todas."
        actions={
          <button
            type="button"
            className="d4-btn"
            onClick={() => {
              props.onQueryChange("");
              props.onFilterChange(0);
            }}
          >
            Mostrar todas
          </button>
        }
      />
    );
  } else if (view === "tabela") {
    body = <AutomationsTable {...props} problems={problems} />;
  } else {
    body = (
      <ul className="d4-ag-cards" aria-label="Automações">
        {rows.map((a) => (
          <AutomationCardD4
            key={a.id}
            automation={a}
            problem={problems.get(a.id)}
            toggling={props.togglingId === a.id}
            onToggle={props.onToggle}
            onDelete={props.onDelete}
            can={props.can}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main
        className="d4-tk-page d4-ag-page d4-au-page min-w-0 overflow-auto"
        aria-busy={loading}
      >
        <D4PageHeader
          as="header"
          title="Automações"
          standard={{
            phoneSubtitle: "Fluxos automáticos e gatilhos",
            summary: summary && !props.denied && !error
              ? {
                  items: [
                    <React.Fragment key="total"><strong>{num(summary.total)}</strong> {summary.total === 1 ? "automação" : "automações"}</React.Fragment>,
                    <React.Fragment key="ativas"><strong>{num(summary.active)}</strong> {summary.active === 1 ? "ativa" : "ativas"}</React.Fragment>,
                  ],
                }
              : undefined,
            ...(phone || props.denied
              ? null
              : {
                  search: searchField,
                  shortcuts: (
                    <D4HeaderChips
                      label="Filtrar automações"
                      options={filters.map((f) => ({ id: String(f.id), label: f.label, count: f.count }))}
                      value={String(filter)}
                      onChange={(id) => {
                        const f = filters.find((x) => String(x.id) === id);
                        if (f) props.onFilterChange(f.id);
                      }}
                    />
                  ),
                  views: <D4ViewSeg value={view} onChange={props.onViewChange} />,
                }),
            primary: newButton,
            menu: moreMenu,
          }}
        />

        {loading ? (
          <div className="d4-ag-body">
            <span className="d4-sr" role="status">
              Carregando automações…
            </span>
            <div className="d4-ag-kpis" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <D4Skeleton key={i} className="d4-ag-sk" />
              ))}
            </div>
            <div className="d4-ag-cards" aria-hidden>
              {[1, 2, 3].map((i) => (
                <D4Skeleton key={i} className="d4-ag-sk d4-ag-sk-card" />
              ))}
            </div>
          </div>
        ) : props.denied ? (
          <D4DeniedState to="a Automações" />
        ) : error ? (
          <D4State
            kind="error"
            icon={IconAlertTriangle}
            title="Não foi possível carregar as automações"
            text={error}
            actions={
              <button type="button" className="d4-btn" onClick={props.onRetry}>
                Tentar de novo
              </button>
            }
          />
        ) : (
          <>
            <div className="d4-ag-body">
              <Kpis summary={summary} audit={audit} broken={broken.length} />
              {broken.length > 0 ? (
                <BrokenCallout
                  broken={broken}
                  togglingId={props.togglingId}
                  onPause={props.onToggle}
                  canEdit={props.can.edit}
                />
              ) : null}

              {phone ? toolbar : null}
              {body}
            </div>
            <PaginationGlass
              variant="d4"
              total={total}
              entityLabel="automações"
              entitySingular="automação"
              page={page}
              lastPage={lastPage}
              canPrev={page > 1}
              canNext={page < lastPage}
              onPrev={() => props.onPageChange(page - 1)}
              onNext={() => props.onPageChange(page + 1)}
              perPage={props.perPage}
              perPageOptions={PER_PAGE}
              onPerPageChange={props.onPerPageChange}
            />
          </>
        )}
      </main>
    </div>
  );
}

function Kpis({
  summary,
  audit,
  broken,
}: {
  summary?: AutomationListSummary;
  audit: AuditState;
  broken: number;
}) {
  const auditHint = audit.failed
    ? "não foi possível conferir"
    : !audit.data
      ? "conferindo…"
      : broken === 0
        ? "configuração em ordem"
        : broken === 1
          ? "precisa de correção"
          : "precisam de correção";
  return (
    <section className="d4-ag-kpis" aria-label="Indicadores">
      <D4Kpi
        icon={<IconBolt />}
        label="Ativas"
        value={
          summary ? (
            <>
              {num(summary.active)}{" "}
              <span className="d4-au-of">de {num(summary.total)}</span>
            </>
          ) : (
            "—"
          )
        }
        hint="rodando agora"
      />
      <D4Kpi
        icon={<IconPlayerPause />}
        tone="neutral"
        label="Pausadas"
        value={summary ? num(summary.paused) : "—"}
        hint="não disparam"
      />
      <D4Kpi
        icon={<IconAlertTriangle />}
        tone={broken > 0 ? "danger" : "neutral"}
        label="Com erro"
        value={audit.data ? num(broken) : "—"}
        hint={auditHint}
      />
      <D4Kpi
        icon={<IconHistory />}
        label="Execuções hoje"
        value={summary ? num(summary.runsToday) : "—"}
        hint={
          !summary || summary.runsToday === 0
            ? "nenhuma até agora"
            : `${num(summary.avgSuccess)}% de sucesso`
        }
      />
    </section>
  );
}

/** Uma automação com erro traz as ações; várias viram uma lista de links. */
function BrokenCallout({
  broken,
  togglingId,
  onPause,
  canEdit,
}: {
  broken: BrokenAutomation[];
  togglingId?: string | null;
  onPause: (id: string) => void;
  canEdit: boolean;
}) {
  const [first] = broken;
  const shown = broken.slice(0, 3);
  const rest = broken.length - shown.length;
  return (
    <section
      className="d4-callout d4-au-callout"
      data-d4-tone="danger"
      aria-label="Automações com erro"
    >
      <IconAlertTriangle aria-hidden />
      {broken.length === 1 ? (
        <>
          <div>
            <p className="d4-callout-title">
              1 automação com erro: {first.name}
            </p>
            <p className="d4-callout-text">{first.message}</p>
          </div>
          {canEdit ? (
            <div className="d4-au-cacts">
              <Link
                className="d4-btn"
                href={hrefOf(first.id)}
                aria-label={`Corrigir ${first.name}`}
              >
                Corrigir
              </Link>
              <button
                type="button"
                className="d4-btn"
                data-variant="ghost"
                disabled={togglingId === first.id}
                onClick={() => onPause(first.id)}
              >
                Pausar automação
              </button>
            </div>
          ) : null}
        </>
      ) : (
        <div>
          <p className="d4-callout-title">
            {num(broken.length)} automações com erro
          </p>
          <ul className="d4-au-clist">
            {shown.map((b) => (
              <li key={b.id}>
                <Link className="d4-ag-link" href={hrefOf(b.id)}>
                  {b.name}
                </Link>
                : {b.message}
              </li>
            ))}
            {rest > 0 ? <li>e mais {num(rest)}</li> : null}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Um selo por automação; sem passos, a chave ao lado já diz se está ligada. */
function StatusBadge({
  automation: a,
  problem,
}: {
  automation: AutomationRowD4;
  problem?: string;
}) {
  if (problem)
    return (
      <D4Badge tone="danger" icon={<IconAlertTriangle aria-hidden />}>
        Com erro
      </D4Badge>
    );
  if (a.steps === 0)
    return (
      <D4Badge tone="info" icon={<IconPencil aria-hidden />}>
        Sem passos
      </D4Badge>
    );
  return a.active ? (
    <D4Badge tone="success" icon={<IconPlayerPlay aria-hidden />}>
      Ativa
    </D4Badge>
  ) : (
    <D4Badge icon={<IconPlayerPause aria-hidden />}>Pausada</D4Badge>
  );
}

function ActiveSwitch({
  automation: a,
  pending,
  onToggle,
}: {
  automation: AutomationRowD4;
  pending: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      className="d4-sw"
      data-size="lg"
      aria-checked={a.active}
      aria-label={`${a.active ? "Pausar" : "Ativar"} ${a.name}`}
      disabled={pending}
      onClick={() => onToggle(a.id)}
    />
  );
}

function AutomationMenu({
  automation: a,
  onDelete,
  canDelete,
}: {
  automation: AutomationRowD4;
  onDelete: (id: string) => void;
  canDelete: boolean;
}) {
  const router = useRouter();
  return (
    <D4Menu
      className="d4-ag-more"
      align="end"
      label={`Mais ações de ${a.name}`}
      icon={IconDots}
      menuLabel={`Ações de ${a.name}`}
      items={[
        {
          label: "Editar fluxo",
          icon: IconPencil,
          onSelect: () => router.push(hrefOf(a.id)),
        },
        ...(canDelete
          ? [
              {
                label: "Excluir automação",
                icon: IconTrash,
                separated: true,
                onSelect: () => onDelete(a.id),
              },
            ]
          : []),
      ]}
    />
  );
}

/** Miniatura do fluxo: o gatilho e os primeiros passos. */
function Flow({
  automation: a,
  max,
}: {
  automation: AutomationRowD4;
  max: number;
}) {
  const types = a.stepTypes?.length
    ? a.stepTypes
    : Array.from({ length: a.steps }, () => "action");
  return (
    <div
      className="d4-au-flow"
      role="img"
      aria-label={`Fluxo com ${plural(a.steps, "passo", "passos")}`}
    >
      <MiniFlow
        steps={[
          { blockType: "trigger" },
          ...types.map((t) => ({ blockType: blockKeyForStepType(t) })),
        ]}
        max={max}
        size="sm"
        connected={false}
      />
    </div>
  );
}

/** Sem execução hoje não há taxa: a API devolve 0, que pareceria falha total. */
const successText = (a: AutomationRowD4) =>
  a.runs > 0 ? `${num(a.successRate)}%` : "—";

function AutomationCardD4({
  automation: a,
  problem,
  toggling,
  onToggle,
  onDelete,
  can,
}: {
  automation: AutomationRowD4;
  problem?: string;
  toggling: boolean;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  can: AutomationActions;
}) {
  const action = problem
    ? "Corrigir"
    : a.steps === 0
      ? "Continuar"
      : "Editar fluxo";
  return (
    <li className="d4-scard d4-ag-card" data-off={a.active ? undefined : ""}>
      <div className="d4-ag-top">
        <span
          className="d4-scard-ic d4-ag-ic"
          data-d4-tone={problem ? "danger" : undefined}
          aria-hidden
        >
          <IconBolt />
        </span>
        <StatusBadge automation={a} problem={problem} />
        <span className="d4-tk-spacer" />
        {can.edit ? (
          <ActiveSwitch automation={a} pending={toggling} onToggle={onToggle} />
        ) : null}
        <AutomationMenu
          automation={a}
          onDelete={onDelete}
          canDelete={can.delete}
        />
      </div>
      <h2 className="d4-ag-name">
        <Link href={hrefOf(a.id)}>{a.name}</Link>
      </h2>
      <p className="d4-au-trig">
        <IconBolt aria-hidden />
        <span>{a.trigger}</span>
      </p>
      {problem ? (
        <p className="d4-au-trig d4-au-err">
          <IconAlertTriangle aria-hidden />
          <span>{problem}</span>
        </p>
      ) : null}
      <dl className="d4-ag-stats">
        <div>
          <dt>Sucesso hoje</dt>
          <dd>{successText(a)}</dd>
        </div>
        <div>
          <dt>Execuções hoje</dt>
          <dd>{num(a.runs)}</dd>
        </div>
        <div>
          <dt>Última hoje</dt>
          <dd>{a.lastRun}</dd>
        </div>
      </dl>
      <div className="d4-scard-foot">
        <D4PendingBadge title="Quem cuida desta automação ainda não aparece aqui." />
        <span className="d4-tk-spacer" />
        <Link
          href={hrefOf(a.id)}
          className={problem ? "d4-btn d4-au-fix" : "d4-btn"}
          data-variant={problem ? undefined : "ghost"}
          aria-label={`${action} ${a.name}`}
        >
          <span>{action}</span>
          {problem ? null : <IconChevronRight aria-hidden />}
        </Link>
      </div>
    </li>
  );
}

function AutomationsTable({
  rows,
  problems,
  togglingId,
  onToggle,
  onDelete,
  can,
}: AutomationsListD4Props & { problems: Map<string, string> }) {
  return (
    <section className="d4-scard" aria-label="Automações">
      <div
        className="d4-stbl-wrap"
        tabIndex={0}
        role="group"
        aria-label="Tabela de automações"
      >
        <table className="d4-stbl">
          <thead>
            <tr>
              <th scope="col">Automação</th>
              <th scope="col">Fluxo</th>
              <th scope="col">Sucesso hoje</th>
              <th scope="col">Execuções hoje</th>
              <th scope="col">Última hoje</th>
              <th scope="col">Ativa</th>
              <th scope="col">
                <span className="d4-sr">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const problem = problems.get(a.id);
              return (
                <tr key={a.id}>
                  <td className="d4-stbl-main">
                    <div className="d4-scell-t">
                      <span className="d4-stag">
                        <Link
                          className="d4-scell-name d4-ag-link"
                          href={hrefOf(a.id)}
                        >
                          {a.name}
                        </Link>
                        <StatusBadge automation={a} problem={problem} />
                      </span>
                      <span className="d4-meta">{a.trigger}</span>
                      {problem ? (
                        <span className="d4-meta d4-au-err">{problem}</span>
                      ) : null}
                    </div>
                  </td>
                  <td data-label="Fluxo">
                    <Flow automation={a} max={4} />
                  </td>
                  <td className="d4-num" data-label="Sucesso hoje">{successText(a)}</td>
                  <td className="d4-num" data-label="Execuções hoje">{num(a.runs)}</td>
                  <td data-label="Última hoje">{a.lastRun}</td>
                  <td data-label="Ativa">
                    {can.edit ? (
                      <ActiveSwitch
                        automation={a}
                        pending={togglingId === a.id}
                        onToggle={onToggle}
                      />
                    ) : null}
                  </td>
                  <td className="d4-stbl-act">
                    <AutomationMenu
                      automation={a}
                      onDelete={onDelete}
                      canDelete={can.delete}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
