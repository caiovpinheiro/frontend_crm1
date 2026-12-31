"use client";

/**
 * Demandas na nova interface (D4) — protótipo d4-m3.js (`demandsPage`, `dmBoard`, `dmCard`):
 * cabeçalho padrão com busca e filtros, atalhos do teclado na dica do cartão e quadro de colunas (uma por vez no
 * celular, com abas). Só apresentação: dados, permissões e gravação vêm de `client-page.tsx`.
 *
 * O que a API ainda não devolve fica desligado com "dado pendente": descrição da coluna,
 * checklist, contagem de comentários no cartão e Arquivar. Trocar de board, nova fase, novo
 * board, excluir board e a visão em lista (funções do CRM sem lugar no protótipo) moram no ⋯.
 */
import * as React from "react";
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconArchive,
  IconArrowsSplit,
  IconBulb,
  IconCalendarEvent,
  IconChecklist,
  IconChevronDown,
  IconChevronUp,
  IconCircleCheck,
  IconColumns,
  IconDots,
  IconEye,
  IconFolders,
  IconInbox,
  IconLayoutKanban,
  IconLayoutList,
  IconLayoutSidebarRight,
  IconMessage2,
  IconMinus,
  IconPlus,
  IconRefresh,
  IconRocket,
  IconSearch,
  IconSparkles,
  IconThumbUp,
  IconTrash,
  IconTrendingUp,
  IconUser,
  IconUserPlus,
  IconX,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Avatar, D4Badge, D4Callout, D4Menu, D4MenuPopup, D4Select, D4State, toastWithUndo, type D4MenuItem, type D4Tone } from "@/components/crm/d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { useMediaQuery } from "@/hooks/use-media-query";
import {
  KIND_LABEL,
  PRIORITY_LABEL,
  type DemandBoardDetail,
  type DemandItem,
  type DemandItemKind,
  type DemandPriority,
  type DemandStage,
} from "@/features/demands/types";

/** Atalhos com o foco no cartão (dica do título). */
export const CARD_KEYS_TIP = "M abre “Mover para…” · Alt + ← → troca de coluna";
export const DEMAND_ARCHIVE_PENDING = "Dado pendente: o CRM ainda não arquiva demandas.";
export const DEMAND_PENDING = "Dado pendente: esta opção ainda não está disponível.";

export const KIND_META: Record<DemandItemKind, { tone: D4Tone; icon: TablerIcon }> = {
  BUG: { tone: "danger", icon: IconAlertCircle },
  IMPROVEMENT: { tone: "info", icon: IconTrendingUp },
  REQUEST: { tone: "neutral", icon: IconMessage2 },
  FEATURE: { tone: "ai", icon: IconSparkles },
  TASK: { tone: "neutral", icon: IconChecklist },
};
/** Ordem dos tipos: os três do protótipo primeiro, depois os outros que o CRM tem. */
export const KIND_ORDER: DemandItemKind[] = ["BUG", "IMPROVEMENT", "REQUEST", "FEATURE", "TASK"];

export const PRIO_META: Record<Exclude<DemandPriority, "NONE">, { tone: D4Tone; icon: TablerIcon }> = {
  URGENT: { tone: "danger", icon: IconAlertTriangle },
  HIGH: { tone: "warning", icon: IconChevronUp },
  MEDIUM: { tone: "neutral", icon: IconMinus },
  LOW: { tone: "neutral", icon: IconChevronDown },
};
const PRIO_ORDER: Exclude<DemandPriority, "NONE">[] = ["URGENT", "HIGH", "MEDIUM", "LOW"];

const STAGE_ICONS: TablerIcon[] = [IconBulb, IconCalendarEvent, IconRocket, IconEye];

/**
 * Subtítulo da coluna (protótipo `COLS[].hint`). A API não devolve descrição da coluna:
 * o texto sai da chave das colunas padrão do servidor; coluna criada pelo usuário fica sem subtítulo.
 */
