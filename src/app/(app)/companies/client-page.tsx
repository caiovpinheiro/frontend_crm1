"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";

import {
  IconAdjustmentsHorizontal,
  IconAlertTriangle,
  IconBuilding,
  IconBuildingCommunity,
  IconCheck,
  IconColumns,
  IconDots,
  IconDownload,
  IconFileImport,
  IconFileSpreadsheet,
  IconLayoutGrid,
  IconList,
  IconMail,
  IconMailOff,
  IconPencil,
  IconPhone,
  IconPhoneOff,
  IconPlus,
  IconRotateClockwise,
  IconSearch,
  IconSettings,
  IconTrash,
} from "@tabler/icons-react";
import { Building2 } from "lucide-react";
import { toast } from "sonner";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { isDeniedError } from "@/lib/load-error";
import { useCan } from "@/hooks/use-my-permissions";
import {
  ImportPanel,
  downloadCompanyTemplateXlsx,
  downloadFromApi,
} from "@/features/pipeline-v2/import-export";
import { apiUrl } from "@/lib/api";
import { InputGlass } from "@/components/crm/input-glass";
import { formControlClass, formLabelClass } from "@/components/ui/form-dialog";
import { AppLoading } from "@/components/crm/app-loading";
import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import { DataView, DataRow } from "@/components/automations/data-view";
import { ViewToggle, useCardsTableView, type CardsTableView } from "@/components/automations/view-toggle";
import { PageChrome } from "@/components/crm/page-header";
import { SectionHeader } from "@/components/crm/section-header";
import { D4Period, D4_PERIOD_PRESET_KEYS_90 } from "@/components/crm/d4/d4-period";
import {
  PeriodCalendarButton,
  PeriodIsoRangePanel,
} from "@/components/crm/period-calendar-button";
import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { SearchFilterBar } from "@/components/crm/search-filter-bar";
import { FilterChip } from "@/components/crm/filter-popover";
import { FilterCategoryColumn, FilterColumnsModal } from "@/components/crm/filter-columns-modal";
import { ListColumnLabel, LIST_ACTIONS_CELL_CLASS, LIST_ACTIONS_TRACK, SortableHeader, type SortDir } from "@/components/crm/sortable-header";
import {
  ColumnResizer,
  parseWidthClass,
  useColumnWidths,
} from "@/components/crm/column-resizer";
import { LIST_PAGE_PANE_CLASS, LIST_PAGE_STACK_CLASS, PaginationGlass } from "@/components/crm/pagination-glass";
import { EmptyState } from "@/components/crm/empty-state";
import { CheckboxGlass } from "@/components/crm/checkbox-glass";
import { ButtonGlass } from "@/components/crm/button-glass";
import { BadgeGlass } from "@/components/crm/badge-glass";
import { KpiCard, KpiSquareScroll, type KpiTone } from "@/components/crm/kpi-card";
import { ListHScroll } from "@/components/crm/list-hscroll";
import { cn } from "@/lib/utils";
import { formatPhoneDisplay, normalizePhone } from "@/lib/phone";
import { rowButtonProps } from "@/lib/row-button-props";
import { ChatAvatar } from "@/components/inbox/chat-avatar";
import { AVATAR_SIZE } from "@/lib/avatar";
import {
  OmnisearchHitAvatar,
  OmnisearchHitButton,
  OmnisearchResultsPanel,
  OmnisearchSection,
} from "@/components/crm/omnisearch-results";
import { useOmnisearchMenu } from "@/components/crm/use-omnisearch-menu";
import { useCompaniesOmnisearch } from "@/features/directory-v2/use-directory-omnisearch";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormDialog,
  FormDialogGlyphPlus,
  FormDialogIcon,
  formDialogCancelClass,
  formDialogPrimaryClass,
} from "@/components/ui/form-dialog";

import {
  useCompanies,
  useCompanyFacets,
  useCompanyStats,
  useCreateCompany,
  useDeleteCompany,
} from "@/features/directory-v2/hooks";
import { EditCompanyDialog, FieldInput } from "@/components/companies/edit-company-dialog";
import { useLiveFilter } from "@/hooks/use-live-filter";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { CompanyCardsD4 } from "./_components/company-cards-d4";
import { CompanyMobileListD4, companyMenuItemsD4, companySubtitleD4 } from "./_components/company-mobile-list-d4";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4PendingNote } from "@/components/crm/d4/d4-pending-note";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Menu } from "@/components/crm/d4/d4-menu";
import { D4State } from "@/components/crm/d4/d4-state";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4SegmentChips } from "@/components/crm/d4/d4-segment-chips";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4Avatar, formatCalendarDateD4 } from "@/components/crm/d4";
import type {
  CompanyFacetsDto,
  CompanyListItemDto,
  CompanySegment,
  CompanySortField,
  CompanyStatsDto,
} from "@/features/directory-v2/api";

const DEFAULT_PER_PAGE = 25;
const DEFAULT_PER_PAGE_D4 = 50;
type ViewMode = CardsTableView;

const SEGMENTS: {
  id: CompanySegment;
  label: string;
  tone: KpiTone;
  icon: React.ReactNode;
  value: (s: CompanyStatsDto | undefined) => number | undefined;
}[] = [
  {
    id: "todos",
    label: "Todas",
    tone: "brand",
    icon: <IconBuilding size={20} stroke={2.2} />,
    value: (s) => s?.total,
  },
  {
    id: "com-contatos",
    label: "Com contatos",
    tone: "violet",
    icon: <IconBuildingCommunity size={20} stroke={2.2} />,
    value: (s) => s?.withContacts,
  },
  {
    id: "sem-email",
    label: "Sem e-mail",
    tone: "warning",
    icon: <IconMailOff size={20} stroke={2.2} />,
    value: (s) => s?.withoutEmail,
  },
  {
    id: "sem-telefone",
    label: "Sem telefone",
    tone: "neutral",
    icon: <IconPhoneOff size={20} stroke={2.2} />,
    value: (s) => s?.withoutPhone,
  },
];

interface ColumnDef {
  key: string;
  label: string;
  width: string;
  /** Campo de ordenação server-side, quando aplicável. */
  sortField?: CompanySortField;
  /** Colunas do protótipo ainda sem dado na API (só na nova interface). */
  d4Only?: boolean;
  cell: (c: CompanyListItemDto) => React.ReactNode;
}

function txtCell(v: React.ReactNode) {
  return <span className="block truncate font-display text-[13px] text-[var(--text-secondary)]">{v}</span>;
}

