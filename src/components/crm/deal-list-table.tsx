"use client";

import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";

import { DataView, DataRow } from "@/components/automations/data-view";
import type { CardsTableView } from "@/components/automations/view-toggle";
import { cn } from "@/lib/utils";
import { ChatAvatar } from "@/components/inbox/chat-avatar";
import { AVATAR_SIZE } from "@/lib/avatar";

import { BadgeGlass } from "./badge-glass";
import { CheckboxGlass } from "./checkbox-glass";
import { ColumnResizer, useColumnWidths } from "./column-resizer";
import { ListHScroll } from "./list-hscroll";
import { LIST_PAGE_STACK_CLASS } from "./pagination-glass";
import { SortableHeader, type SortDir } from "./sortable-header";
import { StageDot } from "./stage-dot";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { IconCircleX, IconTrophy } from "@tabler/icons-react";
import {
  D4Avatar,
  D4Badge,
  D4StagePill,
  D4Tag,
  firstNameD4,
  splitTagsD4,
  formatBrlD4,
  formatCalendarDateD4,
  formatMessageTimeD4,
} from "./d4";

export type DealListStatus = "OPEN" | "WON" | "LOST";
export type DealListTab = "abertos" | "ganhos" | "perdidos" | "todos";

export type DealListColumnKey =
  | "dealTitle"
  | "contactName"
  | "value"
  | "stageName"
  | "ownerName"
  | "lastInteractionAt"
  | "createdAt"
  | "status";

export interface DealListRow {
  id: string;
  /** Número sequencial do negócio — vira `?deal=` no link da linha. */
  number?: number | null;
  dealTitle: string;
  contactName: string;
  contactInitials: string;
  avatarColor: string;
  channel?: "whatsapp" | null;
  value: string;
  stageName: string;
  stageColor: string;
  ownerName?: string | null;
  createdAt: string;
  /** ISO da última interação (mensagem ou alteração do negócio). */
  lastInteractionAt?: string | null;
  status: DealListStatus;
  // ── Usados só pela nova interface (D4); a atual ignora. ──
  /** Valor numérico (K03: centavos só quando não são zero). */
  valueNum?: number;
  /** Criação ISO (K04/K05: "#N · 02/12"). */
  createdAtIso?: string;
  /** Posição da etapa no funil (cor da pílula, K06). */
  stagePosition?: number;
  /** Etapa atual (menu "Mover de etapa" da linha D4). */
  stageId?: string | null;
  contactId?: string | null;
  contactAvatarUrl?: string | null;
  ownerId?: string | null;
  ownerAvatarUrl?: string | null;
  /** Tags do negócio (linha-cartão D4, como o protótipo `.b-deal-tags`). */
  tags?: { id: string; name: string; color: string | null }[];
}

export const DEAL_LIST_COLUMNS: {
  key: DealListColumnKey;
  label: string;
  fr: string;
  /** Largura mínima — garante overflow horizontal quando cabem muitas colunas. */
  minPx: number;
  locked?: boolean;
}[] = [
  { key: "dealTitle", label: "Negócio", fr: "1.6fr", minPx: 200, locked: true },
  { key: "contactName", label: "Contato", fr: "1.6fr", minPx: 180 },
  { key: "value", label: "Valor", fr: "0.9fr", minPx: 110 },
  { key: "stageName", label: "Etapa", fr: "1.2fr", minPx: 150 },
  { key: "ownerName", label: "Responsável", fr: "1.1fr", minPx: 150 },
  { key: "lastInteractionAt", label: "Última interação", fr: "1.15fr", minPx: 168 },
  { key: "createdAt", label: "Criado em", fr: "1fr", minPx: 120 },
  { key: "status", label: "Status", fr: "0.9fr", minPx: 110 },
];

export const DEFAULT_DEAL_LIST_COLUMN_KEYS: DealListColumnKey[] =
  DEAL_LIST_COLUMNS.map((c) => c.key);

const WIDTHS_STORAGE_KEY = "v2:deals:col-widths:v1";
const COLUMN_WIDTH_DEFAULTS: Record<string, number> = {
  dealTitle: 240,
  contactName: 200,
  value: 120,
  stageName: 170,
  ownerName: 160,
  lastInteractionAt: 176,
  createdAt: 130,
  status: 120,
};

type SortKey = DealListColumnKey;

