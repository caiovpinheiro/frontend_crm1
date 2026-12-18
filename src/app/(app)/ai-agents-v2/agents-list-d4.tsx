"use client";

/**
 * Lista de Agentes de IA na nova interface (D4) — protótipo d4-ag.js
 * (`listPage`/`agentCard`): indicadores, busca com filtros, cartões e rodapé
 * da lista. A tabela, o modelo e o gasto do dia já existiam no CRM e ficam.
 */
import * as React from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  IconAlertTriangle,
  IconArrowForwardUp,
  IconBrandWhatsapp,
  IconChevronRight,
  IconCircleCheck,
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
import { D4Badge, D4Kpi, D4State } from "@/components/crm/d4";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { Skeleton } from "@/components/ui/skeleton";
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

const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
const nameOf = (a: V2AgentRow) => a.name || "Agente sem nome";

export interface AgentsListD4Props {
  /** Todos os agentes (indicadores e contagem dos filtros). */
  agents: V2AgentRow[];
  /** Agentes depois da busca e do filtro. */
  visible: V2AgentRow[];
  modelNames?: Map<string, string>;
  loading: boolean;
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
            modelName={modelNameOf(a, props.modelNames)}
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
        <header className="d4-tk-head">
          <div className="d4-tk-idt">
            <h1 className="d4-page-title">Agentes de IA</h1>
            <p className="d4-tk-sub">Agentes que atendem, qualificam e chamam a equipe na hora certa</p>
          </div>
          <div className="d4-tk-acts">{newButton}</div>
        </header>

        {loading ? (
          <div className="d4-ag-body">
            <span className="d4-sr" role="status">
              Carregando agentes…
            </span>
            <div className="d4-ag-kpis" aria-hidden>
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="d4-ag-sk" />
              ))}
            </div>
            <div className="d4-ag-cards" aria-hidden>
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="d4-ag-sk d4-ag-sk-card" />
              ))}
            </div>
          </div>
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

              <div className="d4-ag-tools">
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
                <div className="d4-seg d4-ag-view" role="group" aria-label="Modo de visualização">
                  <button
                    type="button"
                    className="d4-seg-item"
                    aria-label="Cartões"
                    title="Cartões"
                    aria-pressed={view === "cards"}
                    onClick={() => props.onViewChange("cards")}
                  >
                    <IconLayoutGrid aria-hidden />
                  </button>
                  <button
                    type="button"
                    className="d4-seg-item"
                    aria-label="Tabela"
                    title="Tabela"
                    aria-pressed={view === "tabela"}
                    onClick={() => props.onViewChange("tabela")}
                  >
                    <IconLayoutList aria-hidden />
                  </button>
                </div>
              </div>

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

