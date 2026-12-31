"use client";

/**
 * Lista de Agentes de IA na nova interface (D4) — protótipo d4-ag.js
 * (`listPage`/`agentCard`): indicadores, busca com filtros, cartões e rodapé
 * da lista. A tabela, o modelo e o gasto do dia já existiam no CRM e ficam.
 */
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4SeeIn } from "@/components/crm/d4/d4-see-in";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4ViewSeg } from "@/components/crm/d4/d4-segment-chips";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconAlertTriangle,
  IconArrowForwardUp,
  IconBrandWhatsapp,
  IconChevronRight,
  IconCircleCheck,
  IconDots,
  IconDotsVertical,
  IconLayoutGrid,
  IconLayoutList,
  IconMessageChatbot,
  IconMessages,
  IconPencil,
  IconPlayerPause,
  IconPlus,
  IconRobot,
  IconSearch,
  IconTrash,
} from "@tabler/icons-react";

import type { CardsTableView } from "@/components/automations/view-toggle";
import { D4Badge, D4Kpi, D4Menu, D4State } from "@/components/crm/d4";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useMediaQuery } from "@/hooks/use-media-query";

import {
  formatUsdToday,
  handoffShare,
  relativeTime,
  type AgentsFilter,
  type V2AgentRow,
} from "./agents-list-meta";

const PER_PAGE = [25, 50, 100] as const;

const FILTERS: { id: AgentsFilter; label: string }[] = [
  { id: "all", label: "Todos" },
  { id: "on", label: "Ligados" },
  { id: "off", label: "Desligados" },
];

const ABOUT = "Agentes que atendem, qualificam e chamam a equipe na hora certa";

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
const nameOf = (a: V2AgentRow) => a.name || "Agente sem nome";

export interface AgentsListD4Props {
  /** Todos os agentes (indicadores e contagem dos filtros). */
  agents: V2AgentRow[];
  /** Agentes depois da busca e do filtro. */
  visible: V2AgentRow[];
  modelNames?: Map<string, string>;
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: string | null;
  onRetry: () => void;
  query: string;
  onQueryChange: (q: string) => void;
  filter: AgentsFilter;
  onFilterChange: (f: AgentsFilter) => void;
  view: CardsTableView;
  onViewChange: (v: CardsTableView) => void;
  togglingId?: string | null;
  onCreate: () => void;
  onToggle: (a: V2AgentRow) => void;
  onDelete: (a: V2AgentRow) => void;
}