/**
 * Nova interface (D4): ações na linha, como no protótipo — pílula da etapa e
 * do responsável clicáveis e o "⋯" na coluna "Ações". A tela monta os menus
 * (os mesmos do Kanban D4); a tabela só guarda, por linha, os pedidos de
 * abertura vindos do "⋯" ("Mover de etapa", "Trocar responsável").
 */
export interface DealListRowActionsD4 {
  stage: (deal: DealListRow, ctl: { openRequest: number }) => ReactNode;
  owner: (deal: DealListRow, ctl: { openRequest: number }) => ReactNode;
  more: (
    deal: DealListRow,
    ctl: { onMoveStage: () => void; onChangeOwner: () => void },
  ) => ReactNode;
  /** Botão "+" das tags da linha-cartão (popover de tags do Kanban D4). */
  tags?: (deal: DealListRow) => ReactNode;
}

interface DealListTableProps {
  deals: DealListRow[];
  /** D4: ações na linha (sem isto, etapa e responsável ficam só de leitura). */
  d4Actions?: DealListRowActionsD4;
  statusTab?: DealListTab;
  visibleColumns?: DealListColumnKey[];
  className?: string;
  /** Seleção controlada (ações em massa na Lista). */
  selectedIds?: Set<string>;
  onSelectionChange?: (next: Set<string>) => void;
  view?: CardsTableView;
  /** Última interação já ordenada no servidor, no recorte inteiro. */
  lastInteractionSort?: SortDir;
  onLastInteractionSort?: () => void;
  onClearLastInteractionSort?: () => void;
}

/** "Hoje 12:48", "Ontem 12:48" ou "30/08/2026 12:48". */
function formatLastInteraction(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const startOfDay = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dayDiff = Math.round((startOfDay(new Date()) - startOfDay(d)) / 86_400_000);
  if (dayDiff === 0) return `Hoje ${time}`;
  if (dayDiff === 1) return `Ontem ${time}`;
  const date = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
  return `${date} ${time}`;
}

/** D4: colunas que o protótipo esconde por largura (`.b-hide-sm` / `.b-hide-md`). */
const D4_HIDE_LG = ["lastInteractionAt"] as const;
const D4_HIDE_MD = ["contactName", "ownerName", "createdAt"] as const;

/**
 * D4: a coluna de tags (não é escolhida em "Colunas") e o piso de cada coluna
 * com ela na grade: menor que o da atual, para a tabela caber sem rolar de lado.
 */
const D4_TAGS_TRACK = "minmax(98px, 160fr)";
const D4_MIN_PX: Record<DealListColumnKey, number> = {
  dealTitle: 156,
  contactName: 136,
  value: 96,
  stageName: 168,
  ownerName: 120,
  lastInteractionAt: 120,
  createdAt: 72,
  status: 96,
};

const statusToTab: Record<DealListStatus, Exclude<DealListTab, "todos">> = {
  OPEN: "abertos",
  WON: "ganhos",
  LOST: "perdidos",
};

const statusBadge: Record<
  DealListStatus,
  { variant: "enterprise" | "success" | "lead"; label: string }
> = {
  OPEN: { variant: "enterprise", label: "Aberto" },
  WON: { variant: "success", label: "Ganho" },
  LOST: { variant: "lead", label: "Perdido" },
};

/** Mesma URL do clique simples: o kanban abre o negócio em `?deal=`. */
export function dealListOpenHref(number: number | null | undefined): string {
  if (typeof number === "number" && Number.isFinite(number)) {
    return `/pipeline?deal=${encodeURIComponent(String(number))}`;
  }
  return "/pipeline";
}

function resolveColumns(keys?: DealListColumnKey[]) {
  const ordered = keys?.length
    ? DEAL_LIST_COLUMNS.filter((c) => keys.includes(c.key) || c.locked)
    : DEAL_LIST_COLUMNS;
  // garante Negócio sempre presente e na ordem canônica
  const seen = new Set(ordered.map((c) => c.key));
  if (!seen.has("dealTitle")) {
    return [DEAL_LIST_COLUMNS[0], ...ordered];
  }
  return ordered;
}