const NATIVE_COLUMNS: ColumnDef[] = [
  {
    key: "number",
    label: "Número",
    width: "w-[100px]",
    sortField: "number",
    cell: (c) => txtCell(c.number != null ? <span className="tabular-nums">#{c.number}</span> : "—"),
  },
  { key: "phone", label: "Telefone", width: "w-[160px]", cell: (c) => txtCell(c.phone ? formatPhoneDisplay(c.phone) : "—") },
  { key: "domain", label: "E-mail", width: "w-[180px]", cell: (c) => txtCell(c.domain ?? "—") },
  { key: "size", label: "CNPJ", width: "w-[150px]", cell: (c) => txtCell(c.size ?? "—") },
  { key: "industry", label: "Setor", width: "w-[140px]", cell: (c) => txtCell(c.industry ?? "—") },
  { key: "cep", label: "CEP", width: "w-[110px]", cell: (c) => txtCell(c.cep ?? "—") },
  { key: "city", label: "Cidade", width: "w-[140px]", cell: (c) => txtCell(c.city ?? "—") },
  { key: "state", label: "Estado", width: "w-[90px]", cell: (c) => txtCell(c.state ?? "—") },
  { key: "address", label: "Endereço", width: "w-[200px]", cell: (c) => txtCell(c.address ?? "—") },
  {
    key: "contacts",
    label: "Contatos",
    width: "w-[100px]",
    cell: (c) => <BadgeGlass variant="enterprise">{c._count.contacts}</BadgeGlass>,
  },
  { key: "porte", label: "Porte", width: "w-[110px]", d4Only: true, cell: () => txtCell("—") },
  { key: "deals", label: "Negócios", width: "w-[110px]", d4Only: true, cell: () => txtCell("—") },
  { key: "owner", label: "Responsável", width: "w-[150px]", d4Only: true, cell: () => txtCell("—") },
  { key: "createdAt", label: "Criado em", width: "w-[130px]", sortField: "createdAt", cell: (c) => txtCell(fmtDateBR(c.createdAt)) },
];

/**
 * Nova interface (D4): contagem de contatos no contador e data "02/12" (K04).
 * `undefined` = célula de sempre.
 */
function companyCellD4(key: string, c: CompanyListItemDto): React.ReactNode | undefined {
  switch (key) {
    case "contacts":
      return (
        <span className="d4-count" data-d4-quiet="">
          {c._count.contacts}
          <span className="d4-sr"> {c._count.contacts === 1 ? "contato" : "contatos"}</span>
        </span>
      );
    case "porte":
    case "deals":
    case "owner":
      return <span className="d4-meta" title="Dado pendente: a lista de empresas ainda não recebe este dado.">—</span>;
    case "createdAt":
      return <span className="d4-meta">{c.createdAt ? formatCalendarDateD4(c.createdAt) || "—" : "—"}</span>;
    default:
      return undefined;
  }
}

const DEFAULT_COLUMN_KEYS = ["number", "phone", "domain", "city", "state", "contacts", "createdAt"];
const COLUMNS_STORAGE_KEY = "v2:companies:columns:v1";
/** Protótipo (#/companies, Lista): Empresa, Cidade, Porte, Contatos, Negócios, Responsável. */
const DEFAULT_COLUMN_KEYS_D4 = ["city", "porte", "contacts", "deals", "owner"];
/** Colunas de número da lista da nova interface, alinhadas à direita. */
const RIGHT_COLS_D4 = new Set(["contacts", "deals"]);
const COLUMNS_STORAGE_KEY_D4 = "v2:companies:columns:d4:v1";
const WIDTHS_STORAGE_KEY = "v2:companies:col-widths:v1";
const NAME_COL_KEY = "__name__";

const COLUMN_WIDTH_DEFAULTS: Record<string, number> = {
  [NAME_COL_KEY]: 240,
  ...Object.fromEntries(NATIVE_COLUMNS.map((c) => [c.key, parseWidthClass(c.width)])),
};

// ── Filtro (padrão Contatos) ─────────────────────────────────────────────────

/** Presets de ordenação (campo:direção) — aba Ordenar do painel de filtros. */
const SORT_OPTIONS = [
  { value: "name:asc", label: "Nome (A–Z)" },
  { value: "name:desc", label: "Nome (Z–A)" },
  { value: "number:asc", label: "Número (crescente)" },
  { value: "number:desc", label: "Número (decrescente)" },
  { value: "createdAt:desc", label: "Mais recentes" },
  { value: "createdAt:asc", label: "Mais antigas" },
  { value: "updatedAt:desc", label: "Modificadas recentemente" },
] as const;

type CompanyFilterDraft = {
  sortBy: CompanySortField;
  sortOrder: "asc" | "desc";
  state: string;
  city: string;
  industry: string;
};


function fmtDateBR(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR");
}

export default function V2CompaniesClientPage() {
  const d4 = useUiD4Active();
  // O corte do CSS do cabeçalho: até aqui a busca e as visões ficam na linha de baixo.
  const phone = useMediaQuery("(max-width: 760px)");
  const { status, data: sessionData } = useSession();
  const canFetch = status !== "unauthenticated";
  // Import/export no backend exigem ADMIN/MANAGER + a permissão da ação.
  const sessionRole = (sessionData?.user as { role?: string } | undefined)?.role;
  const isAdminOrManager = sessionRole === "ADMIN" || sessionRole === "MANAGER";
  const canViewCompany = useCan("company:view");
  const canCreateCompany = useCan("company:create");
  const canExportCompany = isAdminOrManager && canViewCompany;
  const canImportCompany = isAdminOrManager && canCreateCompany;
  const [importOpen, setImportOpen] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [view, setView] = useCardsTableView();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [segment, setSegment] = useState<CompanySegment | null>(null);
  const [sortBy, setSortBy] = useState<CompanySortField>("name");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [filterState, setFilterState] = useState("");
  const [filterCity, setFilterCity] = useState("");
  const [filterIndustry, setFilterIndustry] = useState("");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(d4 ? DEFAULT_PER_PAGE_D4 : DEFAULT_PER_PAGE);
  // A nova interface é ativada depois da 1ª renderização: o padrão (50) vale enquanto a pessoa não escolheu outro.
  const perPageChosen = useRef(false);
  useEffect(() => {
    if (!perPageChosen.current) setPerPage(d4 ? DEFAULT_PER_PAGE_D4 : DEFAULT_PER_PAGE);
  }, [d4]);
  const [createOpen, setCreateOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyListItemDto | null>(null);
  const [pinnedFromSearch, setPinnedFromSearch] = useState<CompanyListItemDto | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteMut = useDeleteCompany();

  const columnsStorageKey = d4 ? COLUMNS_STORAGE_KEY_D4 : COLUMNS_STORAGE_KEY;
  const defaultColumnKeys = d4 ? DEFAULT_COLUMN_KEYS_D4 : DEFAULT_COLUMN_KEYS;
  const [activeColumnKeys, setActiveColumnKeys] = useState<string[]>(defaultColumnKeys);
  const savedKeyFor = useRef<string | null>(null);
  useEffect(() => {
    try {
      const raw = localStorage.getItem(columnsStorageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every((k) => typeof k === "string")) {
          setActiveColumnKeys(parsed);
          return;
        }
      }
      setActiveColumnKeys(defaultColumnKeys);
    } catch {
      /* localStorage indisponível */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [columnsStorageKey]);
  useEffect(() => {
    // A primeira passada de cada chave só carrega; gravar aqui sobrescreveria a escolha salva.
    if (savedKeyFor.current !== columnsStorageKey) {
      savedKeyFor.current = columnsStorageKey;
      return;
    }
    try {
      localStorage.setItem(columnsStorageKey, JSON.stringify(activeColumnKeys));
    } catch {
      /* ignore */
    }
  }, [activeColumnKeys, columnsStorageKey]);
  const nativeColumnsForUi = useMemo(() => (d4 ? NATIVE_COLUMNS : NATIVE_COLUMNS.filter((c) => !c.d4Only)), [d4]);

  useEffect(() => {
    const t = setTimeout(() => { setDebounced(search.trim()); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => { setSelected(new Set()); }, [debounced, page, segment]);
  useEffect(() => {
    setPage(1);
  }, [segment, sortBy, sortOrder, createdFrom, createdTo, filterState, filterCity, filterIndustry]);
  // Nova interface: o filtro vale no clique, então a seleção cai junto; ação em massa nunca pega linha escondida.
  useEffect(() => {
    if (d4) setSelected(new Set());
  }, [d4, createdFrom, createdTo, filterState, filterCity, filterIndustry]);

  const activeFilterCount =
    (filterState ? 1 : 0) +
    (filterCity ? 1 : 0) +
    (filterIndustry ? 1 : 0);
  const periodActive = !!(createdFrom || createdTo);
  // Estado vazio da nova interface: segmento, filtro do painel e período contam como "sem resultado".
  const segmentActive = segment != null && segment !== "todos";
  const panelActive = activeFilterCount > 0 || periodActive;

  function clearPanelFilters() {
    setFilterState("");
    setFilterCity("");
    setFilterIndustry("");
    if (d4) {
      setCreatedFrom("");
      setCreatedTo("");
    }
  }

  const activeColumns = useMemo(
    () =>
      activeColumnKeys
        .map((k) => NATIVE_COLUMNS.find((c) => c.key === k))
        .filter((c): c is ColumnDef => Boolean(c)),
    [activeColumnKeys],
  );

  const { getWidth, setWidth } = useColumnWidths(WIDTHS_STORAGE_KEY, COLUMN_WIDTH_DEFAULTS);

  function toggleColumn(key: string) {
    setActiveColumnKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  const statsQuery = useCompanyStats(canFetch);
  const facetsQuery = useCompanyFacets(canFetch);
  const query = useCompanies({
    search: debounced || undefined,
    page,
    perPage,
    segment: segment ?? undefined,
    sortBy,
    sortOrder,
    createdFrom: createdFrom || undefined,
    createdTo: createdTo || undefined,
    state: filterState || undefined,
    city: filterCity || undefined,
    industry: filterIndustry || undefined,
    enabled: canFetch,
  });
  const items = query.data?.items ?? [];
  const displayItems = useMemo(() => {
    if (!pinnedFromSearch) return items;
    return [pinnedFromSearch, ...items.filter((c) => c.id !== pinnedFromSearch.id)];
  }, [items, pinnedFromSearch]);
  const total = query.data?.total ?? 0;
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  const allChecked = displayItems.length > 0 && displayItems.every((c) => selected.has(c.id));
  const someChecked = displayItems.some((c) => selected.has(c.id));

  function toggleAll() {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allChecked) displayItems.forEach((c) => next.delete(c.id));
      else displayItems.forEach((c) => next.add(c.id));
      return next;
    });
  }

  function toggleOne(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleSort(field: CompanySortField) {
    if (sortBy === field) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder(field === "name" ? "asc" : "desc");
    }
  }

  async function handleConfirmDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    let ok = 0; let fail = 0;
    for (const id of ids) {
      try { await deleteMut.mutateAsync(id); ok += 1; } catch { fail += 1; }
    }
    setConfirmOpen(false);
    setSelected(new Set());
    if (fail === 0) toast.success(ok === 1 ? "Empresa excluída." : `${ok} empresas excluídas.`);
    else if (ok === 0) toast.error("Não foi possível excluir as empresas selecionadas.");
    else toast.error(`${ok} excluída(s), ${fail} falharam.`);
  }

  const actionsMenu = (
            <ActionsMenu
              // no computador as visões estão no cabeçalho
              view={phone ? view : undefined}
              onView={phone ? setView : undefined}
              onAdd={() => setCreateOpen(true)}
              onColumns={() => setColumnsOpen(true)}
              canImport={canImportCompany}
              canExport={canExportCompany}
              onImport={() => setImportOpen(true)}
              onExport={() => {
                if (exporting) return;
                setExporting(true);
                void downloadFromApi(apiUrl("/api/companies/export"), "empresas.csv")
                  .then(() => toast.success("Exportação concluída. Verifique seus downloads."))
                  .catch((e) => toast.error(e instanceof Error ? e.message : "Erro ao exportar."))
                  .finally(() => setExporting(false));
              }}
            />
  );
  const periodNode = d4 ? (
    <D4Period
      className="d4-fbtn"
      label="Criação"
      presets={D4_PERIOD_PRESET_KEYS_90}
      value={{ from: createdFrom, to: createdTo }}
      onChange={({ from, to }) => {
        setCreatedFrom(from);
        setCreatedTo(to);
      }}
    />
  ) : null;
  const segChips = d4 ? (
    <D4SegmentChips
      label="Segmentos"
      chips={SEGMENTS.map((seg) => ({
        id: seg.id,
        label: seg.label,
        count: seg.id === "todos" ? statsQuery.data?.total : undefined,
        active: seg.id === "todos" ? segment == null || segment === "todos" : segment === seg.id,
        onSelect: () => setSegment(seg.id === "todos" ? null : seg.id),
      }))}
    />
  ) : null;
  const viewSeg = (
    <div className="d4-seg" role="group" aria-label="Modo de visualização">
      <button type="button" className="d4-seg-item" aria-pressed={view === "cards"} onClick={() => setView("cards")}>
        <IconLayoutGrid aria-hidden />
        <span data-l="Cartões">Cartões</span>
      </button>
      <button type="button" className="d4-seg-item" aria-pressed={view === "tabela"} onClick={() => setView("tabela")}>
        <IconList aria-hidden />
        <span data-l="Lista">Lista</span>
      </button>
    </div>
  );
  const isLoading = query.isLoading && items.length === 0;

  function requestEdit(c: CompanyListItemDto) {
    if (pinnedFromSearch && pinnedFromSearch.id !== c.id) setPinnedFromSearch(null);
    setEditing(c);
  }

  function handlePickSearchCompany(c: CompanyListItemDto) {
    setPinnedFromSearch(c);
    setSearch("");
    setEditing(c);
  }

  const searchBar = (
      <CompaniesSearchFilterBar
        search={search}
        onSearch={setSearch}
        facets={facetsQuery.data}
        sortBy={sortBy}
        sortOrder={sortOrder}
        stateFilter={filterState}
        cityFilter={filterCity}
        industryFilter={filterIndustry}
        activeCount={activeFilterCount}
        onClear={clearPanelFilters}
        onPick={handlePickSearchCompany}
        segmentChips={phone ? segChips : undefined}
        periodNode={periodNode}
        periodActive={!!(createdFrom || createdTo)}
        onApply={(next) => {
          setSortBy(next.sortBy);
          setSortOrder(next.sortOrder);
          setFilterState(next.state);
          setFilterCity(next.city);
          setFilterIndustry(next.industry);
        }}
      />
  );

  return (
    <div
      role={d4 ? "main" : undefined}
      className={cn(
        "v2-screen grid min-w-0 grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4",
        d4 && "d4-scr-under",
      )}
    >
      <NavRailSpacer />

      <PageChrome
        header={
        <SectionHeader
          icon={Building2}
          title="Empresas"
          search={!d4}
          searchSlot={searchBar}
          period={
            <PeriodCalendarButton active={periodActive}>
              <PeriodIsoRangePanel
                from={createdFrom}
                to={createdTo}
                onChange={({ from, to }) => {
                  setCreatedFrom(from);
                  setCreatedTo(to);
                }}
                rangeLabel="Criação"
                allowClear
              />
            </PeriodCalendarButton>
          }
          actions={<ViewToggle value={view} onChange={setView} />}
          d4Slots={{
            standard: {
              narrowSplit: true, // protótipo: d4-b.js:1292
              summary: statsQuery.data?.total != null
                ? {
                    items: [
                      <><strong>{statsQuery.data.total.toLocaleString("pt-BR")}</strong> {statsQuery.data.total === 1 ? "empresa" : "empresas"}</>,
                      statsQuery.data.withContacts != null ? (
                        <><strong>{statsQuery.data.withContacts.toLocaleString("pt-BR")}</strong> {statsQuery.data.withContacts === 1 ? "vinculada" : "vinculadas"} aos contatos</>
                      ) : null,
                    ],
                  }
                : undefined,
              phoneSubtitle: statsQuery.data?.withContacts != null ? `${statsQuery.data.withContacts.toLocaleString("pt-BR")} ${statsQuery.data.withContacts === 1 ? "empresa vinculada" : "empresas vinculadas"} aos contatos` : undefined,
              ...(phone ? null : { search: searchBar, shortcuts: segChips, views: viewSeg }),
              primary: (
                <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={() => setCreateOpen(true)}>
                  <IconPlus aria-hidden />
                  <span>Nova empresa</span>
                </button>
              ),
              menu: actionsMenu,
            },
          }}
          menuSlot={actionsMenu}
        >
          {d4 && phone ? (
            <div className="d4-co-bar">
              {searchBar}
              {viewSeg}
            </div>
          ) : null}
        </SectionHeader>
        }
        bodyClassName="gap-4"
      >

        {isLoading ? (
          d4 ? <D4ListSkeleton rows={6} label="Carregando empresas…" /> : <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : (
        <>
        <section className={cn("w-full shrink-0", d4 && "hidden")} aria-label="Indicadores de empresas">
          <KpiSquareScroll
            items={SEGMENTS.map((seg) => {
              const val = seg.value(statsQuery.data);
              return {
                key: seg.id,
                label:
                  seg.id === "com-contatos"
                    ? "Com contatos"
                    : seg.id === "sem-telefone"
                      ? "Sem tel."
                      : seg.label,
                value: val === undefined ? "—" : val.toLocaleString("pt-BR"),
                icon: seg.icon,
                tone: seg.tone,
                active: segment === seg.id,
                onClick: () =>
                  setSegment((prev) => (prev === seg.id ? null : seg.id)),
              };
            })}
          />
          <div className="hidden w-full gap-2.5 sm:gap-3.5 lg:grid lg:grid-cols-4">
            {SEGMENTS.map((seg) => {
              const val = seg.value(statsQuery.data);
              return (
                <KpiCard
                  key={seg.id}
                  label={seg.label}
                  value={val === undefined ? "—" : val.toLocaleString("pt-BR")}
                  icon={seg.icon}
                  tone={seg.tone}
                  active={segment === seg.id}
                  onClick={() =>
                    setSegment((prev) => (prev === seg.id ? null : seg.id))
                  }
                />
              );
            })}
          </div>
        </section>

        {selected.size > 0 && !d4 && (
          <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-4 py-2.5 backdrop-blur-md">
            <span className="font-display text-[13px] font-bold text-[var(--text-primary)]">
              {selected.size} selecionada{selected.size > 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-2">
              <ButtonGlass
                variant="glass" size="sm" type="button"
                onClick={() => setSelected(new Set())}
                className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]"
              >
                Limpar
              </ButtonGlass>
              <ButtonGlass variant="danger" size="sm" type="button" onClick={() => setConfirmOpen(true)}>
                <IconTrash size={14} /> Excluir
              </ButtonGlass>
            </div>
          </div>
        )}

        <div className={LIST_PAGE_PANE_CLASS}>
        {d4 && query.isLoadingError && isDeniedError(query.error) ? (
          <D4DeniedState to="a Empresas" />
        ) : query.error && d4 ? (
          <D4State
            kind="error"
            title="Não foi possível carregar as empresas"
            text={query.error instanceof Error ? query.error.message : "Erro ao carregar."}
            actions={<button type="button" className="d4-btn" onClick={() => void query.refetch()}>Tentar de novo</button>}
          />
        ) : displayItems.length === 0 && d4 ? (
          <D4State
            kind={debounced || segmentActive || panelActive ? "noresults" : "empty"}
            icon={debounced || segmentActive || panelActive ? IconSearch : IconBuilding}
            title={debounced ? `Nenhuma empresa para “${debounced}”` : segmentActive || panelActive ? "Nenhuma empresa neste segmento" : "Nenhuma empresa ainda"}
            text={panelActive ? "Confira a grafia ou limpe os filtros para ver todas as empresas." : debounced ? "Confira a grafia ou limpe a busca." : segmentActive ? "Limpe os filtros para ver todas as empresas." : "Use o botão Nova empresa para cadastrar a primeira."}
            clearLabel={panelActive || !debounced ? "Limpar filtros" : "Limpar busca"}
            onClear={() => {
              setSearch("");
              setSegment(null);
              clearPanelFilters();
            }}
          />
        ) : query.error ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--color-danger)]/20 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] p-6 text-center font-body text-[13px] text-[var(--color-danger-text)]">
            {query.error instanceof Error ? query.error.message : "Erro ao carregar."}
          </div>
        ) : displayItems.length === 0 ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-md shadow-[var(--glass-shadow)]">
            <EmptyState
              icon={<IconBuilding size={28} />}
              title="Nenhuma empresa encontrada"
              description={
                debounced
                  ? `Sem resultados para "${debounced}".`
                  : segment != null && segment !== "todos"
                    ? "Nenhuma empresa para o segmento selecionado."
                    : "Use o menu de ações para cadastrar a primeira empresa."
              }
            />
          </div>
        ) : d4 && view === "cards" ? (
          <CompanyCardsD4
            items={displayItems}
            selected={selected}
            onToggleOne={toggleOne}
            onEdit={requestEdit}
          />
        ) : (
          <CardsView
            view={view}
            items={displayItems}
            selected={selected}
            allChecked={allChecked}
            someChecked={someChecked}
            onToggleAll={toggleAll}
            onToggleOne={toggleOne}
            columns={activeColumns}
            getWidth={getWidth}
            setWidth={setWidth}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSort={toggleSort}
            onEdit={requestEdit}
          />
        )}

        <PaginationGlass
          total={total}
          entityLabel="empresas"
          variant={d4 ? "d4" : undefined}
          entitySingular="empresa"
          page={page}
          lastPage={lastPage}
          canPrev={page > 1}
          canNext={page < lastPage}
          onPrev={() => setPage((p) => Math.max(1, p - 1))}
          onNext={() => setPage((p) => Math.min(lastPage, p + 1))}
          perPage={perPage}
          onPerPageChange={(value) => { perPageChosen.current = true; setPerPage(value); setPage(1); }}
        />
        </div>
        {selected.size > 0 && d4 && (
          <D4SelectionBar
            count={selected.size}
            onClear={() => setSelected(new Set())}
            label="Ações em massa nas empresas"
            noun={{ one: "selecionada", other: "selecionadas" }}
            onSelectAll={toggleAll}
            allSelected={allChecked}
            actions={[
              { key: "delete", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: () => setConfirmOpen(true) },
            ]}
          />
        )}
        </>
        )}
      </PageChrome>

      <CreateCompanyDialog open={createOpen} onOpenChange={setCreateOpen} />
      <ImportCompaniesSheet open={importOpen} onOpenChange={setImportOpen} />
      <EditCompanyDialog company={editing} onClose={() => setEditing(null)} />
      <ColumnsDialog
        open={columnsOpen}
        onOpenChange={setColumnsOpen}
        nativeColumns={nativeColumnsForUi}
        activeKeys={activeColumnKeys}
        onToggle={toggleColumn}
        onReset={() => setActiveColumnKeys(defaultColumnKeys)}
      />
      <ConfirmDeleteDialog
        open={confirmOpen}
        count={selected.size}
        pending={deleteMut.isPending}
        name={selected.size === 1 ? displayItems.find((c) => selected.has(c.id))?.name : null}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

// ── Busca + painel de filtros segmentado (padrão Contatos) ───────────────────

/** Exportada só para o teste do filtro. */
export function CompaniesSearchFilterBar({
  search, onSearch, facets,
  sortBy, sortOrder,
  stateFilter, cityFilter, industryFilter,
  activeCount, onClear, onApply, onPick, segmentChips, periodNode, periodActive,
}: {
  segmentChips?: React.ReactNode;
  periodNode?: React.ReactNode;
  periodActive?: boolean;
  search: string;
  onSearch: (v: string) => void;
  facets: CompanyFacetsDto | undefined;
  sortBy: CompanySortField;
  sortOrder: "asc" | "desc";
  stateFilter: string;
  cityFilter: string;
  industryFilter: string;
  activeCount: number;
  onClear: () => void;
  onApply: (next: CompanyFilterDraft) => void;
  onPick?: (c: CompanyListItemDto) => void;
}) {
  const d4 = useUiD4Active();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<CompanyFilterDraft>({
    sortBy, sortOrder,
    state: stateFilter, city: cityFilter, industry: industryFilter,
  });
  // Na D4 cada clique já aplica; na clássica `change` é o `setDraft` e o botão aplica.
  const { live, change, cancel } = useLiveFilter({ draft, setDraft, onApply });
  const ref = useRef<HTMLDivElement>(null);
  const hits = useCompaniesOmnisearch(search, search.trim().length >= 3);
  const menu = useOmnisearchMenu(search, hits.items.length);

  function pickCompany(c: CompanyListItemDto) {
    onPick?.(c);
    menu.close();
  }

  useEffect(() => {
    if (!open) return;
    setDraft({
      sortBy, sortOrder,
      state: stateFilter, city: cityFilter, industry: industryFilter,
    });
  }, [open, sortBy, sortOrder, stateFilter, cityFilter, industryFilter]);

  const sortKey = `${draft.sortBy}:${draft.sortOrder}`;
  const phone = useMediaQuery("(max-width: 760px)");
  const localCount = (draft.state ? 1 : 0) + (draft.city ? 1 : 0) + (draft.industry ? 1 : 0);
  const draftActiveCount = localCount;

  function handleClear() {
    cancel();
    setDraft((prev) => ({
      ...prev,
      state: "", city: "", industry: "",
    }));
    onClear();
  }

  function handleApply() {
    if (!live) onApply(draft);
    setOpen(false);
  }

  return (
    <div ref={ref} className="relative w-full">
      <div ref={menu.wrapRef}>
      <SearchFilterBar
        value={search}
        onChange={onSearch}
        afterSearch={d4 && segmentChips ? <div className="d4-co-chips" data-testid="companies-segment-chips">{segmentChips}</div> : undefined}
        placeholder={d4 ? (phone ? "Buscar por nome, segmento ou cidade" : "Buscar empresas…") : "Pesquisar e filtrar..."}
        filterLabel={d4 ? "Filtros" : undefined}
        ariaLabel="Buscar e filtrar empresas"
        filterOpen={open}
        activeCount={activeCount}
        onFilterClick={() => {
          menu.close();
          setOpen((o) => !o);
        }}
        onFocus={() => menu.setFocused(true)}
        onKeyDown={(e) =>
          menu.onInputKeyDown(e, () => {
            const c = hits.items[menu.activeIndex] ?? hits.items[0];
            if (c) pickCompany(c);
          })
        }
        chips={[
          ...(stateFilter
            ? [{
                id: "state",
                title: "Estado",
                count: 1,
                onRemove: () =>
                  onApply({ sortBy, sortOrder, state: "", city: cityFilter, industry: industryFilter }),
              }]
            : []),
          ...(cityFilter
            ? [{
                id: "city",
                title: "Cidade",
                count: 1,
                onRemove: () =>
                  onApply({ sortBy, sortOrder, state: stateFilter, city: "", industry: industryFilter }),
              }]
            : []),
          ...(industryFilter
            ? [{
                id: "industry",
                title: "Setor",
                count: 1,
                onRemove: () =>
                  onApply({ sortBy, sortOrder, state: stateFilter, city: cityFilter, industry: "" }),
              }]
            : []),
        ]}
      />
      </div>
      {menu.showHits && menu.coords && typeof document !== "undefined" && (
        <OmnisearchResultsPanel
          coords={menu.coords}
          loading={hits.isLoading || hits.waitingDebounce}
          query={hits.query || search.trim()}
          empty={hits.items.length === 0}
          total={hits.items.length}
          onSeeAll={menu.close}
        >
          <OmnisearchSection icon={<IconBuilding size={13} />} label="Empresas" count={hits.items.length}>
            {hits.items.map((c, i) => (
              <OmnisearchHitButton
                key={c.id}
                active={i === menu.activeIndex}
                onHover={() => menu.setActiveIndex(i)}
                onClick={() => pickCompany(c)}
              >
                <OmnisearchHitAvatar
                  id={c.id}
                  name={c.name}
                  overlay={<IconBuilding size={10} />}
                />
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span className="truncate font-display text-[13px] font-semibold text-[var(--text-primary)]">
                      {c.name}
                    </span>
                    {c.number != null && (
                      <span className="shrink-0 font-body text-[12px] tabular-nums text-[var(--text-muted)]">
                        #{c.number}
                      </span>
                    )}
                  </span>
                  <span className="mt-0.5 truncate font-body text-[12px] text-[var(--text-secondary)]">
                    {c.domain || c.city || c.industry || "Abrir empresa"}
                  </span>
                </span>
              </OmnisearchHitButton>
            ))}
          </OmnisearchSection>
        </OmnisearchResultsPanel>
      )}

      <FilterColumnsModal
        open={open}
        onClose={() => setOpen(false)}
        onClear={handleClear}
        onApply={handleApply}
        count={draftActiveCount || activeCount}
        clearDisabled={draftActiveCount === 0 && activeCount === 0}
        title="Filtros"
        labelledBy="Filtros de empresas"
      >
        {d4 && periodNode ? (
          <FilterCategoryColumn title="Período" hint="Data de criação" count={periodActive ? 1 : 0}>
            {periodNode}
          </FilterCategoryColumn>
        ) : null}
        <FilterCategoryColumn title="Estado" count={draft.state ? 1 : 0} onClear={() => change((p) => ({ ...p, state: "" }))}>
          <FilterChip tone="fill" selected={!draft.state} onClick={() => change((p) => ({ ...p, state: "" }))}>
            Todos
          </FilterChip>
          {(facets?.states ?? []).map((opt) => (
            <FilterChip
              key={opt}
              tone="fill"
              selected={draft.state === opt}
              onClick={() => change((p) => ({ ...p, state: p.state === opt ? "" : opt }))}
            >
              {opt}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Cidade" count={draft.city ? 1 : 0} onClear={() => change((p) => ({ ...p, city: "" }))}>
          <FilterChip tone="fill" selected={!draft.city} onClick={() => change((p) => ({ ...p, city: "" }))}>
            Todas
          </FilterChip>
          {(facets?.cities ?? []).map((opt) => (
            <FilterChip
              key={opt}
              tone="fill"
              selected={draft.city === opt}
              onClick={() => change((p) => ({ ...p, city: p.city === opt ? "" : opt }))}
            >
              {opt}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Setor" count={draft.industry ? 1 : 0} onClear={() => change((p) => ({ ...p, industry: "" }))}>
          <FilterChip tone="fill" selected={!draft.industry} onClick={() => change((p) => ({ ...p, industry: "" }))}>
            Todos
          </FilterChip>
          {(facets?.industries ?? []).map((opt) => (
            <FilterChip
              key={opt}
              tone="fill"
              selected={draft.industry === opt}
              onClick={() => change((p) => ({ ...p, industry: p.industry === opt ? "" : opt }))}
            >
              {opt}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
        <FilterCategoryColumn title="Ordenar">
          {SORT_OPTIONS.map((opt) => (
            <FilterChip
              key={opt.value}
              tone="fill"
              selected={sortKey === opt.value}
              onClick={() => {
                const [f, o] = opt.value.split(":");
                change((prev) => ({
                  ...prev,
                  sortBy: f as CompanySortField,
                  sortOrder: o as "asc" | "desc",
                }));
              }}
            >
              {opt.label}
            </FilterChip>
          ))}
        </FilterCategoryColumn>
      </FilterColumnsModal>
    </div>
  );
}

// ── Menu de ações (hambúrguer — espelha Contatos) ────────────────────────────

function ActionsMenu({
  onAdd, onColumns, onImport, onExport,
  canImport = false, canExport = false,
  view, onView,
}: {
  view?: CardsTableView;
  onView?: (v: CardsTableView) => void;
  onAdd: () => void;
  onColumns: () => void;
  onImport: () => void;
  onExport: () => void;
  canImport?: boolean;
  canExport?: boolean;
}) {
  // Nova interface: criar é o botão principal do cabeçalho, fora do menu.
  const d4 = useUiD4Active();
  const items = [
    d4 && view && onView
      ? { icon: view === "cards" ? <IconList size={13} /> : <IconLayoutGrid size={13} />, label: view === "cards" ? "Ver em lista" : "Ver em cartões", onClick: () => onView(view === "cards" ? "tabela" : "cards") }
      : null,
    d4
      ? null
      : { icon: <IconPlus size={14} stroke={2.6} />, label: "Adicionar empresa", onClick: onAdd, primary: true as const },
    canExport
      ? { icon: <IconDownload size={13} />, label: "Exportar empresas", onClick: onExport }
      : null,
    canImport
      ? { icon: <IconFileImport size={13} />, label: "Importar empresas", onClick: onImport }
      : null,
    canImport
      ? {
          icon: <IconFileSpreadsheet size={13} />,
          label: "Baixar modelo de importação",
          onClick: () => {
            void downloadCompanyTemplateXlsx().catch(() =>
              toast.error("Não foi possível gerar o modelo."),
            );
          },
        }
      : null,
    { icon: <IconSettings size={13} />, label: "Configurações da lista", onClick: onColumns, divider: true as const, primary: false as const },
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return <PageActionsMenu items={items} />;
}

// ── Importação (mesmo ImportPanel de Contatos) ───────────────────────────────

function ImportCompaniesSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="Importar empresas" size="lg">
      <ImportPanel
        fixedEntity="companies"
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["v2-companies"], exact: false });
          qc.invalidateQueries({ queryKey: ["v2-company-stats"] });
          qc.invalidateQueries({ queryKey: ["v2-company-facets"] });
        }}
      />
    </FormDialog>
  );
}

// ── Configurações da lista ───────────────────────────────────────────────────

function ColumnsDialog({
  open, onOpenChange, nativeColumns, activeKeys, onToggle, onReset,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  nativeColumns: ColumnDef[];
  activeKeys: string[];
  onToggle: (key: string) => void;
  onReset: () => void;
}) {
  const d4 = useUiD4Active();
  const activeSet = new Set(activeKeys);

  function renderChip(col: ColumnDef) {
    const on = activeSet.has(col.key);
    return (
      <button
        key={col.key}
        type="button"
        onClick={() => onToggle(col.key)}
        aria-pressed={on}
        className={`flex items-center gap-1.5 rounded-[var(--radius-md)] border px-2.5 py-1.5 font-display text-[12px] font-semibold transition-colors ${
          on
            ? "border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
            : "border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--text-secondary)] hover:bg-[var(--glass-bg-overlay)]"
        }`}
      >
        {on ? <IconCheck size={13} stroke={2.6} /> : <IconPlus size={13} stroke={2.4} />}
        {col.label}
      </button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--color-primary-soft)] text-[var(--brand-primary)]">
              <IconColumns size={18} />
            </span>
            <DialogTitle className="text-base">Configurações da lista</DialogTitle>
          </div>
          <DialogDescription className="text-[13px] leading-relaxed">
            Escolha as colunas exibidas na visão Cards e Tabela. Suas escolhas ficam salvas neste navegador.
          </DialogDescription>
        </DialogHeader>
        {d4 ? <DialogClose /> : null}
        <div className="flex flex-col gap-3 py-1">
          <div className="flex items-center justify-between">
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Colunas</span>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 font-display text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--brand-primary)]"
            >
              <IconRotateClockwise size={12} /> Restaurar padrão
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">{nativeColumns.map(renderChip)}</div>
        </div>
        <DialogFooter>
          <ButtonGlass variant="primary" size="sm" type="button" onClick={() => onOpenChange(false)}>
            Concluído
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function CardsView({
  view = "cards",
  items, selected, allChecked, someChecked, onToggleAll, onToggleOne, columns, getWidth, setWidth, sortBy, sortOrder, onSort, onEdit,
}: {
  view?: CardsTableView;
  items: CompanyListItemDto[];
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  columns: ColumnDef[];
  getWidth: (key: string, fallback?: number) => number;
  setWidth: (key: string, px: number) => void;
  sortBy: CompanySortField;
  sortOrder: "asc" | "desc";
  onSort: (field: CompanySortField) => void;
  onEdit: (c: CompanyListItemDto) => void;
}) {
  const dirFor = (f: CompanySortField): SortDir => (sortBy === f ? sortOrder : null);
  const d4 = useUiD4Active();
  const nameW = getWidth(NAME_COL_KEY, 240);
  const gridTemplate = d4
    ? [
        "36px",
        `minmax(220px, ${((2.1 * nameW) / 240).toFixed(3)}fr)`,
        // Arrastar o divisor muda a proporção da coluna, como na Lista do funil.
        ...columns.map((c) => {
          const base = parseWidthClass(c.width);
          return `minmax(0, ${(getWidth(c.key, base) / base).toFixed(3)}fr)`;
        }),
        "64px",
      ].join(" ")
    : [
        "32px",
        `minmax(${nameW}px, 1fr)`,
        ...columns.map((c) => `${getWidth(c.key, parseWidthClass(c.width))}px`),
        LIST_ACTIONS_TRACK,
      ].join(" ");

  const header = (
    <>
        <span className={d4 ? "d4-stbl-ck" : undefined}>
          <CheckboxGlass checked={allChecked} indeterminate={!allChecked && someChecked} onChange={onToggleAll} aria-label="Selecionar todas" />
        </span>
        <div className="relative min-w-0 overflow-x-hidden overflow-y-visible pr-1">
          <SortableHeader label="Empresa" sort={dirFor("name")} onSort={() => onSort("name")} />
          <ColumnResizer value={nameW} onChange={(px) => setWidth(NAME_COL_KEY, px)} min={160} max={420} />
        </div>
        {columns.map((col) => {
          const w = getWidth(col.key, parseWidthClass(col.width));
          return (
            <div key={col.key} data-d4-col={d4 ? col.key : undefined} data-d4-align={d4 && RIGHT_COLS_D4.has(col.key) ? "right" : undefined} className="relative min-w-0 overflow-x-hidden overflow-y-visible pr-1">
              {col.sortField ? (
                <SortableHeader
                  label={col.label}
                  sort={dirFor(col.sortField)}
                  onSort={() => onSort(col.sortField!)}
                />
              ) : d4 ? (
                col.label
              ) : (
                <ListColumnLabel>{col.label}</ListColumnLabel>
              )}
              <ColumnResizer value={w} onChange={(px) => setWidth(col.key, px)} min={72} max={480} />
            </div>
          );
        })}
        {d4 ? <span className="d4-stbl-act"><span className="d4-sr">Ações</span></span> : <ListColumnLabel align="right">Ações</ListColumnLabel>}
    </>
  );

  const table = (
    <ListHScroll scrollerClassName="pb-1">
    <DataView
      view={view}
      columnClass="grid w-full items-center justify-start gap-4"
      header={header}
      className={d4 ? "d4-ct-list" : LIST_PAGE_STACK_CLASS}
      style={d4 ? ({ "--d4-stbl-cols": gridTemplate } as React.CSSProperties) : { gridTemplateColumns: gridTemplate }}
    >
      {items.map((c) => {
        const isSelected = selected.has(c.id);
        return (
          <DataRow
            key={c.id}
            {...rowButtonProps(() => onEdit(c), d4 ? c.name : undefined)}
            data-d4-part={d4 || view === "cards" ? "list-row" : undefined}
            data-selected={isSelected ? "" : undefined}
            onClick={() => onEdit(c)}
            className={cn(
              "group cursor-pointer",
              isSelected && !d4 && "border-primary bg-primary/10",
            )}
          >
            <span className={d4 ? "d4-stbl-ck" : undefined} onClick={(e) => e.stopPropagation()}>
              <CheckboxGlass checked={isSelected} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} />
            </span>

            {d4 ? (
              // Nova interface: avatar quadrado só aqui em Empresas (K14).
              <div className="d4-list-contact">
                <D4Avatar size="sm" shape="square" name={c.name} seed={c.id} srLabel={false} />
                <div className="d4-list-deal">
                  <button
                    type="button"
                    onClick={(e) => { e.stopPropagation(); onEdit(c); }}
                    title={c.name}
                    className="d4-list-title d4-list-name-btn"
                  >
                    {c.name}
                  </button>
                  <span className="d4-caption">
                    {companySubtitleD4(c)}
                  </span>
                </div>
              </div>
            ) : (
            <div className="flex min-w-0 items-center gap-2.5">
              <ChatAvatar
                user={{ id: c.id, name: c.name }}
                channel={null}
                size={AVATAR_SIZE.md}
              />
              <div className="min-w-0 leading-tight">
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onEdit(c); }}
                  className="truncate text-left font-display text-[14px] font-bold text-[var(--text-primary)] transition-colors hover:text-[var(--brand-primary)]"
                >
                  {c.name}
                </button>
                <div className="truncate font-body text-[12px] text-[var(--text-muted)]">
                  {c.number != null && <span className="tabular-nums">#{c.number} · </span>}
                  {c.domain ?? "—"}
                </div>
              </div>
            </div>
            )}

            {columns.map((col) => (
              <div key={col.key} data-d4-col={d4 ? col.key : undefined} data-d4-align={d4 && RIGHT_COLS_D4.has(col.key) ? "right" : undefined} className="min-w-0">
                {(d4 ? companyCellD4(col.key, c) : undefined) ?? col.cell(c)}
              </div>
            ))}

            {d4 ? (
              <div className="d4-stbl-act" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                <D4Menu
                  label={`Mais ações de ${c.name}`}
                  icon={IconDots}
                  menuLabel={`Ações de ${c.name}`}
                  align="end"
                  items={companyMenuItemsD4(c, onEdit)}
                />
              </div>
            ) : (
            <div className={LIST_ACTIONS_CELL_CLASS} onClick={(e) => e.stopPropagation()}>
              <a href={c.phone ? `tel:${normalizePhone(c.phone) ?? c.phone}` : undefined} aria-label="Ligar" aria-disabled={!c.phone} className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]">
                <IconPhone size={16} />
              </a>
              <a href={c.domain ? `mailto:${c.domain}` : undefined} aria-label="Enviar e-mail" aria-disabled={!c.domain} className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]">
                <IconMail size={16} />
              </a>
              <button
                type="button"
                onClick={() => onEdit(c)}
                aria-label={`Editar ${c.name}`}
                className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--brand-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
              >
                <IconPencil size={16} />
              </button>
            </div>
            )}
          </DataRow>
        );
      })}
    </DataView>
    </ListHScroll>
  );

  if (!d4) return table;
  // Nova interface: a lista canônica no painel branco; no celular, os mesmos cartões das outras listas.
  return (
    <section className="d4-scard" aria-label="Empresas">
      <CompanyMobileListD4
        items={items}
        selected={selected}
        allChecked={allChecked}
        someChecked={someChecked}
        onToggleAll={onToggleAll}
        onToggleOne={onToggleOne}
        onEdit={onEdit}
      />
      <div className="hidden min-w-0 md:block">
        {table}
        <D4PendingNote fields={columns.filter((c) => c.d4Only).map((c) => c.label)} title="Estas colunas ainda não recebem dado." />
      </div>
    </section>
  );
}