function PowerBadge({ active }: { active: boolean }) {
  return active ? (
    <D4Badge tone="success" icon={<IconCircleCheck aria-hidden />}>
      Ligado
    </D4Badge>
  ) : (
    <D4Badge icon={<IconPlayerPause aria-hidden />}>Desligado</D4Badge>
  );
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

/** A lista só traz a quantidade de números; o nome e o telefone dependem da API. */
function Channels({ agent }: { agent: V2AgentRow }) {
  const channels = agent.channelCount ?? 0;
  const testPhones = agent.testPhoneCount ?? 0;
  return (
    <div className="d4-badges">
      {channels > 0 ? (
        <span className="d4-channel-chip" data-d4-channel="whatsapp">
          <IconBrandWhatsapp aria-hidden stroke={2} />
          <span>{plural(channels, "número de WhatsApp", "números de WhatsApp")}</span>
        </span>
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
  modelName,
  toggling,
  onToggle,
  onDelete,
}: {
  agent: V2AgentRow;
  modelName?: string;
  toggling: boolean;
  onToggle: (a: V2AgentRow) => void;
  onDelete: (a: V2AgentRow) => void;
}) {
  const version = a.lastVersionNumber ?? 0;
  const themes = a.themeCount ?? 0;
  const share = handoffShare(a);
  const href = `/ai-agents-v2/${a.id}`;
  return (
    <li className="d4-scard d4-ag-card" data-off={a.active ? undefined : ""}>
      <div className="d4-ag-top">
        <span className="d4-scard-ic d4-ag-ic" data-d4-tone={a.active ? "ai" : undefined} aria-hidden>
          <IconRobot />
        </span>
        <PowerBadge active={a.active} />
        <VersionBadge agent={a} />
        <span className="d4-tk-spacer" />
        <PowerSwitch agent={a} pending={toggling} onToggle={onToggle} />
        <AgentMenu agent={a} onDelete={onDelete} />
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
            {version > 0 && share !== null ? <span className="d4-meta"> {share}%</span> : null}
          </dd>
        </div>
        <div>
          <dt>Versão</dt>
          <dd>{version === 0 ? "—" : `v${version}`}</dd>
        </div>
      </dl>
      <p className="d4-meta d4-ag-model" title={costTitle(a)}>
        {modelName ? `${modelName} · ` : ""}
        {costText(a)} hoje
      </p>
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
                  <td>
                    <Channels agent={a} />
                  </td>
                  <td title={a.model}>{modelNameOf(a, modelNames) ?? "—"}</td>
                  <td>
                    <div className="d4-scell-t d4-num">
                      <span>{plural(a.conversationsToday ?? 0, "conversa", "conversas")}</span>
                      <span className="d4-meta" title={costTitle(a)}>
                        {costText(a)}
                      </span>
                    </div>
                  </td>
                  <td>
                    <div className="d4-scell-t d4-num">
                      <span>{share === null ? "—" : `${share}%`}</span>
                      <span className="d4-meta">{plural(a.handoffsToday ?? 0, "transferência", "transferências")}</span>
                    </div>
                  </td>
                  <td>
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

const MENU_W = 248;

/** "⋯" do agente: Testar, Editar e Excluir (protótipo `card-menu`). */
function AgentMenu({ agent, onDelete }: { agent: V2AgentRow; onDelete: (a: V2AgentRow) => void }) {
  const router = useRouter();
  const [pos, setPos] = React.useState<{ top: number; left: number } | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const menuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!pos) return;
    menuRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (!triggerRef.current?.contains(t) && !menuRef.current?.contains(t)) setPos(null);
    };
    // Menu fixo na tela: some quando a tela muda de tamanho ou o botão sai do lugar ao rolar.
    const close = () => setPos(null);
    const start = triggerRef.current?.getBoundingClientRect();
    const onScroll = () => {
      const now = triggerRef.current?.getBoundingClientRect();
      if (!start || !now || Math.abs(now.top - start.top) + Math.abs(now.left - start.left) > 1) setPos(null);
    };
    document.addEventListener("mousedown", onDown);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("mousedown", onDown);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [pos]);

  function toggle() {
    const r = triggerRef.current?.getBoundingClientRect();
    if (pos || !r) return setPos(null);
    const height = 160;
    setPos({
      top: r.bottom + 6 + height > window.innerHeight ? Math.max(8, r.top - 6 - height) : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - MENU_W - 8)),
    });
  }

  function run(action: () => void) {
    return () => {
      setPos(null);
      triggerRef.current?.focus();
      action();
    };
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key === "Escape") {
      e.preventDefault();
      setPos(null);
      triggerRef.current?.focus();
      return;
    }
    if (e.key === "Tab") return setPos(null);
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const items = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
    const at = items.indexOf(document.activeElement as HTMLButtonElement);
    const next =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? items.length - 1
          : (at + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
    items[next]?.focus();
  }

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className="d4-btn d4-ag-more"
        data-variant="icon"
        aria-haspopup="menu"
        aria-expanded={Boolean(pos)}
        aria-label={`Mais ações de ${nameOf(agent)}`}
        onClick={toggle}
      >
        <IconDotsVertical aria-hidden />
      </button>
      {pos
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label={`Ações de ${nameOf(agent)}`}
              className="d4-menu"
              style={{ position: "fixed", top: pos.top, left: pos.left, width: MENU_W, zIndex: "var(--z-popover)" }}
              onKeyDown={onKeyDown}
            >
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                onClick={run(() => router.push(`/ai-agents-v2/${agent.id}?tab=test`))}
              >
                <IconMessageChatbot aria-hidden />
                <span>Testar</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                onClick={run(() => router.push(`/ai-agents-v2/${agent.id}`))}
              >
                <IconPencil aria-hidden />
                <span>Editar</span>
              </button>
              <div className="d4-menu-sep" role="separator" />
              <button type="button" role="menuitem" className="d4-menu-item" onClick={run(() => onDelete(agent))}>
                <IconTrash aria-hidden />
                <span>Excluir agente</span>
              </button>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