export const STAGE_HINT: Record<string, string> = {
  ideas: "Sugestões aguardando triagem",
  triage: "Aguardando triagem",
  analysis: "Em análise pela equipe",
  planned: "Aprovado, com data prevista",
  in_progress: "Alguém está trabalhando nisso",
  doing: "Alguém está trabalhando nisso",
  review: "Pronto para validar",
  test: "Pronto para validar",
  open: "Aberto, aguardando confirmação",
  confirmed: "Confirmado pela equipe",
  fixing: "Alguém está trabalhando nisso",
  qa: "Pronto para validar",
  waiting: "Aguardando retorno",
  done: "Entregue",
};

/** Cor e ícone da coluna como no protótipo: quatro tons por posição e verde na coluna final. */
export function stageLook(stage: Pick<DemandStage, "isTerminal">, index: number): { n: number; icon: TablerIcon } {
  if (stage.isTerminal) return { n: 5, icon: IconCircleCheck };
  return { n: (index % 4) + 1, icon: STAGE_ICONS[index % 4] };
}

/** Número da demanda na D4, como no protótipo ("DM-121", "DM-099"). A clássica segue com "#121". */
export const demandRef = (n: number) => `DM-${String(n).padStart(3, "0")}`;
const plural = (n: number, one: string, many: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? name;

export function DemandTypeBadge({ kind }: { kind: DemandItemKind }) {
  const m = KIND_META[kind];
  const Icon = m.icon;
  return (
    <D4Badge tone={m.tone} icon={<Icon aria-hidden />}>
      {KIND_LABEL[kind]}
    </D4Badge>
  );
}

export function DemandVoteChip({
  item,
  big = false,
  disabled,
  onVote,
}: {
  item: Pick<DemandItem, "title" | "votesCount" | "votedByMe">;
  big?: boolean;
  disabled?: boolean;
  onVote: () => void;
}) {
  const voted = Boolean(item.votedByMe);
  return (
    <button
      type="button"
      className="d4-tchip d4-dm-vote"
      data-big={big ? "" : undefined}
      aria-pressed={voted}
      disabled={disabled}
      aria-label={`${voted ? "Retirar meu voto" : "Votar"} em ${item.title}. ${plural(item.votesCount, "voto", "votos")}`}
      onClick={onVote}
    >
      <IconThumbUp aria-hidden />
      <span className="d4-dm-num">{item.votesCount}</span>
    </button>
  );
}

export interface DemandsD4Can {
  create: boolean;
  move: boolean;
  vote: boolean;
  edit: boolean;
  manage: boolean;
}

export interface DemandsD4Props {
  /** Quadro já filtrado (busca, tipo, prioridade, minhas). */
  board: DemandBoardDetail | null;
  /** Demandas abertas do quadro inteiro (fora da coluna final), para o subtítulo. */
  openCount: number;
  /** Total de demandas do quadro sem filtro (decide entre "nenhuma ainda" e "nenhuma com esses filtros"). */
  totalCount: number;
  /** Tipos que existem no quadro sem filtro. */
  kindsInBoard: DemandItemKind[];
  boards: { id: string; name: string; itemCount: number }[];
  activeBoardId: string | null;
  onBoardChange: (id: string) => void;
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: string | null;
  onRetry: () => void;
  /** Atualizar falhou com dados na tela: aviso no topo, dados antigos ficam. */
  refreshFailed: boolean;
  /** Hora dos dados na tela ("14:30"). */
  dataTime: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  search: string;
  onSearch: (q: string) => void;
  kind: string;
  onKindChange: (k: string) => void;
  priority: string;
  onPriorityChange: (p: string) => void;
  mine: boolean;
  onMineChange: (v: boolean) => void;
  /** Sem usuário na sessão o filtro "Minhas" fica desligado. */
  meId: string | null;
  onClearFilters: () => void;
  view: "kanban" | "list";
  onViewChange: (v: "kanban" | "list") => void;
  can: DemandsD4Can;
  onOpenItem: (id: string) => void;
  onVote: (id: string) => void;
  /** Move e resolve quando o servidor confirma (o erro já foi avisado por quem chama). */
  onMove: (id: string, stageId: string, beforeId: string | null, afterId: string | null) => Promise<void>;
  onNew: (stageId?: string) => void;
  onDelete: (item: DemandItem) => void;
  onAssign: (item: DemandItem, assigneeId: string | null) => void;
  onNewStage: () => void;
  onNewBoard: () => void;
  onDeleteBoard: () => void;
}

export function DemandsD4(props: DemandsD4Props) {
  const { board, loading, error, can } = props;
  const phone = useMediaQuery("(max-width: 760px)");
  const filtering = props.search.trim() !== "" || props.kind !== "ALL" || props.priority !== "ALL" || props.mine;
  const [colPick, setColPick] = React.useState<string | null>(null);
  const activeCol = board?.stages.find((s) => s.id === colPick)?.id ?? board?.stages[0]?.id ?? null;
  // Os três tipos do protótipo sempre; Feature e Tarefa só quando o quadro tem (ou o filtro está nele).
  const present = new Set(props.kindsInBoard);
  const kinds = KIND_ORDER.filter((k, i) => i < 3 || present.has(k) || props.kind === k);

  const newButton = can.create ? (
    <button type="button" className="d4-btn d4-tk-new d4-dm-new" data-d4-cta onClick={() => props.onNew()} disabled={!board}>
      <IconPlus aria-hidden />
      <span>Nova demanda</span>
    </button>
  ) : null;

  const menuItems: D4MenuItem[] = [
    ...(props.boards.length > 1
      ? props.boards.map((b) => ({
          label: `${b.name} (${b.itemCount})`,
          group: "Board",
          checked: b.id === props.activeBoardId,
          radio: true,
          onSelect: () => props.onBoardChange(b.id),
        }))
      : []),
    props.view === "kanban"
      ? { label: "Ver em lista", icon: IconLayoutList, separated: props.boards.length > 1, onSelect: () => props.onViewChange("list") }
      : { label: "Ver em quadro", icon: IconLayoutKanban, separated: props.boards.length > 1, onSelect: () => props.onViewChange("kanban") },
    ...(can.manage
      ? [
          { label: "Nova fase", icon: IconColumns, separated: true, onSelect: props.onNewStage, disabled: !board },
          { label: "Novo board", icon: IconLayoutKanban, onSelect: props.onNewBoard },
        ]
      : []),
    ...(can.manage && props.activeBoardId
      ? [{ label: "Excluir board", icon: IconTrash, tone: "danger" as const, onSelect: props.onDeleteBoard }]
      : []),
  ];

  // Clicar no tipo já escolhido tira o filtro.
  const pickKind = (k: string) => props.onKindChange(props.kind === k ? "ALL" : k);
  const searchField = (
    <label className="d4-search d4-dm-search">
      <IconSearch aria-hidden />
      <input
        type="search"
        value={props.search}
        onChange={(e) => props.onSearch(e.target.value)}
        placeholder={phone ? "Buscar demanda por título ou número" : "Buscar demanda…"}
        aria-label="Buscar demanda por título ou número"
        autoComplete="off"
      />
    </label>
  );
  const priority = (
    <D4Select
      className="d4-dm-prio"
      aria-label="Prioridade"
      value={props.priority}
      onValueChange={props.onPriorityChange}
      options={[
        { value: "ALL", label: "Qualquer prioridade" },
        ...PRIO_ORDER.map((p) => ({ value: p, label: `Prioridade ${PRIORITY_LABEL[p].toLowerCase()}` })),
        { value: "NONE", label: "Sem prioridade" },
      ]}
    />
  );

  const about = board?.description?.trim() || "Roadmap interno, bugs e pedidos da equipe";
  const subtitle = loading
    ? "Carregando o quadro…"
    : `${about} · ${plural(props.openCount, "demanda aberta", "demandas abertas")}`;

  let body: React.ReactNode;
  if (loading) {
    body = <BoardSkeleton />;
  } else if (props.denied) {
    body = <D4DeniedState to="a Demandas" />;
  } else if (error) {
    body = (
      <D4State
        kind="error"
        title="Não foi possível carregar o quadro"
        text={error}
        actions={
          <button type="button" className="d4-btn" data-variant="primary" onClick={props.onRetry}>
            Tentar de novo
          </button>
        }
      />
    );
  } else if (!board) {
    body = (
      <div className="d4-dm-fill">
        <D4State
          icon={IconFolders}
          title="Nenhum board ainda"
          text="Crie um board para organizar as demandas da equipe."
          actions={
            can.manage ? (
              <button type="button" className="d4-btn" data-variant="primary" onClick={props.onNewBoard}>
                <IconPlus aria-hidden />
                Novo board
              </button>
            ) : undefined
          }
        />
      </div>
    );
  } else {
    const count = board.stages.reduce((n, s) => n + s.items.length, 0);
    body = (
      <>
        {props.refreshFailed ? (
          <D4Callout
            tone="danger"
            icon={IconAlertCircle}
            role="alert"
            title="Não foi possível atualizar o quadro"
            actions={
              <button type="button" className="d4-btn d4-dm-sm" onClick={props.onRefresh} disabled={props.refreshing}>
                <IconRefresh aria-hidden />
                Tentar de novo
              </button>
            }
          >
            {props.dataTime ? `Você está vendo os dados de ${props.dataTime}. Nada foi perdido.` : "Nada foi perdido."}
          </D4Callout>
        ) : null}
        {count === 0 ? (
          <div className="d4-dm-fill">
            {props.totalCount > 0 ? (
              <D4State
                icon={IconSearch}
                title="Nenhuma demanda com esses filtros"
                text={
                  props.search.trim()
                    ? `Nada encontrado para “${props.search.trim()}”. Confira a grafia ou limpe os filtros.`
                    : "Tente outra combinação de tipo, prioridade ou responsável."
                }
                actions={
                  <button type="button" className="d4-btn" data-variant="primary" onClick={props.onClearFilters}>
                    <IconX aria-hidden />
                    Limpar filtros
                  </button>
                }
              />
            ) : (
              <D4State
                icon={IconFolders}
                title="Nenhuma demanda ainda"
                text="Registre a primeira ideia, bug ou pedido da equipe. Todo mundo pode votar no que importa mais."
                actions={newButton}
              />
            )}
          </div>
        ) : props.view === "list" ? (
          <DemandListD4 board={board} can={can} onOpenItem={props.onOpenItem} onDelete={props.onDelete} />
        ) : (
          <Board
            {...props}
            board={board}
            filtering={filtering}
            phone={phone}
            activeCol={activeCol}
            onActiveCol={setColPick}
          />
        )}
      </>
    );
  }

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-tk-page d4-dm-page min-w-0 overflow-auto" aria-busy={loading}>
        <D4PageHeader
          as="header"
          title="Demandas"
          hint={about}
          standard={{
            phoneGap: 8,
            phoneSubtitle: subtitle,
            summary: board
              ? { items: [<><strong>{props.openCount.toLocaleString("pt-BR")}</strong> {props.openCount === 1 ? "demanda aberta" : "demandas abertas"}</>] }
              : undefined,
            ...(phone
              ? null
              : {
                  search: searchField,
                  filters: (
                    <>
                      <button
                        type="button"
                        className="d4-btn d4-fbtn"
                        data-on={props.mine ? "true" : undefined}
                        aria-pressed={props.mine}
                        disabled={!props.meId}
                        onClick={() => props.onMineChange(!props.mine)}
                      >
                        <IconUser aria-hidden />
                        <span>Minhas</span>
                      </button>
                      {priority}
                      {filtering ? (
                        <button type="button" className="d4-btn d4-fbtn" onClick={props.onClearFilters}>
                          <IconX aria-hidden />
                          <span>Limpar filtros</span>
                        </button>
                      ) : null}
                    </>
                  ),
                  shortcuts: (
                    <D4HeaderChips
                      label="Filtrar por tipo"
                      options={[{ id: "ALL", label: "Todos os tipos" }, ...kinds.map((k) => ({ id: k as string, label: KIND_LABEL[k], icon: KIND_META[k].icon }))]}
                      value={props.kind}
                      onChange={pickKind}
                    />
                  ),
                  refresh: {
                    label: "Atualizar",
                    onRefresh: props.onRefresh,
                    refreshing: props.refreshing,
                    status: "Atualizando o quadro",
                    tip: props.dataTime ? `Atualizar · dados de ${props.dataTime}` : undefined,
                    disabled: loading,
                  },
                }),
            primary: newButton,
            menu: menuItems.length > 0 ? <D4Menu className="d4-dm-more" label="Mais ações de demandas" tip menuLabel="Ações de demandas" items={menuItems} align="end" /> : undefined,
          }}
        />
        {phone ? (
          <div className="d4-dm-tools">
            {searchField}
            <div className="d4-dm-cluster" role="group" aria-label="Filtrar por tipo">
              {kinds.map((k) => {
                const Icon = KIND_META[k].icon;
                return (
                  <button key={k} type="button" className="d4-tchip d4-dm-chip" aria-pressed={props.kind === k} onClick={() => pickKind(k)}>
                    <Icon aria-hidden />
                    <span>{KIND_LABEL[k]}</span>
                  </button>
                );
              })}
              <button
                type="button"
                className="d4-tchip d4-dm-chip"
                aria-pressed={props.mine}
                disabled={!props.meId}
                onClick={() => props.onMineChange(!props.mine)}
              >
                <IconUser aria-hidden />
                <span>Minhas</span>
              </button>
            </div>
            {priority}
            {filtering ? (
              <button type="button" className="d4-btn d4-dm-tbtn" data-variant="ghost" onClick={props.onClearFilters}>
                <IconX aria-hidden />
                Limpar filtros
              </button>
            ) : null}
            <button type="button" className="d4-btn d4-dm-tbtn d4-dm-refresh" onClick={props.onRefresh} disabled={props.refreshing || loading}>
              <IconRefresh aria-hidden />
              <span>{props.refreshing ? "Atualizando…" : "Atualizar"}</span>
            </button>
          </div>
        ) : null}
        <div className="d4-dm-body">{body}</div>
      </main>
    </div>
  );
}