// ── Dialogs ──────────────────────────────────────────────────────────────────

/** "1001" / "#1001" → 1001; vazio, zero, decimal ou texto → null. */
export function parseManualCompanyNumber(raw: string): number | null {
  const t = raw.trim().replace(/^#/, "").trim();
  if (!/^\d+$/.test(t)) return null;
  const n = Number(t);
  return Number.isSafeInteger(n) && n >= 1 && n <= 2_147_483_647 ? n : null;
}

export function ConfirmDeleteDialog({ open, count, pending, name, onCancel, onConfirm }: {
  open: boolean; count: number; pending: boolean; name?: string | null; onCancel: () => void; onConfirm: () => void;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    const one = count === 1;
    const n = count.toLocaleString("pt-BR");
    return (
      <ConfirmDialogD4
        open={open}
        title={one ? "Excluir empresa?" : `Excluir ${n} empresas?`}
        description={
          one
            ? name
              ? <>Você está prestes a excluir <strong>{name}</strong>. Não dá para desfazer.</>
              : "Você está prestes a excluir a empresa. Não dá para desfazer."
            : "Esta exclusão é definitiva e vale para todas as empresas selecionadas."
        }
        destructive
        consequences={[
          "Os contatos vinculados são preservados e ficam sem empresa.",
          one ? "Os dados da empresa são removidos da base." : `Os dados das ${n} empresas são removidos da base.`,
        ]}
        confirmLabel={one ? "Excluir empresa" : `Excluir ${n} empresas`}
        pendingLabel="Excluindo…"
        pending={pending}
        onCancel={onCancel}
        onConfirm={onConfirm}
      />
    );
  }
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent size="sm">
        <DialogHeader>
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-destructive)_12%,transparent)] text-[var(--color-destructive)]">
              <IconAlertTriangle size={18} />
            </span>
            <DialogTitle className="text-base">{`Excluir ${count === 1 ? "empresa" : `${count} empresas`}?`}</DialogTitle>
          </div>
          <DialogDescription className="text-[13px] leading-relaxed">
            Esta ação não pode ser desfeita. Os contatos vinculados são preservados (ficam sem empresa).
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <ButtonGlass variant="glass" size="sm" type="button" onClick={onCancel} disabled={pending} className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]">Cancelar</ButtonGlass>
          <ButtonGlass variant="danger" size="sm" type="button" onClick={onConfirm} disabled={pending}>
            <IconTrash size={14} /> {pending ? "Excluindo..." : "Excluir"}
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CreateCompanyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const d4 = useUiD4Active();
  const [industry, setIndustry] = useState("");
  const [tried, setTried] = useState(false);
  const [name, setName] = useState("");
  const [cnpj, setCnpj] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cep, setCep] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [address, setAddress] = useState("");
  const [numberMode, setNumberMode] = useState<"auto" | "manual">("auto");
  const [manualNumber, setManualNumber] = useState("");
  const createMut = useCreateCompany();

  useEffect(() => {
    if (!open) {
      setName(""); setCnpj(""); setPhone(""); setEmail(""); setCep(""); setCity(""); setUf(""); setAddress("");
      setNumberMode("auto"); setManualNumber(""); setIndustry(""); setTried(false);
      createMut.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const manualNumberValue = numberMode === "manual" ? parseManualCompanyNumber(manualNumber) : null;
  const manualNumberError =
    numberMode === "manual" && manualNumber.trim() !== "" && manualNumberValue == null
      ? "Informe um número inteiro positivo."
      : null;
  const numberReady = numberMode === "auto" || manualNumberValue != null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (d4) setTried(true);
    if (!n || !numberReady) return;
    createMut.mutate({
      ...(d4 && industry.trim() ? { industry: industry.trim() } : {}),
      // Manual: o número vai exatamente como digitado; conflito volta 409
      // e a mensagem aparece abaixo (nada é trocado por outro número).
      ...(numberMode === "manual" && manualNumberValue != null ? { number: manualNumberValue } : {}),
      name: n,
      size: cnpj.trim() || null,
      phone: normalizePhone(phone) ?? (phone.trim() || null),
      domain: email.trim() || null,
      cep: cep.trim() || null,
      city: city.trim() || null,
      state: uf.trim() || null,
      address: address.trim() || null,
    }, {
      onSuccess: () => { toast.success("Empresa criada."); onOpenChange(false); },
    });
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Nova empresa"
      dirty={d4 && open && !!(name || cnpj || phone || email || cep || city || uf || address || industry)}
      description={d4 ? "Digite o CNPJ para preencher os dados ou cadastre à mão." : "Cadastre uma empresa no CRM."}
      icon={
        d4 ? undefined : (
          <FormDialogIcon>
            <FormDialogGlyphPlus>
              <Building2 className="size-4" />
            </FormDialogGlyphPlus>
          </FormDialogIcon>
        )
      }
      size={d4 ? "md" : "lg"}
      footer={
        <>
          <ButtonGlass variant="glass" size="sm" type="button" onClick={() => onOpenChange(false)} className={formDialogCancelClass}>Cancelar</ButtonGlass>
          <ButtonGlass variant="primary" size="sm" type="submit" form="new-company-form" disabled={(!d4 && !name.trim()) || !numberReady || createMut.isPending} className={formDialogPrimaryClass}>{createMut.isPending ? "Criando..." : d4 ? "Criar empresa" : "Criar"}</ButtonGlass>
        </>
      }
    >
      {d4 ? (
        <form id="new-company-form" onSubmit={handleSubmit} noValidate className="d4-cf">
          <D4Field label="CNPJ">
            <div className="d4-cf-newtag d4-cf-cnpj">
              <D4Input value={cnpj} onChange={(e) => setCnpj(e.target.value)} placeholder="00.000.000/0000-00" inputMode="numeric" autoComplete="off" />
              <D4Tip label="Dado pendente: consulta à Receita Federal" hold>
                <button type="button" className="d4-btn" disabled>
                  <IconSearch aria-hidden />
                  <span>Buscar dados</span>
                </button>
              </D4Tip>
              <D4PendingBadge title="A busca na Receita Federal pelo CNPJ ainda não existe." />
            </div>
          </D4Field>
          <D4Field label="Nome da empresa" required error={tried && !name.trim() ? "Informe o nome da empresa." : ""}>
            <D4Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Razão social ou nome fantasia" autoComplete="off" />
          </D4Field>
          <D4Field label="Nome fantasia" optional badge={<D4PendingBadge title="O nome fantasia ainda não é guardado." />}>
            <D4Input disabled placeholder="Como a empresa é conhecida" />
          </D4Field>
          {/* Ordem do protótipo; depois do Site vêm os campos que só o CRM tem. */}
          <div className="d4-cf-2 d4-cf-porte">
            <D4Field label="Segmento" optional>
              <D4Input value={industry} onChange={(e) => setIndustry(e.target.value)} placeholder="Ex.: Varejo alimentar" autoComplete="off" />
            </D4Field>
            <D4Field label="Porte (funcionários)" badge={<D4PendingBadge title="O porte da empresa ainda não é guardado." />}>
              <D4Select aria-label="Porte (funcionários)" disabled options={[{ value: "", label: "Não informado" }]} value="" />
            </D4Field>
          </div>
          <div className="d4-cf-3">
            <D4Field label="Cidade" optional>
              <D4Input value={city} onChange={(e) => setCity(e.target.value)} placeholder="São Paulo" autoComplete="off" />
            </D4Field>
            <D4Field label="Estado" optional>
              <D4Input value={uf} onChange={(e) => setUf(e.target.value)} placeholder="UF" autoComplete="off" />
            </D4Field>
            <D4Field label="Responsável" badge={<D4PendingBadge title="O responsável pela empresa ainda não é guardado." />}>
              <D4Select aria-label="Responsável" disabled options={[{ value: "", label: "Sem responsável" }]} value="" />
            </D4Field>
          </div>
          <D4Field label="Site" optional badge={<D4PendingBadge title="O site da empresa ainda não é guardado." />}>
            <D4Input disabled placeholder="empresa.com.br" />
          </D4Field>
          <div className="d4-cf-2">
            <D4Field label="Telefone" optional>
              <D4Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 3333-4444" autoComplete="off" />
            </D4Field>
            <D4Field label="E-mail" optional>
              <D4Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="contato@empresa.com" autoComplete="off" />
            </D4Field>
          </div>
          <D4Field label="CEP" optional>
            <D4Input value={cep} onChange={(e) => setCep(e.target.value)} placeholder="00000-000" autoComplete="off" />
          </D4Field>
          <D4Field label="Endereço da empresa" optional>
            <D4Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rua, número, complemento" autoComplete="off" />
          </D4Field>
          <div className="d4-fld">
            <span className="d4-fld-label">Número da empresa</span>
            <div className="d4-cf-newtag" role="radiogroup" aria-label="Como definir o número da empresa">
              <div className="d4-chips">
                <button type="button" className="d4-chip" aria-pressed={numberMode === "auto"} onClick={() => setNumberMode("auto")}><span>Gerar automaticamente</span></button>
                <button type="button" className="d4-chip" aria-pressed={numberMode === "manual"} onClick={() => setNumberMode("manual")}><span>Definir manualmente</span></button>
              </div>
            </div>
            {numberMode === "manual" ? (
              <D4Field label="Número" error={manualNumberError ?? ""}>
                <D4Input inputMode="numeric" value={manualNumber} onChange={(e) => setManualNumber(e.target.value)} placeholder="Ex.: 1001" autoComplete="off" />
              </D4Field>
            ) : (
              <p className="d4-fld-hint">O próximo número disponível é atribuído ao salvar.</p>
            )}
          </div>
          {createMut.isError ? (
            <p className="d4-fld-err" role="alert">{createMut.error instanceof Error ? createMut.error.message : "Erro ao criar empresa."}</p>
          ) : null}
        </form>
      ) : (
      <form id="new-company-form" onSubmit={handleSubmit} className="flex flex-col">
        <FieldInput label="Nome da empresa *" type="text" required autoFocus value={name} onChange={setName} placeholder="Razão social ou nome fantasia" />
        <div className="mb-3">
          <span className={formLabelClass}>Número da empresa</span>
          <div className="grid gap-2 sm:grid-cols-[auto_1fr] sm:items-center">
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Como definir o número da empresa">
              <FilterChip tone="fill" selected={numberMode === "auto"} onClick={() => setNumberMode("auto")}>
                Gerar automaticamente
              </FilterChip>
              <FilterChip tone="fill" selected={numberMode === "manual"} onClick={() => setNumberMode("manual")}>
                Definir manualmente
              </FilterChip>
            </div>
            {numberMode === "manual" ? (
              <InputGlass
                type="text"
                inputMode="numeric"
                aria-label="Número da empresa"
                aria-invalid={manualNumberError ? true : undefined}
                value={manualNumber}
                onChange={(e) => setManualNumber(e.target.value)}
                placeholder="Ex.: 1001"
                className={formControlClass}
              />
            ) : (
              <span className="font-body text-[12px] text-[var(--text-muted)]">
                O próximo número disponível é atribuído ao salvar.
              </span>
            )}
          </div>
          {manualNumberError && (
            <p className="mt-1 text-[12px] text-[var(--color-danger-text)]">{manualNumberError}</p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <FieldInput label="CNPJ" type="text" value={cnpj} onChange={setCnpj} placeholder="00.000.000/0000-00" />
          <FieldInput label="Telefone" type="tel" value={phone} onChange={setPhone} placeholder="(11) 3333-4444" />
        </div>
        <FieldInput label="E-mail" type="email" value={email} onChange={setEmail} placeholder="contato@empresa.com" />
        <div className="grid grid-cols-[1fr_1.4fr_0.7fr] gap-3">
          <FieldInput label="CEP" type="text" value={cep} onChange={setCep} placeholder="00000-000" />
          <FieldInput label="Cidade" type="text" value={city} onChange={setCity} placeholder="São Paulo" />
          <FieldInput label="Estado" type="text" value={uf} onChange={setUf} placeholder="UF" />
        </div>
        <FieldInput label="Endereço da empresa" type="text" value={address} onChange={setAddress} placeholder="Rua, número, complemento" />
        {createMut.isError && (
          <p className="text-[12px] text-[var(--color-danger-text)]">{createMut.error instanceof Error ? createMut.error.message : "Erro ao criar empresa."}</p>
        )}
      </form>
      )}
    </FormDialog>
  );
}