export function AgentsListD4(props: AgentsListD4Props) {
  const { agents, visible, loading, error, query, filter, onCreate } = props;
  // No celular a lista é sempre em cartões: a tabela não cabe e a escolha salva fica para a tela grande.
  const phone = useMediaQuery("(max-width: 760px)");
  const view = phone ? "cards" : props.view;
  const [perPage, setPerPage] = React.useState<number>(50);
  const [pageState, setPage] = React.useState(1);

  const on = agents.filter((a) => a.active).length;
  const conversations = agents.reduce((n, a) => n + (a.conversationsToday ?? 0), 0);
  const handoffs = agents.reduce((n, a) => n + (a.handoffsToday ?? 0), 0);
  const share = handoffShare({ conversationsToday: conversations, handoffsToday: handoffs });
  const counts: Record<AgentsFilter, number> = { all: agents.length, on, off: agents.length - on };

  const lastPage = Math.max(1, Math.ceil(visible.length / perPage));
  const page = Math.min(pageState, lastPage);
  const rows = visible.slice((page - 1) * perPage, page * perPage);

  const newButton = (
    <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={onCreate}>
      <IconPlus aria-hidden />
      <span>Novo agente</span>
    </button>
  );

  const ready = !loading && !props.denied && !error;
  const searchField = (
    <label className="d4-search d4-ag-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={query}
        onChange={(e) => props.onQueryChange(e.target.value)}
        placeholder="Pesquisar agente…"
        aria-label="Pesquisar agente"
        autoComplete="off"
      />
    </label>
  );

  let body: React.ReactNode;
  if (agents.length === 0) {
    body = (
      <D4State
        icon={IconRobot}
        title="Nenhum agente ainda"
        text="Crie um agente, ensine o que ele precisa saber e teste antes de colocar no ar."
        actions={newButton}
      />
    );
  } else if (rows.length === 0) {
    body = (
      <D4State
        icon={IconSearch}
        title="Nenhum resultado"
        text="Nenhum agente com esse nome ou filtro."
        actions={
          <button
            type="button"
            className="d4-btn"
            onClick={() => {
              props.onQueryChange("");
              props.onFilterChange("all");
            }}
          >
            Limpar busca
          </button>
        }
      />
    );
  } else if (view === "tabela") {
    body = <AgentsTable {...props} rows={rows} />;
  } else {
    body = (
      <ul className="d4-ag-cards" aria-label="Agentes de IA">
        {rows.map((a) => (
          <AgentCard
            key={a.id}
            agent={a}
            toggling={props.togglingId === a.id}
            onToggle={props.onToggle}
            onDelete={props.onDelete}
          />
        ))}
      </ul>
    );
  }

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-ag-page min-w-0 overflow-auto" aria-busy={loading}>
        <D4PageHeader
          as="header"
          title="Agentes de IA"
          hint={ABOUT}
          standard={{
            phoneGap: 16,
            phoneSubtitle: ABOUT,
            summary: ready
              ? {
                  items: [
                    <><strong>{agents.length.toLocaleString("pt-BR")}</strong> {agents.length === 1 ? "agente" : "agentes"}</>,
                    <><strong>{on.toLocaleString("pt-BR")}</strong> {on === 1 ? "ligado" : "ligados"}</>,
                  ],
                }
              : undefined,
            ...(phone || !ready
              ? null
              : {
                  search: searchField,
                  shortcuts: (
                    <D4HeaderChips
                      label="Filtrar agentes"
                      options={FILTERS.map((f) => ({ ...f, count: counts[f.id] }))}
                      value={filter}
                      onChange={props.onFilterChange}
                    />
                  ),
                  views: <D4ViewSeg value={view} onChange={props.onViewChange} />,
                }),
            primary: newButton,
            // no computador as visões estão no cabeçalho e o menu não teria mais nada
            menu: phone ? (
              <D4Menu
                label="Mais ações"
                menuLabel="Visualização da lista"
                align="end"
                items={[
                  { group: "Visualização", label: "Cartões", icon: IconLayoutGrid, checked: view === "cards", radio: true, onSelect: () => props.onViewChange("cards") },
                  { group: "Visualização", label: "Tabela", icon: IconLayoutList, checked: view === "tabela", radio: true, onSelect: () => props.onViewChange("tabela") },
                ]}
              />
            ) : undefined,
          }}
        />

        {loading ? (
          <div className="d4-ag-body">
            <span className="d4-sr" role="status">
              Carregando agentes…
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
          <D4DeniedState to="a Agentes de IA" />
        ) : error ? (
          <D4State
            kind="error"
            icon={IconAlertTriangle}
            title="Não foi possível carregar os agentes"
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
              <section className="d4-ag-kpis" aria-label="Indicadores">
                <D4Kpi
                  icon={<IconCircleCheck />}
                  tone="success"
                  label="Ligados"
                  value={on.toLocaleString("pt-BR")}
                  hint={`de ${plural(agents.length, "agente", "agentes")}`}
                />
                <D4Kpi
                  icon={<IconMessages />}
                  tone="ai"
                  label="Conversas hoje"
                  value={conversations.toLocaleString("pt-BR")}
                  hint="nos números que eles atendem"
                />
                <D4Kpi
                  icon={<IconArrowForwardUp />}
                  label="Passaram para a equipe hoje"
                  value={handoffs.toLocaleString("pt-BR")}
                  hint={share === null ? "nenhuma conversa hoje" : `${share}% das conversas de hoje`}
                />
                <D4Kpi
                  icon={<IconPlayerPause />}
                  label="Desligados"
                  value={counts.off.toLocaleString("pt-BR")}
                  hint="conversas vão para a distribuição normal"
                />
              </section>

              {phone ? (
                <div className="d4-ag-tools">
                  {searchField}
                  <div className="d4-ag-filters" role="group" aria-label="Filtrar agentes">
                    {FILTERS.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        className="d4-tchip"
                        aria-pressed={filter === f.id}
                        onClick={() => props.onFilterChange(f.id)}
                      >
                        {f.label} <span className="d4-ag-n">{counts[f.id].toLocaleString("pt-BR")}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}

              {body}
            </div>
            <PaginationGlass
              variant="d4"
              total={visible.length}
              entityLabel="agentes"
              entitySingular="agente"
              page={page}
              lastPage={lastPage}
              canPrev={page > 1}
              canNext={page < lastPage}
              onPrev={() => setPage(page - 1)}
              onNext={() => setPage(page + 1)}
              perPage={perPage}
              perPageOptions={PER_PAGE}
              onPerPageChange={(n) => {
                setPerPage(n);
                setPage(1);
              }}
            />
          </>
        )}
      </main>
    </div>
  );
}

function modelNameOf(a: V2AgentRow, names?: Map<string, string>): string | undefined {
  return a.model ? (names?.get(a.model) ?? a.model) : undefined;
}

function costText(a: V2AgentRow): string {
  return `${a.costPriceSource === "unknown" ? "até" : "≈"} ${formatUsdToday(a.costTodayUsd ?? 0)}`;
}

function costTitle(a: V2AgentRow): string {
  return a.costPriceSource === "unknown"
    ? "Modelo sem preço: estimado pelo preço mais caro do provedor até alguém preencher."
    : "Gasto estimado pelo preço do modelo.";
}

function VersionBadge({ agent }: { agent: V2AgentRow }) {
  const v = agent.lastVersionNumber ?? 0;
  if (v === 0) return <D4Badge>Nunca publicado</D4Badge>;
  return agent.hasUnpublishedChanges ? (
    <D4Badge tone="warning">v{v} · com alterações</D4Badge>
  ) : (
    <D4Badge tone="success">v{v} publicada</D4Badge>
  );
}

/** A lista só traz a quantidade de números: o nome de cada um está na aba "Canais e horários" do agente. */
function Channels({ agent }: { agent: V2AgentRow }) {
  const channels = agent.channelCount ?? 0;
  const testPhones = agent.testPhoneCount ?? 0;
  return (
    <div className="d4-badges">
      {channels > 0 ? (
        <>
          <span className="d4-channel-chip" data-d4-channel="whatsapp">
            <IconBrandWhatsapp aria-hidden stroke={2} />
            <span>{channels === 1 ? "WhatsApp" : plural(channels, "números de WhatsApp", "números de WhatsApp")}</span>
          </span>
          <D4SeeIn screen="Canais e horários" href={`/ai-agents-v2/${agent.id}?section=canais`} />
        </>
      ) : (
        <span className="d4-meta">Nenhum número de WhatsApp</span>
      )}
      {testPhones > 0 ? <D4Badge tone="warning">Fase de teste · {testPhones}</D4Badge> : null}
    </div>
  );
}

function PowerSwitch({ agent, pending, onToggle }: { agent: V2AgentRow; pending: boolean; onToggle: (a: V2AgentRow) => void }) {
  return (
    <button
      type="button"
      role="switch"
      className="d4-sw"
      data-size="lg"
      aria-checked={agent.active}
      aria-label={`${agent.active ? "Desligar" : "Ligar"} ${nameOf(agent)}`}
      disabled={pending}
      onClick={() => onToggle(agent)}
    />
  );
}

function AgentCard({
  agent: a,
  toggling,
  onToggle,
  onDelete,
}: {
  agent: V2AgentRow;
  toggling: boolean;
  onToggle: (a: V2AgentRow) => void;
  onDelete: (a: V2AgentRow) => void;
}) {
  const version = a.lastVersionNumber ?? 0;
  const themes = a.themeCount ?? 0;
  const href = `/ai-agents-v2/${a.id}`;
  return (
    <li className="d4-scard d4-ag-card" data-off={a.active ? undefined : ""}>
      <div className="d4-ag-top">
        <span className="d4-scard-ic d4-ag-ic" data-d4-tone={a.active ? "ai" : undefined} aria-hidden>
          <IconRobot />
        </span>
        {a.active ? (
          <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>Ligado</D4Badge>
        ) : (
          <D4Badge icon={<IconPlayerPause aria-hidden />}>Desligado</D4Badge>
        )}
        <VersionBadge agent={a} />
        <span className="d4-tk-spacer" />
        <PowerSwitch agent={a} pending={toggling} onToggle={onToggle} />
        <AgentMenu agent={a} onDelete={onDelete} card />
      </div>
      <h2 className="d4-ag-name">
        <Link href={href}>{nameOf(a)}</Link>
      </h2>
      <p className="d4-ag-goal">
        {a.autonomyMode === "auto" ? "Responde sozinho" : "Sugere para a equipe aprovar"}
        {themes > 0 ? ` · ${plural(themes, "assunto", "assuntos")}` : ""}
      </p>
      <Channels agent={a} />
      <dl className="d4-ag-stats">
        <div>
          <dt>Conversas hoje</dt>
          <dd>{version === 0 ? "—" : (a.conversationsToday ?? 0).toLocaleString("pt-BR")}</dd>
        </div>
        <div>
          <dt>Para a equipe hoje</dt>
          <dd>
            {version === 0 ? "—" : (a.handoffsToday ?? 0).toLocaleString("pt-BR")}
          </dd>
        </div>
        <div>
          <dt>Versão</dt>
          <dd>{version === 0 ? "—" : `v${version}`}</dd>
        </div>
      </dl>
      <div className="d4-scard-foot">
        <span>Alterado {relativeTime(a.updatedAt)}</span>
        <span className="d4-tk-spacer" />
        <Link href={href} className="d4-btn" data-variant="ghost" aria-label={`${version === 0 ? "Continuar" : "Abrir"} ${nameOf(a)}`}>
          <span>{version === 0 ? "Continuar" : "Abrir"}</span>
          <IconChevronRight aria-hidden />
        </Link>
      </div>
    </li>
  );
}

function AgentsTable({ rows, modelNames, togglingId, onToggle, onDelete }: AgentsListD4Props & { rows: V2AgentRow[] }) {
  return (
    <section className="d4-scard" aria-label="Agentes de IA">
      <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Tabela de agentes">
        <table className="d4-stbl">
          <thead>
            <tr>
              <th scope="col">Agente</th>
              <th scope="col">Onde atende</th>
              <th scope="col">Modelo</th>
              <th scope="col">Hoje</th>
              <th scope="col">Para a equipe</th>
              <th scope="col">Ligado</th>
              <th scope="col">
                <span className="d4-sr">Ações</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((a) => {
              const share = handoffShare(a);
              return (
                <tr key={a.id}>
                  <td className="d4-stbl-main">
                    <div className="d4-scell-t">
                      <span className="d4-stag">
                        <Link className="d4-scell-name d4-ag-link" href={`/ai-agents-v2/${a.id}`}>
                          {nameOf(a)}
                        </Link>
                        <VersionBadge agent={a} />
                      </span>
                      <span className="d4-meta">
                        {a.autonomyMode === "auto" ? "Responde sozinho" : "Sugere para a equipe aprovar"} · alterado{" "}
                        {relativeTime(a.updatedAt)}
                      </span>
                    </div>
                  </td>
                  <td data-label="Onde atende">
                    <Channels agent={a} />
                  </td>
                  <td data-label="Modelo" title={a.model}>{modelNameOf(a, modelNames) ?? "—"}</td>
                  <td data-label="Hoje">
                    <div className="d4-scell-t d4-num">
                      <span>{plural(a.conversationsToday ?? 0, "conversa", "conversas")}</span>
                      <span className="d4-meta" title={costTitle(a)}>
                        {costText(a)}
                      </span>
                    </div>
                  </td>
                  <td data-label="Para a equipe">
                    <div className="d4-scell-t d4-num">
                      <span>{share === null ? "—" : `${share}%`}</span>
                      <span className="d4-meta">{plural(a.handoffsToday ?? 0, "transferência", "transferências")}</span>
                    </div>
                  </td>
                  <td data-label="Ligado">
                    <PowerSwitch agent={a} pending={togglingId === a.id} onToggle={onToggle} />
                  </td>
                  <td className="d4-stbl-act">
                    <AgentMenu agent={a} onDelete={onDelete} />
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

/** "⋯" do agente: Testar, Editar e Excluir (protótipo `card-menu`). */
function AgentMenu({ agent, onDelete, card = false }: { agent: V2AgentRow; onDelete: (a: V2AgentRow) => void; card?: boolean }) {
  const router = useRouter();
  return (
    <D4Menu
      className="d4-ag-more"
      // Alinhado à direita do botão: não abre por cima do cartão vizinho.
      align="end"
      label={`Mais ações de ${nameOf(agent)}`}
      // No cartão o protótipo usa os pontos em pé (d4-ag.js:446).
      icon={card ? IconDotsVertical : IconDots}
      menuLabel={`Ações de ${nameOf(agent)}`}
      items={[
        { label: "Testar", icon: IconMessageChatbot, onSelect: () => router.push(`/ai-agents-v2/${agent.id}?tab=test`) },
        { label: "Editar", icon: IconPencil, onSelect: () => router.push(`/ai-agents-v2/${agent.id}`) },
        { label: "Excluir agente", icon: IconTrash, separated: true, onSelect: () => onDelete(agent) },
      ]}
    />
  );
}