function BoardSkeleton() {
  return (
    <div className="d4-dm-board" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <div key={i} className="d4-dm-col" data-active={i === 0 ? "" : undefined}>
          <div className="d4-dm-colhead">
            <D4Skeleton className="d4-dm-sk-tile" />
            <D4Skeleton className="d4-dm-sk-line" />
          </div>
          <div className="d4-dm-list">
            <D4Skeleton className="d4-dm-sk-card" />
            <D4Skeleton className="d4-dm-sk-card" />
            {i % 2 ? null : <D4Skeleton className="d4-dm-sk-card" />}
          </div>
        </div>
      ))}
    </div>
  );
}

type BoardProps = DemandsD4Props & {
  board: DemandBoardDetail;
  filtering: boolean;
  phone: boolean;
  activeCol: string | null;
  onActiveCol: (id: string) => void;
};

function Board(props: BoardProps) {
  const { board, can } = props;
  const [dragId, setDragId] = React.useState<string | null>(null);
  const [overCol, setOverCol] = React.useState<string | null>(null);
  const [moveMenu, setMoveMenu] = React.useState<{ id: string; anchor: HTMLElement } | null>(null);
  const anchorRef = React.useRef<HTMLElement | null>(null);

  const stageOf = (id: string) => board.stages.find((s) => s.items.some((i) => i.id === id));

  const move = React.useCallback(
    (item: DemandItem, toStageId: string, refocus: boolean) => {
      const from = board.stages.find((s) => s.items.some((i) => i.id === item.id));
      const to = board.stages.find((s) => s.id === toStageId);
      if (!from || !to || from.id === to.id) return;
      const idx = from.items.findIndex((i) => i.id === item.id);
      const backAfter = from.items[idx - 1]?.id ?? null;
      const backBefore = from.items[idx + 1]?.id ?? null;
      const last = to.items[to.items.length - 1]?.id ?? null;
      props.onActiveCol(to.id);
      void props
        .onMove(item.id, to.id, null, last)
        .then(() => {
          toastWithUndo({
            message: `${demandRef(item.number)} movida para ${to.name}`,
            onUndo: () => {
              props.onActiveCol(from.id);
              void props.onMove(item.id, from.id, backBefore, backAfter).catch(() => undefined);
            },
          });
          if (refocus) {
            requestAnimationFrame(() => document.querySelector<HTMLElement>(`[data-dm-card="${item.id}"]`)?.focus());
          }
        })
        .catch(() => undefined);
    },
    [board.stages, props],
  );

  const onCardKey = (e: React.KeyboardEvent<HTMLElement>, item: DemandItem) => {
    if (!can.move) return;
    const stageIdx = board.stages.findIndex((s) => s.items.some((i) => i.id === item.id));
    if (e.altKey && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const to = board.stages[stageIdx + (e.key === "ArrowLeft" ? -1 : 1)];
      if (to) move(item, to.id, true);
    } else if (!e.altKey && !e.metaKey && !e.ctrlKey && (e.key === "m" || e.key === "M")) {
      e.preventDefault();
      anchorRef.current = e.currentTarget;
      setMoveMenu({ id: item.id, anchor: e.currentTarget });
    }
  };

  const moveItems = (item: DemandItem): D4MenuItem[] =>
    board.stages.map((s, i) => ({
      label: s.name,
      icon: stageLook(s, i).icon,
      checked: stageOf(item.id)?.id === s.id,
      radio: true,
      onSelect: () => move(item, s.id, true),
    }));

  const menuFor = (item: DemandItem, stage: DemandStage): D4MenuItem[] => [
    { label: "Abrir", description: "Descrição e comentários", icon: IconLayoutSidebarRight, onSelect: () => props.onOpenItem(item.id) },
    ...(can.move
      ? [{ label: "Mover para…", description: `Hoje em ${stage.name}`, icon: IconArrowsSplit, children: moveItems(item) }]
      : []),
    ...(can.edit && props.meId
      ? [
          item.assigneeId === props.meId
            ? { label: "Deixar de ser responsável", icon: IconUserPlus, onSelect: () => props.onAssign(item, null) }
            : { label: "Assumir como responsável", icon: IconUserPlus, onSelect: () => props.onAssign(item, props.meId) },
        ]
      : []),
    { label: "Arquivar", pending: DEMAND_ARCHIVE_PENDING, icon: IconArchive, disabled: true, separated: true },
    ...(can.edit ? [{ label: "Excluir…", icon: IconTrash, tone: "danger" as const, onSelect: () => props.onDelete(item) }] : []),
  ];

  const movingItem = moveMenu ? board.stages.flatMap((s) => s.items).find((i) => i.id === moveMenu.id) : undefined;

  return (
    <>
      <div className="d4-dm-coltabs" role="group" aria-label="Coluna em exibição">
        {board.stages.map((s, i) => {
          const Icon = stageLook(s, i).icon;
          return (
            <button key={s.id} type="button" className="d4-tchip" aria-pressed={props.activeCol === s.id} onClick={() => props.onActiveCol(s.id)}>
              <Icon aria-hidden />
              <span>{s.name}</span>
              <span className="d4-dm-num d4-dm-muted">{s.items.length}</span>
            </button>
          );
        })}
      </div>
      <div className="d4-dm-board" style={{ ["--d4-dm-cols" as string]: String(Math.max(board.stages.length, 1)) }}>
        {board.stages.map((s, i) => {
          const look = stageLook(s, i);
          const Icon = look.icon;
          const headId = `d4-dm-col-${s.id}`;
          return (
            <section
              key={s.id}
              className="d4-dm-col"
              data-n={look.n}
              data-active={props.activeCol === s.id ? "" : undefined}
              data-over={overCol === s.id ? "" : undefined}
              aria-labelledby={headId}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                if (overCol !== s.id) setOverCol(s.id);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOverCol((c) => (c === s.id ? null : c));
              }}
              onDrop={(e) => {
                e.preventDefault();
                const it = dragId ? board.stages.flatMap((x) => x.items).find((x) => x.id === dragId) : undefined;
                setDragId(null);
                setOverCol(null);
                if (it) move(it, s.id, false);
              }}
            >
              <header className="d4-dm-colhead">
                <span className="d4-dm-tile">
                  <Icon aria-hidden />
                </span>
                <div className="d4-dm-colname">
                  <h2 id={headId}>
                    {s.name} <span className="d4-count d4-dm-count">{s.items.length}</span>
                  </h2>
                  {STAGE_HINT[s.key?.toLowerCase()] ? <p className="d4-dm-colhint">{STAGE_HINT[s.key.toLowerCase()]}</p> : null}
                </div>
                {can.create ? (
                  <D4Tip label={`Nova demanda em ${s.name}`}>
                    <button type="button" className="d4-btn d4-dm-ib" data-variant="icon" aria-label={`Nova demanda em ${s.name}`} onClick={() => props.onNew(s.id)}>
                      <IconPlus aria-hidden />
                    </button>
                  </D4Tip>
                ) : null}
              </header>
              {s.items.length ? (
                <ul className="d4-dm-list">
                  {s.items.map((item) => (
                    <DemandCard
                      key={item.id}
                      item={item}
                      can={can}
                      dragging={dragId === item.id}
                      menu={menuFor(item, s)}
                      onOpen={() => props.onOpenItem(item.id)}
                      onVote={() => props.onVote(item.id)}
                      onKey={(e) => onCardKey(e, item)}
                      onDragStart={(e) => {
                        if (!can.move) return;
                        setDragId(item.id);
                        e.dataTransfer.effectAllowed = "move";
                        try {
                          e.dataTransfer.setData("text/plain", item.id);
                        } catch {
                          /* alguns WebViews recusam setData */
                        }
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverCol(null);
                      }}
                    />
                  ))}
                </ul>
              ) : (
                <div className="d4-dm-colempty">
                  {s.isTerminal ? <IconCircleCheck aria-hidden /> : <IconInbox aria-hidden />}
                  <p>
                    {props.filtering
                      ? "Nada nesta coluna com os filtros atuais."
                      : can.move
                        ? "Nenhuma demanda aqui. Arraste um cartão ou use “Mover para…”."
                        : "Nenhuma demanda aqui."}
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </div>
      {moveMenu && movingItem ? (
        <D4MenuPopup
          anchor={anchorRef as React.RefObject<HTMLElement>}
          label={`Mover ${demandRef(movingItem.number)} para`}
          items={moveItems(movingItem)}
          onClose={(refocus) => {
            const el = moveMenu.anchor;
            setMoveMenu(null);
            if (refocus && el.isConnected) el.focus();
          }}
        />
      ) : null}
    </>
  );
}

function DemandCard({
  item,
  can,
  dragging,
  menu,
  onOpen,
  onVote,
  onKey,
  onDragStart,
  onDragEnd,
}: {
  item: DemandItem;
  can: DemandsD4Can;
  dragging: boolean;
  menu: D4MenuItem[];
  onOpen: () => void;
  onVote: () => void;
  onKey: (e: React.KeyboardEvent<HTMLElement>) => void;
  onDragStart: (e: React.DragEvent<HTMLLIElement>) => void;
  onDragEnd: () => void;
}) {
  const prio = item.priority !== "NONE" ? PRIO_META[item.priority] : null;
  const PrioIcon = prio?.icon;
  return (
    <li
      className="d4-dm-card"
      draggable={can.move}
      data-dragging={dragging ? "" : undefined}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <div className="d4-dm-ctop">
        <span className="d4-dm-meta d4-dm-num">{demandRef(item.number)}</span>
        <DemandTypeBadge kind={item.kind} />
        <D4Menu className="d4-dm-ib d4-dm-cmenu" icon={IconDots} label={`Ações de ${item.title}`} menuLabel={`Ações de ${item.title}`} items={menu} />
      </div>
      <D4Tip label={can.move ? CARD_KEYS_TIP : undefined}>
        <button
          type="button"
          className="d4-dm-ctitle"
          data-dm-card={item.id}
          aria-keyshortcuts={can.move ? "M Alt+ArrowLeft Alt+ArrowRight" : undefined}
          onClick={onOpen}
          onKeyDown={onKey}
        >
          {item.title}
        </button>
      </D4Tip>
      {item.description ? <p className="d4-dm-meta d4-dm-clamp">{item.description}</p> : null}
      {prio && PrioIcon ? (
        <div className="d4-dm-cfoot">
          <span className="d4-dm-prio-tag" data-d4-tone={prio.tone}>
            <PrioIcon aria-hidden />
            <span>
              <span className="d4-sr">Prioridade </span>
              {PRIORITY_LABEL[item.priority]}
            </span>
          </span>
        </div>
      ) : null}
      <div className="d4-dm-cf">
        {item.assignee ? (
          <span className="d4-dm-mini">
            <D4Avatar size="xs" name={item.assignee.name} imageUrl={item.assignee.avatarUrl} srLabel={false} />
            <span className="d4-dm-meta">
              <span className="d4-sr">Responsável: </span>
              {firstName(item.assignee.name)}
            </span>
          </span>
        ) : (
          <span className="d4-dm-meta">Sem responsável</span>
        )}
        <span className="d4-dm-grow" />
        <DemandVoteChip item={item} disabled={!can.vote} onVote={onVote} />
      </div>
    </li>
  );
}

function DemandListD4({
  board,
  can,
  onOpenItem,
  onDelete,
}: {
  board: DemandBoardDetail;
  can: DemandsD4Can;
  onOpenItem: (id: string) => void;
  onDelete: (item: DemandItem) => void;
}) {
  const rows = board.stages.flatMap((s) => s.items.map((it) => ({ it, stage: s.name })));
  return (
    <section className="d4-scard d4-dm-tablewrap" aria-label="Demandas">
      <div className="d4-stbl-wrap" tabIndex={0} role="group" aria-label="Tabela de demandas">
      <table className="d4-stbl">
        <thead>
          <tr>
            <th scope="col">Número</th>
            <th scope="col">Título</th>
            <th scope="col">Tipo</th>
            <th scope="col">Coluna</th>
            <th scope="col">Votos</th>
            <th scope="col">Responsável</th>
            {can.edit ? (
              <th scope="col">
                <span className="d4-sr">Ações</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ it, stage }) => (
            <tr key={it.id}>
              <td className="d4-dm-num d4-dm-meta">{demandRef(it.number)}</td>
              <td className="d4-stbl-main">
                <button type="button" className="d4-scell-name d4-dm-rowlink" onClick={() => onOpenItem(it.id)}>
                  {it.title}
                </button>
              </td>
              <td data-label="Tipo">
                <DemandTypeBadge kind={it.kind} />
              </td>
              <td data-label="Coluna">{stage}</td>
              <td className="d4-dm-num" data-label="Votos">{it.votesCount}</td>
              <td data-label="Responsável" data-d4-void={it.assignee ? undefined : ""}>{it.assignee?.name ?? "—"}</td>
              {can.edit ? (
                <td className="d4-stbl-act">
                  <D4Tip label={`Excluir ${demandRef(it.number)}`}>
                    <button type="button" className="d4-btn d4-dm-ib" data-variant="icon" aria-label={`Excluir ${demandRef(it.number)}`} onClick={() => onDelete(it)}>
                      <IconTrash aria-hidden />
                    </button>
                  </D4Tip>
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </section>
  );
}