export function DealListTable({
  deals,
  statusTab = "abertos",
  visibleColumns,
  className,
  selectedIds,
  onSelectionChange,
  view = "cards",
  lastInteractionSort = null,
  onLastInteractionSort,
  onClearLastInteractionSort,
  d4Actions,
}: DealListTableProps) {
  const [sortKey, setSortKey] = useState<SortKey>("createdAt");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [internalSelected, setInternalSelected] = useState<Set<string>>(new Set());
  const selected = selectedIds ?? internalSelected;
  const setSelected = (updater: Set<string> | ((prev: Set<string>) => Set<string>)) => {
    const next =
      typeof updater === "function" ? updater(selectedIds ?? internalSelected) : updater;
    if (onSelectionChange) onSelectionChange(next);
    else setInternalSelected(next);
  };
  const { getWidth, setWidth } = useColumnWidths(WIDTHS_STORAGE_KEY, COLUMN_WIDTH_DEFAULTS);
  // Nova interface (D4): mesmas colunas e lógica, células com as peças K01–K12.
  const d4 = useUiD4Active();

  // D4 (protótipo): a coluna "Status" só existe fora da aba Abertos.
  const columns = useMemo(() => {
    const all = resolveColumns(visibleColumns);
    return d4 && statusTab === "abertos" ? all.filter((c) => c.key !== "status") : all;
  }, [visibleColumns, d4, statusTab]);
  // D4: tags em coluna própria, na mesma faixa da linha (junto do "Negócio").
  const tagsColumn = d4 && (Boolean(d4Actions?.tags) || deals.some((d) => d.tags?.length));
  // D4 (protótipo `.b-tbl-deals`): a tabela ocupa a largura da página —
  // cada coluna parte do mínimo e reparte o resto na proporção da largura
  // salva (arrastar o divisor continua mudando a proporção).
  const d4Template = (hide: readonly string[] = []) =>
    [
      "36px",
      ...columns
        .filter((c) => !hide.includes(c.key))
        .flatMap((c) => [
          `minmax(${tagsColumn ? D4_MIN_PX[c.key] : c.minPx}px, ${getWidth(c.key, c.minPx)}fr)`,
          ...(tagsColumn && c.key === "dealTitle" ? [D4_TAGS_TRACK] : []),
        ]),
      ...(d4Actions ? ["64px"] : []),
    ].join(" ");
  const gridTemplate = d4
    ? d4Template()
    : ["42px", ...columns.map((c) => `${getWidth(c.key, c.minPx)}px`)].join(" ");
  // Como no protótipo, colunas saem com a largura (o CSS some com as células
  // e troca a grade): painel até 1370 px sem "Última interação"; até 950 px
  // sem Contato, Responsável e Criado em; até 737 px também sem "Última interação".
  const d4Style = d4
    ? ({
        "--d4-dl-cols": gridTemplate,
        "--d4-dl-cols-lg": d4Template(D4_HIDE_LG),
        "--d4-dl-cols-md": d4Template(D4_HIDE_MD),
        "--d4-dl-cols-sm": d4Template([...D4_HIDE_MD, ...D4_HIDE_LG]),
      } as CSSProperties)
    : undefined;

  const filtered = useMemo(() => {
    const base =
      statusTab === "todos"
        ? deals
        : deals.filter((d) => statusToTab[d.status] === statusTab);
    if (lastInteractionSort) return base;
    const sorted = [...base].sort((a, b) => {
      const av = String(a[sortKey] ?? "");
      const bv = String(b[sortKey] ?? "");
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
    return sorted;
  }, [deals, statusTab, sortKey, sortDir, lastInteractionSort]);

  const handleSort = (key: SortKey) => {
    if (key === "lastInteractionAt" && onLastInteractionSort) {
      onLastInteractionSort();
      return;
    }
    if (lastInteractionSort) onClearLastInteractionSort?.();
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const sortFor = (key: SortKey): SortDir => {
    if (lastInteractionSort) return key === "lastInteractionAt" ? lastInteractionSort : null;
    return sortKey === key ? sortDir : null;
  };

  const allChecked = filtered.length > 0 && filtered.every((d) => selected.has(d.id));
  const someChecked = filtered.some((d) => selected.has(d.id));

  const toggleAll = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allChecked) {
        filtered.forEach((d) => next.delete(d.id));
      } else {
        filtered.forEach((d) => next.add(d.id));
      }
      return next;
    });
  };

  const toggleOne = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  function renderCellD4(d: DealListRow, key: DealListColumnKey) {
    switch (key) {
      case "dealTitle": {
        // Data inválida/ausente não deixa "#1 · " pendurado: mostra só o que existe.
        const created =
          (d.createdAtIso ? formatCalendarDateD4(d.createdAtIso) : "") || d.createdAt || "";
        const caption = [d.number != null ? `#${d.number}` : "", created].filter(Boolean).join(" · ");
        return (
          <div className="d4-list-deal">
            <span className="d4-list-title" title={d.dealTitle}>{d.dealTitle}</span>
            {caption ? <span className="d4-caption">{caption}</span> : null}
          </div>
        );
      }
      case "contactName":
        return (
          <div className="d4-list-contact">
            <D4Avatar
              size="sm"
              name={d.contactName}
              seed={d.contactId ?? d.contactName}
              imageUrl={d.contactAvatarUrl ?? null}
              channel={d.channel ?? null}
              srLabel={false}
            />
            <span className="d4-list-title" title={d.contactName}>{d.contactName}</span>
          </div>
        );
      case "value":
        return (d.valueNum ?? 0) > 0 ? (
          <strong className="d4-list-value">{formatBrlD4(d.valueNum as number)}</strong>
        ) : (
          <span className="d4-meta">Sem valor</span>
        );
      case "stageName":
        return (
          <D4StagePill
            name={d.stageName}
            tone={
              d.status === "WON" ? "won" : d.status === "LOST" ? "lost" : (d.stagePosition ?? 0) + 1
            }
          />
        );
      case "ownerName":
        return d.ownerName ? (
          <span className="d4-list-owner" title={d.ownerName}>
            <D4Avatar size="xs" name={d.ownerName} imageUrl={d.ownerAvatarUrl ?? null} srLabel={false} />
            <span>{firstNameD4(d.ownerName) || d.ownerName}</span>
          </span>
        ) : (
          <span className="d4-meta">Sem responsável</span>
        );
      case "lastInteractionAt":
        return (
          <span className="d4-meta">
            {d.lastInteractionAt ? formatMessageTimeD4(d.lastInteractionAt) : "—"}
          </span>
        );
      case "createdAt":
        return (
          <span className="d4-meta">
            {(d.createdAtIso ? formatCalendarDateD4(d.createdAtIso) : "") || d.createdAt || "—"}
          </span>
        );
      case "status":
        return d.status === "WON" ? (
          <D4Badge tone="success" icon={<IconTrophy aria-hidden />}>Ganho</D4Badge>
        ) : d.status === "LOST" ? (
          <D4Badge icon={<IconCircleX aria-hidden />}>Perdido</D4Badge>
        ) : (
          <D4Badge tone="info">Aberto</D4Badge>
        );
      default:
        return null;
    }
  }

  function renderCell(d: DealListRow, key: DealListColumnKey) {
    if (d4) return renderCellD4(d, key);
    switch (key) {
      case "dealTitle":
        return (
          <div className="min-w-0 leading-tight">
            <span
              title={d.dealTitle}
              className="block truncate font-display text-[14px] font-bold text-[var(--text-primary)]"
            >
              {d.dealTitle}
            </span>
          </div>
        );
      case "contactName":
        return (
          <div className="flex min-w-0 items-center gap-2.5">
            <ChatAvatar
              user={{ id: d.id, name: d.contactName }}
              channel={d.channel ?? null}
              size={AVATAR_SIZE.md}
            />
            <span
              title={d.contactName}
              className="truncate font-display text-[14px] font-bold text-[var(--text-primary)]"
            >
              {d.contactName}
            </span>
          </div>
        );
      case "value":
        return (
          <span className="truncate font-display text-[13px] font-semibold text-[var(--text-secondary)]">
            {d.value}
          </span>
        );
      case "stageName":
        return (
          <div className="min-w-0">
            <StageDot color={d.stageColor} label={d.stageName} />
          </div>
        );
      case "ownerName":
        return (
          <span
            title={d.ownerName ?? undefined}
            className="truncate font-display text-[13px] text-[var(--text-muted)]"
          >
            {d.ownerName ?? "—"}
          </span>
        );
      case "lastInteractionAt":
        return (
          <span className="truncate font-display text-[13px] text-[var(--text-muted)]">
            {formatLastInteraction(d.lastInteractionAt)}
          </span>
        );
      case "createdAt":
        return (
          <span className="truncate font-display text-[13px] text-[var(--text-muted)]">
            {d.createdAt}
          </span>
        );
      case "status": {
        const badge = statusBadge[d.status];
        return (
          <div>
            <BadgeGlass variant={badge.variant}>{badge.label}</BadgeGlass>
          </div>
        );
      }
      default:
        return null;
    }
  }

  const header = (
    <>
      <span className={d4 ? "d4-stbl-ck" : undefined}>
        <CheckboxGlass
          checked={allChecked}
          indeterminate={!allChecked && someChecked}
          onChange={toggleAll}
          aria-label="Selecionar todos"
          touchTarget
        />
      </span>
      {d4 ? <span className="d4-stbl-allt" aria-hidden>Selecionar tudo</span> : null}
      {columns.map((col) => {
        const w = getWidth(col.key, col.minPx);
        const head = (
          <div
            key={col.key}
            className="relative min-w-0 overflow-x-hidden overflow-y-visible pr-1"
            data-d4-col={d4 ? col.key : undefined}
            data-d4-align={d4 && col.key === "value" ? "right" : undefined}
          >
            <SortableHeader
              label={col.label}
              sort={sortFor(col.key)}
              onSort={() => handleSort(col.key)}
            />
            <ColumnResizer
              value={w}
              onChange={(px) => setWidth(col.key, px)}
              min={col.minPx}
              max={480}
            />
          </div>
        );
        return tagsColumn && col.key === "dealTitle" ? (
          <Fragment key={col.key}>
            {head}
            <div className="min-w-0" data-d4-col="tags">
              Tags
            </div>
          </Fragment>
        ) : (
          head
        );
      })}
      {d4 && d4Actions ? (
        <div className="d4-stbl-act" data-d4-col="actions">
          <span className="d4-sr">Ações</span>
        </div>
      ) : null}
    </>
  );

  // D4 é sempre a mesma linha (tabela por CSS no computador, cartão no celular):
  // a escolha Cards/Tabela guardada, comum a outras listas, não vale aqui.
  const shownView: CardsTableView = d4 ? "cards" : view;

  return (
    <ListHScroll className={className} scrollerClassName="pb-1">
      <DataView
        view={shownView}
        columnClass="grid items-center gap-3"
        header={header}
        className={d4 ? "d4-dl" : cn("w-max min-w-full", LIST_PAGE_STACK_CLASS)}
        fitViewport={d4}
        // D4: as colunas vão em variáveis para o CSS trocar a grade por largura.
        style={d4 ? d4Style : { gridTemplateColumns: gridTemplate }}
      >
        {filtered.length === 0 ? (
          <p className="py-10 text-center font-body text-[13px] text-[var(--text-muted)]">
            Nenhum negócio neste status nesta página.
          </p>
        ) : (
          filtered.map((d) => {
            const isChecked = selected.has(d.id);
            if (d4) {
              return (
                <DealListRowD4
                  key={d.id}
                  deal={d}
                  checked={isChecked}
                  onToggle={() => toggleOne(d.id)}
                  columns={columns}
                  renderCell={renderCellD4}
                  actions={d4Actions}
                  tagsColumn={tagsColumn}
                />
              );
            }
            return (
              <DataRow
                key={d.id}
                data-d4-part={view === "cards" ? "list-row" : undefined}
                data-selected={isChecked ? "" : undefined}
                className={cn(
                  "group cursor-pointer",
                  isChecked && "border-primary bg-primary/10",
                )}
              >
                {/* Link real: clique simples segue no app; Ctrl/Cmd, Shift e o
                    botão do meio abrem a mesma URL em outra aba. O checkbox
                    fica fora do <a> para a seleção em massa não navegar. */}
                <Link
                  href={dealListOpenHref(d.number)}
                  prefetch={false}
                  aria-label={`Abrir negócio ${d.dealTitle}`}
                  className="z-0 row-start-1 grid min-w-0 items-center gap-3 rounded-[inherit] text-inherit no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
                  style={
                    d4
                      ? undefined
                      : { gridColumn: "1 / -1", gridRow: 1, gridTemplateColumns: gridTemplate }
                  }
                >
                  <span aria-hidden="true" />
                  {columns.map((col) => (
                    <div key={col.key} className="min-w-0" data-d4-col={d4 ? col.key : undefined}>
                      {renderCell(d, col.key)}
                    </div>
                  ))}
                </Link>
                <span
                  className="relative z-10 flex items-center"
                  style={d4 ? undefined : { gridColumn: 1, gridRow: 1 }}
                  onClick={(e) => e.stopPropagation()}
                  onKeyDown={(e) => e.stopPropagation()}
                >
                  <CheckboxGlass
                    checked={isChecked}
                    onChange={() => toggleOne(d.id)}
                    aria-label={`Selecionar ${d.dealTitle}`}
                    touchTarget
                  />
                </span>
              </DataRow>
            );
          })
        )}
      </DataView>
    </ListHScroll>
  );
}

/**
 * Linha da Lista na nova interface (protótipo `.b-tbl-deals`): o link do
 * negócio é uma camada de clique sob a linha inteira (clique simples segue no
 * app; Ctrl/Cmd, Shift e o botão do meio abrem outra aba), e a seleção, as
 * pílulas e o "⋯" ficam ao lado dele — nada interativo dentro do link.
 */
function DealListRowD4({
  deal,
  checked,
  onToggle,
  columns,
  renderCell,
  actions,
  tagsColumn,
}: {
  deal: DealListRow;
  checked: boolean;
  onToggle: () => void;
  columns: { key: DealListColumnKey; label: string }[];
  renderCell: (d: DealListRow, key: DealListColumnKey) => ReactNode;
  actions?: DealListRowActionsD4;
  tagsColumn: boolean;
}) {
  // Pedidos do "⋯": cada incremento abre o menu da etapa / do responsável.
  const [moveRequest, setMoveRequest] = useState(0);
  const [ownerRequest, setOwnerRequest] = useState(0);
  const cell = (key: DealListColumnKey) => {
    if (actions && key === "stageName") return actions.stage(deal, { openRequest: moveRequest });
    if (actions && key === "ownerName") return actions.owner(deal, { openRequest: ownerRequest });
    return renderCell(deal, key);
  };
  // Até 2 tags, "+N" e o "+" que abre as tags do negócio. Na tabela, coluna estreita
  // mostra 1 (o CSS troca o "+N"). A prévia da última mensagem do protótipo fica de
  // fora: a lista da API não manda a mensagem.
  const tagsCell = () => {
    const tags = deal.tags ?? [];
    const { visible, hidden } = splitTagsD4(tags);
    const add = actions?.tags?.(deal);
    return (
      <div className="min-w-0" data-d4-col="tags">
        {visible.length > 0 || add ? (
          <div className="d4-tags d4-dl-tags">
            {visible.map((t) => (
              <D4Tag key={t.id} tag={t} />
            ))}
            {hidden ? (
              <span className="d4-meta d4-dl-more">
                +{hidden}
                <span className="d4-sr"> tags</span>
              </span>
            ) : null}
            {tags.length > 1 ? (
              <span className="d4-meta d4-dl-more-one">
                +{tags.length - 1}
                <span className="d4-sr"> tags</span>
              </span>
            ) : null}
            {add}
          </div>
        ) : null}
      </div>
    );
  };
  return (
    <DataRow
      data-d4-part="list-row"
      data-selected={checked ? "" : undefined}
      className="group cursor-pointer"
    >
      <Link
        href={dealListOpenHref(deal.number)}
        prefetch={false}
        aria-label={`Abrir negócio ${deal.dealTitle}`}
        className="d4-dl-hit"
      />
      <span className="d4-dl-check d4-stbl-ck">
        <CheckboxGlass
          checked={checked}
          onChange={onToggle}
          aria-label={`Selecionar ${deal.dealTitle}`}
          touchTarget
        />
      </span>
      {columns.map((col) => (
        <Fragment key={col.key}>
          <div
            className={col.key === "dealTitle" ? "d4-stbl-main" : undefined}
            data-d4-col={col.key}
            data-d4-align={col.key === "value" ? "right" : undefined}
            data-label={col.key === "dealTitle" ? undefined : col.label}
          >
            {cell(col.key)}
          </div>
          {tagsColumn && col.key === "dealTitle" ? tagsCell() : null}
        </Fragment>
      ))}
      {actions ? (
        <div className="d4-stbl-act" data-d4-col="actions">
          {actions.more(deal, {
            onMoveStage: () => setMoveRequest((n) => n + 1),
            onChangeOwner: () => setOwnerRequest((n) => n + 1),
          })}
        </div>
      ) : null}
    </DataRow>
  );
}
