"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";

import {
  IconUsers,
  IconPlus,
  IconUpload,
  IconArchive,
  IconList,
  IconLayoutGrid,
  IconUser,
  IconTags,
  IconForms,
  IconTrash,
  IconAlertTriangle,
  IconPencil,
  IconBuilding,
  IconSearch,
  IconCheck,
  IconX,
  IconPhone,
  IconMail,
  IconColumns,
  IconRotateClockwise,
  IconAdjustmentsHorizontal,
  IconDownload,
  IconFileImport,
  IconSettings,
  IconUsersGroup,
  IconArrowMerge,
  IconLoader2,
  IconTrophy,
  IconUserPlus,
  IconUserOff,
  IconMessageCircle,
} from "@tabler/icons-react";
import { Building2, Check, Pencil, Search, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useRouter, useSearchParams } from "next/navigation";

import { useCan } from "@/hooks/use-my-permissions";
import { useCreateIntent } from "@/hooks/use-create-intent";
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
import { Chip } from "@/components/crm/chip";
import { InputGlass } from "@/components/crm/input-glass";
import { KpiCard, KPI_TONES, type KpiTone } from "@/components/crm/kpi-card";
import { ListHScroll } from "@/components/crm/list-hscroll";
import { cn } from "@/lib/utils";
import { formatPhoneDisplay } from "@/lib/phone";
import { ChatAvatar } from "@/components/inbox/chat-avatar";
import { ContactMobileCards } from "./_components/contact-mobile-cards";
import { AVATAR_SIZE } from "@/lib/avatar";
import {
  OmnisearchHitAvatar,
  OmnisearchHitButton,
  OmnisearchResultsPanel,
  OmnisearchSection,
} from "@/components/crm/omnisearch-results";
import { useOmnisearchMenu } from "@/components/crm/use-omnisearch-menu";
import { useContactsOmnisearch } from "@/features/directory-v2/use-directory-omnisearch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";
import { ImportPanel, downloadFromApi } from "@/features/pipeline-v2/import-export";
import { apiUrl } from "@/lib/api";

import {
  useContacts,
  useContactStats,
  useContactTags,
  useContactFieldDefs,
  useContactDuplicates,
  useMergeContacts,
  useCreateContact,
  useDeleteContact,
  useUpdateContact,
  useCompanies,
} from "@/features/directory-v2/hooks";
import {
  addContactTag,
  removeContactTag,
  fetchContact,
  type ContactFieldDefDto,
  type ContactListItemDto,
  type ContactStatsDto,
  type DuplicateContactSnap,
  type DuplicateGroup,
  type TagWithCountDto,
} from "@/features/directory-v2/api";
import { usePipelines, useCreateDeal } from "@/features/pipeline-v2/hooks";
import { useLiveFilter } from "@/hooks/use-live-filter";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4_NO_PERSON, D4PersonSelect } from "@/components/crm/d4/d4-person-select";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useTeamUsers } from "@/features/inbox-v2/hooks";
import { createTag } from "@/features/inbox-v2/api";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4Menu } from "@/components/crm/d4/d4-menu";
import { D4State } from "@/components/crm/d4/d4-state";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { D4Cmdk } from "@/components/crm/d4/d4-cmdk";
import { D4SegmentChips } from "@/components/crm/d4/d4-segment-chips";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4Avatar, D4Tag, firstNameD4, formatCalendarDateD4, splitTagsD4 } from "@/components/crm/d4";

const DEFAULT_PER_PAGE = 25;
/** Protótipo: 50 por página na nova interface. */
const DEFAULT_PER_PAGE_D4 = 50;
type ViewMode = CardsTableView;
type Segment = "todos" | "clientes" | "leads" | "sem-resp";

/** Segmentos dos KPI cards (acionáveis) → filtros reais da API.
 *  Clientes = leads com negócios ganhos (lifecycle CUSTOMER). */
const SEGMENTS: {
  id: Segment;
  label: string;
  tone: KpiTone;
  icon: React.ReactNode;
  value: (s: ContactStatsDto | undefined) => number | undefined;
}[] = [
  {
    id: "todos",
    label: "Todos",
    tone: "brand",
    icon: <IconUsers size={20} stroke={2.2} />,
    value: (s) => s?.total,
  },
  {
    id: "clientes",
    label: "Clientes",
    tone: "success",
    icon: <IconTrophy size={20} stroke={2.2} />,
    value: (s) => s?.byStage?.CUSTOMER,
  },
  {
    id: "leads",
    label: "Leads",
    tone: "violet",
    icon: <IconUserPlus size={20} stroke={2.2} />,
    value: (s) => s?.byStage?.LEAD,
  },
  {
    id: "sem-resp",
    label: "Sem responsável",
    tone: "neutral",
    icon: <IconUserOff size={20} stroke={2.2} />,
    value: (s) => s?.unassigned,
  },
];

type SortField = "name" | "createdAt" | "updatedAt" | "leadScore" | "lifecycleStage";

/** Presets de ordenação (campo:direção) — aba Ordenar do painel de filtros. */
const SORT_OPTIONS = [
  { value: "createdAt:desc", label: "Mais recentes" },
  { value: "createdAt:asc", label: "Mais antigos" },
  { value: "name:asc", label: "Nome (A–Z)" },
  { value: "name:desc", label: "Nome (Z–A)" },
  { value: "updatedAt:desc", label: "Modificados recentemente" },
] as const;

type ContactFilterDraft = {
  sortBy: SortField;
  sortOrder: "asc" | "desc";
  tagIds: string[];
};

function fmtDateBR(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("pt-BR");
}

// ── Configurador de colunas (estilo Kommo) ───────────────────────────────────

interface ColumnDef {
  key: string;
  label: string;
  width: string;
  /** Só existe na nova interface (colunas do protótipo que a API ainda não alimenta). */
  d4Only?: boolean;
  sortField?: SortField;
  cell: (c: ContactListItemDto) => React.ReactNode;
}

/** Célula de texto padrão (truncada) das colunas da Tabela. */
function txtCell(v: React.ReactNode) {
  return (
    <span
      title={typeof v === "string" ? v : undefined}
      className="block truncate font-display text-[13px] text-[var(--text-secondary)]"
    >
      {v}
    </span>
  );
}

/**
 * Nova interface (D4): células das colunas nativas com as peças da D4 —
 * tags até 2 e "+N" na cor cadastrada (K11), datas "02/12" (K04) e
 * responsável com avatar e primeiro nome (K07). `undefined` = usa a célula
 * de sempre (telefone, empresa e campos personalizados).
 */
function contactCellD4(key: string, c: ContactListItemDto): React.ReactNode | undefined {
  switch (key) {
    case "tags": {
      const { visible, hidden } = splitTagsD4(c.tags ?? []);
      if (!visible.length) return <span className="d4-cell-muted">Sem tags</span>;
      return (
        <div className="d4-tags">
          {visible.map((t) => (
            <D4Tag key={t.id} tag={{ id: t.id, name: t.name, color: t.color }} />
          ))}
          {hidden ? <span className="d4-meta">+{hidden}<span className="d4-sr"> tags</span></span> : null}
        </div>
      );
    }
    case "assignedTo":
      return c.assignedTo ? (
        <span className="d4-list-owner" title={c.assignedTo.name}>
          <D4Avatar size="xs" name={c.assignedTo.name} seed={c.assignedTo.id} imageUrl={c.assignedTo.avatarUrl} srLabel={false} />
          <span>{firstNameD4(c.assignedTo.name) || c.assignedTo.name}</span>
        </span>
      ) : (
        <span className="d4-cell-muted">Sem responsável</span>
      );
    case "company":
      return c.company ? (
        <span className="d4-cell-txt" title={c.company.name}>{c.company.name}</span>
      ) : (
        <span className="d4-cell-muted">Sem empresa</span>
      );
    case "channel":
    case "lastInteraction":
      // A lista de contatos da API não traz canal nem última interação (dado pendente).
      return <span className="d4-meta d4-ct-time" title="Dado pendente: a API da lista ainda não devolve este dado.">—</span>;
    case "createdAt":
    case "updatedAt": {
      const iso = key === "createdAt" ? c.createdAt : c.updatedAt;
      return <span className="d4-meta">{iso ? formatCalendarDateD4(iso) || "—" : "—"}</span>;
    }
    default:
      return undefined;
  }
}

/** Colunas nativas opcionais (a coluna Nome/E-mail é fixa e não entra aqui). */
const NATIVE_COLUMNS: ColumnDef[] = [
  { key: "phone", label: "Telefone", width: "w-[160px]", cell: (c) => txtCell(c.phone ? formatPhoneDisplay(c.phone) : "—") },
  { key: "company", label: "Empresa", width: "w-[180px]", cell: (c) => txtCell(c.company?.name ?? "—") },
  {
    key: "tags",
    label: "Tags",
    width: "w-[220px]",
    cell: (c) => (
      <div className="flex flex-wrap gap-1">
        {(c.tags ?? []).slice(0, 3).map((t) => (
          <Chip key={t.id} variant="ghost" color={t.color ?? undefined}>{t.name}</Chip>
        ))}
        {(c.tags?.length ?? 0) > 3 && (
          <span className="font-display text-[11px] text-[var(--text-muted)]">+{(c.tags?.length ?? 0) - 3}</span>
        )}
      </div>
    ),
  },
  { key: "assignedTo", label: "Responsável", width: "w-[170px]", cell: (c) => txtCell(c.assignedTo?.name ?? "—") },
  { key: "channel", label: "Canal", width: "w-[140px]", d4Only: true, cell: () => txtCell("—") },
  { key: "lastInteraction", label: "Última interação", width: "w-[150px]", d4Only: true, cell: () => txtCell("—") },
  { key: "createdAt", label: "Criado em", width: "w-[130px]", sortField: "createdAt", cell: (c) => txtCell(fmtDateBR(c.createdAt)) },
  { key: "updatedAt", label: "Modificado em", width: "w-[130px]", sortField: "updatedAt", cell: (c) => txtCell(fmtDateBR(c.updatedAt)) },
];

const DEFAULT_COLUMN_KEYS = ["phone", "company", "tags", "createdAt"];
/** Nova interface: colunas do protótipo (Contato, Empresa, Canal, Tags, Responsável, Última interação). */
const DEFAULT_COLUMN_KEYS_D4 = ["company", "channel", "tags", "assignedTo", "lastInteraction"];
const COLUMNS_STORAGE_KEY_D4 = "v2:contacts:columns:d4:v1";
/** Bump v2: garante Tags no header da lista Cards/Tabela. */
const COLUMNS_STORAGE_KEY = "v2:contacts:columns:v2";
const WIDTHS_STORAGE_KEY = "v2:contacts:col-widths:v1";
const NAME_COL_KEY = "__name__";

const COLUMN_WIDTH_DEFAULTS: Record<string, number> = {
  [NAME_COL_KEY]: 240,
  ...Object.fromEntries(NATIVE_COLUMNS.map((c) => [c.key, parseWidthClass(c.width)])),
};

function customColumnKey(id: string): string {
  return `cf:${id}`;
}

/** Constrói os ColumnDef dos campos customizados a partir das definições. */
function buildCustomColumns(defs: ContactFieldDefDto[]): ColumnDef[] {
  return defs.map((f) => ({
    key: customColumnKey(f.id),
    label: f.label,
    width: "w-[160px]",
    cell: (c) => txtCell(c.customFields?.[f.id] ?? "—"),
  }));
}

/** Estilo de chip com a cor da tag (selecionado = mais forte). */
function tagChipStyle(color: string | null | undefined, selected: boolean): CSSProperties | undefined {
  if (!color) return undefined;
  return selected
    ? {
        color,
        borderColor: color,
        background: `color-mix(in srgb, ${color} 20%, transparent)`,
      }
    : {
        color,
        borderColor: `color-mix(in srgb, ${color} 40%, transparent)`,
        background: `color-mix(in srgb, ${color} 10%, transparent)`,
      };
}

export default function V2ContactsClientPage() {
  const d4 = useUiD4Active();
  const { status } = useSession();
  const canFetch = status !== "unauthenticated";
  const router = useRouter();

  // "Abrir lead": leva ao negócio do contato; se não existir, cria um
  // no funil padrão (primeiro estágio) vinculado ao contato e abre.
  const { data: pipelines = [] } = usePipelines(canFetch);
  const leadPipeline = pipelines.find((p) => p.isDefault) ?? pipelines[0] ?? null;
  const leadStages = leadPipeline?.stages ?? [];
  const createLead = useCreateDeal(leadPipeline?.id ?? null);
  const [openingLeadId, setOpeningLeadId] = useState<string | null>(null);

  async function openLead(contact: ContactListItemDto) {
    if (openingLeadId) return;
    setOpeningLeadId(contact.id);
    try {
      const detail = await fetchContact(contact.id);
      if (detail.deals.length > 0) {
        router.push(`/pipeline/${detail.deals[0].id}`);
        return;
      }
      const firstStageId = leadStages[0]?.id;
      if (!leadPipeline || !firstStageId) {
        toast.error("Nenhum funil disponível para criar o lead.");
        return;
      }
      const { deal } = await createLead.mutateAsync({
        stageId: firstStageId,
        contactId: contact.id,
      });
      if (deal?.id) {
        router.push(`/pipeline/${deal.id}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao abrir o lead.");
    } finally {
      setOpeningLeadId(null);
    }
  }

  const [view, setView] = useCardsTableView();
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [segment, setSegment] = useState<Segment | null>(null);
  // `/contacts?tag=<id>` (ex.: "Ver contatos com esta tag" em Configurações › Tags) abre já filtrado.
  const searchParams = useSearchParams();
  const [tagIds, setTagIds] = useState<string[]>(() => {
    const t = searchParams?.get("tag");
    return t ? [t] : [];
  });
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");
  const [updatedFrom, setUpdatedFrom] = useState("");
  const [updatedTo, setUpdatedTo] = useState("");
  const [sortBy, setSortBy] = useState<SortField>("createdAt");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(d4 ? DEFAULT_PER_PAGE_D4 : DEFAULT_PER_PAGE);
  // A nova interface é ativada depois da 1ª renderização: o padrão (50) vale enquanto a pessoa não escolheu outro.
  const perPageChosen = useRef(false);
  useEffect(() => {
    if (!perPageChosen.current) setPerPage(d4 ? DEFAULT_PER_PAGE_D4 : DEFAULT_PER_PAGE);
  }, [d4]);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [columnsOpen, setColumnsOpen] = useState(false);
  const [dupesOpen, setDupesOpen] = useState(false);
  const [editing, setEditing] = useState<ContactListItemDto | null>(null);
  const [pinnedFromSearch, setPinnedFromSearch] = useState<ContactListItemDto | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [confirmOpen, setConfirmOpen] = useState(false);
  const deleteMut = useDeleteContact();
  const canCreateContact = useCan("contact:create");
  // "+" da barra de baixo da nova interface (Criar → Contato).
  useCreateIntent("contato", () => setCreateOpen(true), canCreateContact);
  const canEditContact = useCan("contact:edit");
  const canDeleteContact = useCan("contact:delete");
  const canImportContact = useCan("contact:import");
  const canExportContact = useCan("contact:export");

  function requestEdit(c: ContactListItemDto) {
    if (pinnedFromSearch && pinnedFromSearch.id !== c.id) setPinnedFromSearch(null);
    if (!canEditContact) {
      toast.error("Sem permissão para editar contato.");
      return;
    }
    setEditing(c);
  }

  function handlePickSearchContact(c: ContactListItemDto) {
    setPinnedFromSearch(c);
    setSearch("");
    if (!canEditContact) {
      toast.error("Sem permissão para editar contato.");
      return;
    }
    setEditing(c);
  }

  // Colunas visíveis da Tabela (persistidas no navegador; a nova interface tem padrão e chave próprios).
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
          // Tags sempre presentes no header (pedido de produto).
          const keys = parsed.includes("tags") ? parsed : [...parsed, "tags"];
          setActiveColumnKeys(keys);
          return;
        }
      }
      setActiveColumnKeys(defaultColumnKeys);
    } catch {
      /* localStorage indisponível — mantém o padrão */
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

  useEffect(() => {
    const t = setTimeout(() => {
      setDebounced(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    setSelected(new Set());
  }, [debounced, page]);

  useEffect(() => {
    setPage(1);
  }, [segment, tagIds, sortBy, sortOrder, createdFrom, createdTo, updatedFrom, updatedTo]);

  // Nova interface: o filtro vale no clique, então a seleção cai junto; ação em massa nunca pega linha escondida.
  useEffect(() => {
    if (d4) setSelected(new Set());
  }, [d4, segment, tagIds, createdFrom, createdTo, updatedFrom, updatedTo]);

  const stageFilter = segment === "clientes" ? "CUSTOMER" : segment === "leads" ? "LEAD" : undefined;
  const unassignedFilter = segment === "sem-resp";

  const statsQuery = useContactStats(canFetch);
  const actionsMenu = (
            <ActionsMenu
              view={view}
              onView={setView}
              canCreate={canCreateContact}
              canImport={canImportContact}
              canExport={canExportContact}
              onAdd={() => {
                if (!canCreateContact) {
                  toast.error("Sem permissão para criar contato.");
                  return;
                }
                setCreateOpen(true);
              }}
              onExport={() => {
                if (!canExportContact) {
                  toast.error("Sem permissão para exportar contatos.");
                  return;
                }
                void downloadFromApi(apiUrl("/api/contacts/export"), "contatos.csv")
                  .then(() => toast.success("Exportação concluída. Verifique seus downloads."))
                  .catch((e) => toast.error(e instanceof Error ? e.message : "Erro ao exportar."));
              }}
              onImport={() => {
                if (!canImportContact) {
                  toast.error("Sem permissão para importar contatos.");
                  return;
                }
                setImportOpen(true);
              }}
              onColumns={() => setColumnsOpen(true)}
              onDupes={() => setDupesOpen(true)}
            />
  );
  const periodNode = d4 ? (
    <D4Period
      className="d4-fbtn"
      presets={D4_PERIOD_PRESET_KEYS_90}
      fields={[
        { id: "created", label: "Criação", value: { from: createdFrom, to: createdTo } },
        { id: "updated", label: "Modificação", value: { from: updatedFrom, to: updatedTo } },
      ]}
      onChange={({ from, to }, field) => {
        if (field === "updated") {
          setUpdatedFrom(from);
          setUpdatedTo(to);
          return;
        }
        setCreatedFrom(from);
        setCreatedTo(to);
      }}
    />
  ) : null;
  const segChips = d4 ? (
    <D4SegmentChips
              label="Segmentos"
              chips={[
                { id: "todos", label: "Todos", count: statsQuery.data?.total, active: segment == null || segment === "todos", onSelect: () => setSegment(null) },
                { id: "meus", label: "Meus contatos", active: false, pending: true, onSelect: () => undefined },
                { id: "leads", label: "Leads", active: segment === "leads", onSelect: () => setSegment("leads") },
                { id: "clientes", label: "Clientes", active: segment === "clientes", onSelect: () => setSegment("clientes") },
                { id: "vip", label: "VIP", active: false, pending: true, onSelect: () => undefined },
              ]}
            />
  ) : null;
  const tagsQuery = useContactTags(canFetch);
  const fieldDefsQuery = useContactFieldDefs(canFetch);

  const customColumns = useMemo(
    () => buildCustomColumns(fieldDefsQuery.data ?? []),
    [fieldDefsQuery.data],
  );
  const jobTitleFieldId = useMemo(
    () => (fieldDefsQuery.data ?? []).find((f) => /^(cargo|job.?title|fun[cç][aã]o)$/i.test(f.name.trim()) || /^(cargo|fun[cç][aã]o)$/i.test(f.label.trim()))?.id,
    [fieldDefsQuery.data],
  );
  const nativeColumnsForUi = useMemo(() => (d4 ? NATIVE_COLUMNS : NATIVE_COLUMNS.filter((c) => !c.d4Only)), [d4]);
  // Todas as colunas opcionais disponíveis (nativas + customizadas).
  const allOptionalColumns = useMemo(
    () => [...nativeColumnsForUi, ...customColumns],
    [customColumns, nativeColumnsForUi],
  );
  // Colunas ativas, na ordem escolhida, ignorando chaves que não existem mais.
  const activeColumns = useMemo(
    () =>
      activeColumnKeys
        .map((k) => allOptionalColumns.find((c) => c.key === k))
        .filter((c): c is ColumnDef => Boolean(c)),
    [activeColumnKeys, allOptionalColumns],
  );

  const { getWidth, setWidth } = useColumnWidths(WIDTHS_STORAGE_KEY, COLUMN_WIDTH_DEFAULTS);

  function toggleColumn(key: string) {
    setActiveColumnKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  const query = useContacts({
    search: debounced || undefined,
    page,
    perPage,
    lifecycleStage: stageFilter,
    unassigned: unassignedFilter,
    tagIds: tagIds.length > 0 ? tagIds : undefined,
    createdFrom: createdFrom || undefined,
    createdTo: createdTo || undefined,
    updatedFrom: updatedFrom || undefined,
    updatedTo: updatedTo || undefined,
    sortBy,
    sortOrder,
    enabled: canFetch,
  });

  // Contador de filtros ativos do painel (tags). Período vive no calendário.
  const activeFilterCount = tagIds.length;
  const periodActive = !!(createdFrom || createdTo || updatedFrom || updatedTo);

  /** Nova interface: o painel Filtros também reúne período e "sem responsável". */
  const filtrosCount = activeFilterCount + (d4 ? (periodActive ? 1 : 0) + (segment === "sem-resp" ? 1 : 0) : 0);

  function clearPanelFilters() {
    setTagIds([]);
    if (d4) {
      setCreatedFrom("");
      setCreatedTo("");
      setUpdatedFrom("");
      setUpdatedTo("");
      if (segment === "sem-resp") setSegment(null);
    }
  }

  /** Alterna a ordenação por uma coluna (usado pelos cabeçalhos da Tabela). */
  function toggleSort(field: SortField) {
    if (sortBy === field) {
      setSortOrder((o) => (o === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(field);
      setSortOrder(field === "name" ? "asc" : "desc");
    }
  }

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

  async function handleConfirmDelete() {
    const ids = [...selected];
    if (ids.length === 0) return;
    let ok = 0;
    let fail = 0;
    for (const id of ids) {
      try {
        await deleteMut.mutateAsync(id);
        ok += 1;
      } catch {
        fail += 1;
      }
    }
    setConfirmOpen(false);
    setSelected(new Set());
    if (fail === 0) {
      toast.success(ok === 1 ? "Contato excluído." : `${ok} contatos excluídos.`);
    } else if (ok === 0) {
      toast.error("Não foi possível excluir os contatos selecionados.");
    } else {
      toast.error(`${ok} excluído(s), ${fail} falharam.`);
    }
  }

  const isLoading = query.isLoading && items.length === 0;
  const hasError = !!query.error;

  return (
    <div
      className={cn(
        "v2-screen grid min-w-0 grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4",
      )}
    >
      <NavRailSpacer />

      <PageChrome
        header={
        <SectionHeader
          icon={Users}
          title="Contatos"
          stackSearchOnMobile
          searchSlot={
            <ContactsSearchFilterBar
              search={search}
              onSearch={setSearch}
              tags={tagsQuery.data ?? []}
              tagIds={tagIds}
              sortBy={sortBy}
              sortOrder={sortOrder}
              activeCount={filtrosCount}
              onClear={clearPanelFilters}
              onPick={handlePickSearchContact}
              segment={segment}
              onSegment={setSegment}
              segmentChips={segChips}
              periodNode={periodNode}
              periodActive={periodActive}
              onApply={(next) => {
                setSortBy(next.sortBy);
                setSortOrder(next.sortOrder);
                setTagIds(next.tagIds);
              }}
            />
          }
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
                secondary={{
                  label: "Modificação",
                  from: updatedFrom,
                  to: updatedTo,
                  onChange: ({ from, to }) => {
                    setUpdatedFrom(from);
                    setUpdatedTo(to);
                  },
                }}
                allowClear
                onClear={() => {
                  setCreatedFrom("");
                  setCreatedTo("");
                  setUpdatedFrom("");
                  setUpdatedTo("");
                }}
              />
            </PeriodCalendarButton>
          }
          actions={<ViewToggle value={view} onChange={setView} />}
          d4Slots={{
            // O período mora no painel Filtros; "" evita o gatilho clássico no cabeçalho.
            period: "",
            subtitle: statsQuery.data?.total != null ? <span className="d4-ct-sub">{statsQuery.data.total.toLocaleString("pt-BR")} contatos na base</span> : undefined,
            tools: (
              <>
                <D4Cmdk variant="icon" />
                {canImportContact ? (
                  <button type="button" className="d4-btn" data-d4-import onClick={() => setImportOpen(true)}>
                    <IconUpload aria-hidden />
                    <span>Importar</span>
                  </button>
                ) : null}
              </>
            ),
            primary: canCreateContact ? (
              <button type="button" className="d4-btn d4-tk-new" data-d4-cta onClick={() => setCreateOpen(true)}>
                <IconPlus aria-hidden />
                <span>Novo contato</span>
              </button>
            ) : undefined,
          }}
          menu={!d4}
          menuSlot={actionsMenu}
        />
        }
        bodyClassName="gap-4 max-lg:!overflow-x-hidden"
      >

        {isLoading ? (
          d4 ? <D4ListSkeleton rows={8} label="Carregando contatos…" /> : <AppLoading variant="inline" className="min-h-0 flex-1" />
        ) : (
        <>
        {/* KPI cards — celular: grade 2×2; tablet: 4 quadrados em h-scroll; desktop: grid */}
        {d4 ? (
          <div className="d4-segbar" data-testid="contacts-segment-chips">
            {segChips}
          </div>
        ) : null}
        <section data-tour="contacts-kpis" className={cn("w-full min-w-0 shrink-0", d4 && "hidden")} aria-label="Indicadores de contatos">
          <div
            data-testid="contacts-kpi-grid-mobile"
            className="grid w-full grid-cols-2 gap-2 md:hidden"
          >
            {SEGMENTS.map((seg) => {
              const val = seg.value(statsQuery.data);
              const active = segment === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setSegment((prev) => (prev === seg.id ? null : seg.id))
                  }
                  className={cn(
                    "flex min-h-[64px] min-w-0 items-center gap-2.5 rounded-[var(--radius-xl)] border p-2.5 text-left shadow-[var(--glass-shadow-sm)] backdrop-blur-md transition-colors",
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--color-primary-soft)]"
                      : "border-[var(--glass-border)] bg-[var(--glass-bg-base)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] [&>svg]:size-4",
                      KPI_TONES[seg.tone],
                    )}
                  >
                    {seg.icon}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-[18px] font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                      {val === undefined ? "—" : val.toLocaleString("pt-BR")}
                    </span>
                    {/* Rótulo completo, em até 2 linhas (sem corte tipo "Sem re"). */}
                    <span className="mt-1 block font-display text-[11px] font-semibold leading-tight text-muted-foreground">
                      {seg.label}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>

          <div className="toolbar-hscroll hidden min-w-0 max-w-full md:block lg:hidden">
            <div className="flex w-max flex-nowrap items-stretch gap-2 pr-4">
            {SEGMENTS.map((seg) => {
              const val = seg.value(statsQuery.data);
              const active = segment === seg.id;
              return (
                <button
                  key={seg.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    setSegment((prev) => (prev === seg.id ? null : seg.id))
                  }
                  className={cn(
                    "flex aspect-square w-[104px] shrink-0 flex-col justify-between rounded-[var(--radius-xl)] border p-2.5 text-left shadow-[var(--glass-shadow-sm)] backdrop-blur-md transition-colors",
                    active
                      ? "border-[var(--brand-primary)] bg-[var(--color-primary-soft)]"
                      : "border-[var(--glass-border)] bg-[var(--glass-bg-base)]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-7 items-center justify-center rounded-[var(--radius-md)] [&>svg]:size-4",
                      KPI_TONES[seg.tone],
                    )}
                  >
                    {seg.icon}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-display text-[18px] font-extrabold leading-none tabular-nums text-[var(--text-primary)]">
                      {val === undefined ? "—" : val.toLocaleString("pt-BR")}
                    </p>
                    <p className="mt-1 truncate font-display text-[10px] font-semibold leading-tight tracking-wide text-muted-foreground">
                      {seg.id === "sem-resp" ? "Sem resp." : seg.label}
                    </p>
                  </div>
                </button>
              );
            })}
            </div>
          </div>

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

        {/* Barra de seleção em massa */}
        {selected.size > 0 && !d4 && (
          <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-4 py-2.5 backdrop-blur-md">
            <span className="font-display text-[13px] font-bold text-[var(--text-primary)]">
              {selected.size} selecionado{selected.size > 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-2">
              <ButtonGlass
                variant="glass" size="sm" type="button"
                onClick={() => setSelected(new Set())}
                className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]"
              >
                Limpar
              </ButtonGlass>
              <ButtonGlass
                variant="danger"
                size="sm"
                type="button"
                disabled={!canDeleteContact}
                onClick={() => {
                  if (!canDeleteContact) {
                    toast.error("Sem permissão para excluir contato.");
                    return;
                  }
                  setConfirmOpen(true);
                }}
              >
                <IconTrash size={14} /> Excluir
              </ButtonGlass>
            </div>
          </div>
        )}

        {/* Estados: erro / vazio / lista */}
        <div className={LIST_PAGE_PANE_CLASS}>
        {d4 && (hasError || displayItems.length === 0) ? <div className="d4-ct-menurow">{actionsMenu}</div> : null}
        {hasError && d4 ? (
          <D4State
            kind="error"
            title="Não foi possível carregar os contatos"
            text={query.error instanceof Error ? query.error.message : "Erro ao carregar."}
            actions={<button type="button" className="d4-btn" onClick={() => void query.refetch()}>Tentar de novo</button>}
          />
        ) : displayItems.length === 0 && d4 ? (
          <D4State
            kind={debounced || segment != null || activeFilterCount > 0 || periodActive ? "noresults" : "empty"}
            icon={IconUsers}
            title={debounced ? `Nenhum contato para “${debounced}”` : segment != null || activeFilterCount > 0 || periodActive ? "Nenhum contato neste segmento" : "Nenhum contato ainda"}
            text={debounced || segment != null || activeFilterCount > 0 || periodActive ? "Confira a grafia ou limpe os filtros para ver todos os contatos." : "Crie contatos no Inbox, pelo botão Novo contato ou importando uma planilha."}
            onClear={() => {
              setSearch("");
              setSegment(null);
              setTagIds([]);
              setCreatedFrom("");
              setCreatedTo("");
              setUpdatedFrom("");
              setUpdatedTo("");
            }}
          />
        ) : hasError ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--color-danger)]/20 bg-[color-mix(in_srgb,var(--color-danger)_8%,transparent)] p-6 text-center font-body text-[13px] text-[var(--color-danger-text)]">
            {query.error instanceof Error ? query.error.message : "Erro ao carregar."}
          </div>
        ) : displayItems.length === 0 ? (
          <div className="flex-1 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] backdrop-blur-md shadow-[var(--glass-shadow)]">
            <EmptyState
              icon={<IconUsers size={28} />}
              title="Nenhum contato encontrado"
              description={
                debounced
                  ? `Sem resultados para "${debounced}".`
                  : (segment != null && segment !== "todos") || activeFilterCount > 0
                    ? "Nenhum contato para os filtros selecionados."
                    : "Crie contatos no Inbox ou via API."
              }
            />
          </div>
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
            onOpenLead={openLead}
            openingLeadId={openingLeadId}
            jobTitleFieldId={jobTitleFieldId}
            headerMenu={d4 ? actionsMenu : undefined}
          />
        )}

        <PaginationGlass
          total={total}
          totalCapped={query.data?.hasMore === true}
          entityLabel="contatos"
          variant={d4 ? "d4" : undefined}
          entitySingular="contato"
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
            label="Ações em massa nos contatos"
            onSelectAll={toggleAll}
            allSelected={allChecked}
            actions={[
              // Ações do protótipo sem rota ainda (dado pendente): ficam à vista, desligadas.
              { key: "owner", label: "Responsável", icon: IconUser, disabled: true, hint: "Dado pendente" },
              { key: "tags", label: "Tags", icon: IconTags, disabled: true, hint: "Dado pendente" },
              { key: "fields", label: "Editar campos", icon: IconForms, disabled: true, hint: "Dado pendente" },
              {
                key: "delete",
                label: "Excluir",
                icon: IconTrash,
                tone: "danger",
                disabled: !canDeleteContact,
                onSelect: () => {
                  if (!canDeleteContact) {
                    toast.error("Sem permissão para excluir contato.");
                    return;
                  }
                  setConfirmOpen(true);
                },
              },
            ]}
          />
        )}
        </>
        )}
      </PageChrome>

      <ContactFormDialog
        open={createOpen || editing !== null}
        contact={editing}
        availableTags={tagsQuery.data ?? []}
        onOpenChange={(next) => {
          if (!next) {
            setCreateOpen(false);
            setEditing(null);
          }
        }}
      />
      <ImportSheet open={importOpen} onOpenChange={setImportOpen} />
      <DuplicatesSheet open={dupesOpen} onOpenChange={setDupesOpen} />
      <ColumnsDialog
        open={columnsOpen}
        onOpenChange={setColumnsOpen}
        nativeColumns={nativeColumnsForUi}
        customColumns={customColumns}
        activeKeys={activeColumnKeys}
        onToggle={toggleColumn}
        onReset={() => setActiveColumnKeys(defaultColumnKeys)}
      />
      <ConfirmDeleteDialog
        open={confirmOpen} count={selected.size} pending={deleteMut.isPending}
        name={selected.size === 1 ? displayItems.find((c) => selected.has(c.id))?.name : null}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

// ── Busca + painel de filtros segmentado (DS v2) ─────────────────────────────

/** Exportada só para o teste do filtro. */
export function ContactsSearchFilterBar({
  search, onSearch, tags, tagIds,
  sortBy, sortOrder, activeCount, onClear, onApply, onPick, segment, onSegment, segmentChips, periodNode, periodActive,
}: {
  search: string;
  onSearch: (v: string) => void;
  tags: TagWithCountDto[];
  tagIds: string[];
  sortBy: SortField;
  sortOrder: "asc" | "desc";
  activeCount: number;
  onClear: () => void;
  onApply: (next: ContactFilterDraft) => void;
  onPick?: (c: ContactListItemDto) => void;
  /** Só D4: etapa (Lead/Cliente) do painel, a mesma dos chips da lista. */
  segment?: Segment | null;
  onSegment?: (s: Segment | null) => void;
  /** Só D4: chips de segmento na mesma linha da busca (telas largas). */
  segmentChips?: React.ReactNode;
  /** Só D4: seletor de período (Criação/Modificação), que saiu da linha do cabeçalho. */
  periodNode?: React.ReactNode;
  periodActive?: boolean;
}) {
  const d4 = useUiD4Active();
  const [open, setOpen] = useState(false);
  const [tagQuery, setTagQuery] = useState("");
  const [draft, setDraft] = useState<ContactFilterDraft>({
    sortBy, sortOrder, tagIds,
  });
  // Na D4 cada clique já aplica; na clássica `change` é o `setDraft` e o botão aplica.
  const { live, change, cancel } = useLiveFilter({ draft, setDraft, onApply });
  const ref = useRef<HTMLDivElement>(null);
  const hits = useContactsOmnisearch(search, search.trim().length >= 3);
  const menu = useOmnisearchMenu(search, hits.items.length);

  function pickContact(c: ContactListItemDto) {
    onPick?.(c);
    menu.close();
  }

  useEffect(() => {
    if (!open) return;
    setDraft({ sortBy, sortOrder, tagIds });
    // Na D4 o filtro muda com o painel aberto: a busca de tags fica.
    if (!live) setTagQuery("");
  }, [open, sortBy, sortOrder, tagIds, live]);

  const visibleTags = (tags ?? [])
    .filter((t) => t.contactCount > 0)
    .filter((t) => t.name.toLowerCase().includes(tagQuery.trim().toLowerCase()));
  const tagSet = new Set(draft.tagIds);
  const sortKey = `${draft.sortBy}:${draft.sortOrder}`;

  const tagsCount = draft.tagIds.length;
  const draftActiveCount = tagsCount;

  function toggleDraftTag(id: string) {
    change((prev) => ({
      ...prev,
      tagIds: prev.tagIds.includes(id)
        ? prev.tagIds.filter((t) => t !== id)
        : [...prev.tagIds, id],
    }));
  }

  function handleClear() {
    cancel();
    setDraft((prev) => ({
      ...prev,
      tagIds: [],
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
        afterSearch={d4 && segmentChips ? <div className="d4-seg-in">{segmentChips}</div> : undefined}
        placeholder={d4 ? "Buscar por nome, empresa, e-mail ou tag" : "Pesquisar e filtrar..."}
        filterLabel={d4 ? "Filtros" : undefined}
        ariaLabel="Buscar e filtrar contatos"
        filterOpen={open}
        activeCount={activeCount}
        onFilterClick={() => {
          menu.close();
          if (live) setTagQuery("");
          setOpen((o) => !o);
        }}
        onFocus={() => menu.setFocused(true)}
        onKeyDown={(e) =>
          menu.onInputKeyDown(e, () => {
            const c = hits.items[menu.activeIndex] ?? hits.items[0];
            if (c) pickContact(c);
          })
        }
        chips={
          tagIds.length
            ? [{ id: "tags", title: "Tags", count: tagIds.length, onRemove: onClear }]
            : undefined
        }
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
          <OmnisearchSection icon={<IconUsers size={13} />} label="Contatos" count={hits.items.length}>
            {hits.items.map((c, i) => {
              const phone = formatPhoneDisplay(c.phone) || c.phone?.trim() || null;
              return (
                <OmnisearchHitButton
                  key={c.id}
                  active={i === menu.activeIndex}
                  onHover={() => menu.setActiveIndex(i)}
                  onClick={() => pickContact(c)}
                >
                  <OmnisearchHitAvatar
                    id={c.id}
                    name={c.name}
                    imageUrl={c.avatarUrl}
                    overlay={<IconUsers size={10} />}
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
                    <span className="mt-0.5 flex items-center gap-1.5 font-body text-[12px] text-[var(--text-secondary)]">
                      <IconPhone size={12} className="shrink-0 text-[var(--text-muted)]" />
                      <span className="truncate">{phone || c.email || c.company?.name || "Abrir contato"}</span>
                    </span>
                  </span>
                </OmnisearchHitButton>
              );
            })}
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
        labelledBy="Filtros de contatos"
      >
        {d4 ? (
          <FilterCategoryColumn title="Responsável" hint="Só “sem responsável” filtra hoje; os demais: dado pendente." count={segment === "sem-resp" ? 1 : 0} onClear={() => onSegment?.(null)}>
            <FilterChip selected={segment === "sem-resp"} onClick={() => onSegment?.(segment === "sem-resp" ? null : "sem-resp")}>Sem responsável</FilterChip>
            <D4Select aria-label="Responsável" disabled options={[{ value: "", label: "Qualquer responsável (dado pendente)" }]} value="" />
          </FilterCategoryColumn>
        ) : null}
        {d4 ? (
          <FilterCategoryColumn title="Canal de origem" hint="Dado pendente: a API ainda não filtra por canal.">
            <div className="d4-pending" aria-disabled="true" title="Dado pendente">
              {["WhatsApp", "Instagram", "E-mail", "Webchat"].map((n) => (
                <FilterChip key={n} selected={false} onClick={() => undefined}>{n}</FilterChip>
              ))}
            </div>
          </FilterCategoryColumn>
        ) : null}
        {d4 ? (
          <FilterCategoryColumn title="Etapa" hint="Lead ou cliente" count={segment === "leads" || segment === "clientes" ? 1 : 0} onClear={() => onSegment?.(null)}>
            <FilterChip selected={segment === "leads"} onClick={() => onSegment?.(segment === "leads" ? null : "leads")}>Lead</FilterChip>
            <FilterChip selected={segment === "clientes"} onClick={() => onSegment?.(segment === "clientes" ? null : "clientes")}>Cliente</FilterChip>
          </FilterCategoryColumn>
        ) : null}
        <FilterCategoryColumn
          title="Tags"
          hint="Incluir contatos com estas tags"
          count={tagsCount}
          onClear={handleClear}
        >
          <div className="relative w-full">
            <IconSearch size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              value={tagQuery}
              onChange={(e) => setTagQuery(e.target.value)}
              placeholder="Localizar tags..."
              className={cn(formControlClass, "h-9 pl-8 text-sm")}
            />
          </div>
          {visibleTags.length === 0 ? (
            <span className="px-1 py-1 text-sm text-muted-foreground">Nenhuma tag.</span>
          ) : visibleTags.map((t) => {
            const on = tagSet.has(t.id);
            const colored = Boolean(t.color);
            if (live) {
              return (
                <FilterChip
                  key={t.id}
                  selected={on}
                  onClick={() => toggleDraftTag(t.id)}
                  count={t.contactCount}
                  dotColor={t.color ?? undefined}
                >
                  {t.name}
                </FilterChip>
              );
            }
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleDraftTag(t.id)}
                aria-pressed={on}
                style={tagChipStyle(t.color, on)}
                className={cn(
                  "flex items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-sm font-semibold transition-colors",
                  !colored &&
                    (on
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary"),
                )}
              >
                {t.name}
                <span className={colored || on ? "opacity-70" : "text-muted-foreground"}>{t.contactCount}</span>
              </button>
            );
          })}
        </FilterCategoryColumn>
        {d4 && periodNode ? (
          <FilterCategoryColumn title="Período" hint="Criação e modificação" count={periodActive ? 1 : 0}>
            {periodNode}
          </FilterCategoryColumn>
        ) : null}
        {d4 ? (
          <FilterCategoryColumn title="Valor mínimo (R$)" hint="Dado pendente: valor de negócios não filtra contatos.">
            <input className="d4-fld-ctl" disabled placeholder="Qualquer valor" aria-label="Valor mínimo em reais" title="Dado pendente" inputMode="decimal" />
          </FilterCategoryColumn>
        ) : null}
        {d4 ? (
          <FilterCategoryColumn title="Só atrasados" hint="Dado pendente: negócios com próxima ação vencida.">
            <div className="d4-pending" aria-disabled="true" title="Dado pendente">
              <FilterChip selected={false} onClick={() => undefined}>Só atrasados</FilterChip>
            </div>
          </FilterCategoryColumn>
        ) : null}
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
                  sortBy: f as SortField,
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

// ── Menu de ações (hambúrguer estilo Kommo) ──────────────────────────────────

function ActionsMenu({
  onAdd, onExport, onImport, onColumns, onDupes,
  canCreate = true, canImport = true, canExport = true,
  view, onView,
}: {
  view?: CardsTableView;
  onView?: (v: CardsTableView) => void;
  onAdd: () => void;
  onExport: () => void;
  onImport: () => void;
  onColumns: () => void;
  onDupes: () => void;
  canCreate?: boolean;
  canImport?: boolean;
  canExport?: boolean;
}) {
  // Nova interface: criar é o botão principal do cabeçalho, fora do menu.
  const d4 = useUiD4Active();
  const items = [
    canCreate && !d4
      ? { icon: <IconPlus size={14} stroke={2.6} />, label: "Adicionar contato", onClick: onAdd, primary: true as const }
      : null,
    canExport
      ? { icon: <IconDownload size={13} />, label: "Exportar", onClick: onExport }
      : null,
    canImport
      ? { icon: <IconFileImport size={13} />, label: "Importar", onClick: onImport }
      : null,
    d4 && view && onView
      ? { icon: view === "cards" ? <IconList size={13} /> : <IconLayoutGrid size={13} />, label: view === "cards" ? "Ver em lista" : "Ver em cartões", onClick: () => onView(view === "cards" ? "tabela" : "cards") }
      : null,
    { icon: <IconSettings size={13} />, label: "Configurações da lista", onClick: onColumns, divider: true as const },
    { icon: <IconUsersGroup size={13} />, label: "Localizar duplicadas", onClick: onDupes },
  ].filter((x): x is NonNullable<typeof x> => x !== null);

  return <PageActionsMenu items={items} />;
}

// ── Localizar duplicadas ─────────────────────────────────────────────────────

export function DuplicatesSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const { data, isLoading, refetch } = useContactDuplicates(open);
  const mergeMut = useMergeContacts();
  const [merging, setMerging] = useState<string | null>(null); // grupo sendo mesclado
  const [done, setDone] = useState<Set<string>>(new Set()); // chaves já resolvidas

  useEffect(() => {
    if (open) { setDone(new Set()); void refetch(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const groups = (data?.groups ?? []).filter((g) => !done.has(`${g.field}:${g.key}`));
  const d4 = useUiD4Active();
  const [keepPick, setKeepPick] = useState<Record<string, string>>({});

  async function handleMerge(group: DuplicateGroup, keepId: string) {
    const sig = `${group.field}:${group.key}`;
    setMerging(sig);
    const removeIds = group.contacts.filter((c) => c.id !== keepId).map((c) => c.id);
    let ok = 0;
    let fail = 0;
    for (const removeId of removeIds) {
      try {
        await mergeMut.mutateAsync({ keepId, removeId });
        ok++;
      } catch {
        fail++;
      }
    }
    setMerging(null);
    if (fail === 0) {
      toast.success(`${ok} contato(s) mesclado(s) com sucesso.`);
      setDone((prev) => new Set(prev).add(sig));
    } else {
      toast.error(`${ok} mesclado(s), ${fail} falha(s). Verifique suas permissões (requer Administrador).`);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={d4 ? "Mesclar contatos" : "Localizar duplicadas"}
      size={d4 ? "xl" : "lg"}
    >
      <div className="flex flex-col gap-4">
        {/* Summary */}
        <p className="font-body text-[13px] leading-relaxed text-[var(--text-muted)]">
          Contatos com o mesmo telefone ou e-mail são exibidos abaixo. Escolha qual manter — os outros serão mesclados nele (conversas, negócios e notas são preservados).
        </p>

        {isLoading ? (
          <div className="flex items-center justify-center gap-2 py-10 text-[var(--text-muted)]">
            <IconLoader2 size={20} className="animate-spin" />
            <span className="font-body text-[13px]">Analisando contatos…</span>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex flex-col items-center gap-3 py-12 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-[var(--color-success-text)]">
              <IconCheck size={24} />
            </span>
            <p className="font-display text-[15px] font-bold text-[var(--text-primary)]">Nenhuma duplicata encontrada</p>
            <p className="font-body text-[13px] text-[var(--text-muted)]">Todos os contatos têm telefone e e-mail únicos.</p>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="font-display text-[13px] font-bold text-[var(--text-primary)]">
                {groups.length} grupo{groups.length > 1 ? "s" : ""} encontrado{groups.length > 1 ? "s" : ""}
              </span>
              <span className="font-body text-[12px] text-[var(--text-muted)]">Clique em "Manter" para preservar o contato</span>
            </div>
            <div className="flex flex-col gap-3 overflow-y-auto">
              {d4 ? groups.map((group) => {
                const sig = `${group.field}:${group.key}`;
                const isMerging = merging === sig;
                const keepId = keepPick[sig] ?? group.contacts[0]?.id;
                const keep = group.contacts.find((c) => c.id === keepId) ?? group.contacts[0];
                const rows: { label: string; get: (c: DuplicateContactSnap) => string }[] = [
                  { label: "Nome", get: (c) => c.name },
                  { label: "Telefone", get: (c) => (c.phone ? formatPhoneDisplay(c.phone) : "") },
                  { label: "E-mail", get: (c) => c.email ?? "" },
                  { label: "Empresa", get: (c) => c.company?.name ?? "" },
                  { label: "Responsável", get: (c) => c.assignedTo?.name ?? "" },
                ];
                return (
                  <section key={sig} className="d4-mg" aria-label={`Duplicata por ${group.field === "phone" ? "telefone" : "e-mail"} ${group.key}`}>
                    <p className="d4-mg-h">
                      <span className="d4-chip" aria-pressed="true">{group.field === "phone" ? "Telefone" : "E-mail"}</span>
                      <span className="d4-mg-key">{group.key}</span>
                      <span className="d4-meta">· {group.contacts.length} contatos</span>
                    </p>
                    <div className="d4-mg-grid" style={{ gridTemplateColumns: `120px repeat(${group.contacts.length}, minmax(0, 1fr))` }} role="table">
                      <div role="row" className="d4-mg-row d4-mg-head">
                        <span role="columnheader" />
                        {group.contacts.map((c) => (
                          <label key={c.id} role="columnheader" className="d4-mg-pick" data-on={c.id === keepId ? "true" : undefined}>
                            <input type="radio" name={`mg-${sig}`} checked={c.id === keepId} disabled={isMerging} onChange={() => setKeepPick((p) => ({ ...p, [sig]: c.id }))} />
                            <span>Usar tudo deste</span>
                            <span className="d4-meta">Criado {fmtDateBR(c.createdAt)}</span>
                          </label>
                        ))}
                      </div>
                      {rows.map((r) => {
                        const vals = group.contacts.map(r.get);
                        const same = vals.every((v) => v === vals[0]);
                        return (
                          <div role="row" key={r.label} className="d4-mg-row" data-same={same ? "true" : undefined}>
                            <span role="rowheader" className="d4-mg-lab">{r.label}</span>
                            {same ? (
                              <span role="cell" className="d4-mg-same" style={{ gridColumn: `2 / span ${group.contacts.length}` }}>{vals[0] || "—"} <span className="d4-meta">igual nos dois</span></span>
                            ) : (
                              vals.map((v, i) => (
                                <span role="cell" key={group.contacts[i].id} className="d4-mg-cell" data-on={group.contacts[i].id === keepId ? "true" : undefined}>{v || "—"}</span>
                              ))
                            )}
                          </div>
                        );
                      })}
                    </div>
                    <p className="d4-meta">Escolher campo a campo: dado pendente, a API mescla mantendo todos os dados do contato escolhido.</p>
                    <div className="d4-mg-sum">
                      <strong>Como fica o contato final</strong>
                      <span>{keep?.name}{keep?.phone ? ` · ${formatPhoneDisplay(keep.phone)}` : ""}{keep?.email ? ` · ${keep.email}` : ""}</span>
                      <span className="d4-meta">Conversas, negócios e notas dos outros contatos passam para ele.</span>
                    </div>
                    <div className="d4-mg-act">
                      <button type="button" className="d4-btn d4-btn-primary" disabled={isMerging || !keep} onClick={() => keep && void handleMerge(group, keep.id)}>
                        {isMerging ? "Mesclando…" : "Mesclar contatos"}
                      </button>
                    </div>
                  </section>
                );
              }) : groups.map((group) => {
                const sig = `${group.field}:${group.key}`;
                const isMerging = merging === sig;
                return (
                  <div
                    key={sig}
                    className="rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-subtle)] p-4"
                  >
                    {/* Header do grupo */}
                    <div className="mb-3 flex items-center gap-2">
                      <span className={`flex h-6 items-center gap-1 rounded-full border px-2.5 font-display text-[11px] font-bold uppercase tracking-wider ${
                        group.field === "phone"
                          ? "border-[var(--brand-primary)]/30 bg-[var(--brand-primary)]/8 text-[var(--brand-primary)]"
                          : "border-[var(--color-success)]/30 bg-[var(--color-success-bg)] text-[var(--color-success-text)]"
                      }`}>
                        {group.field === "phone" ? <IconPhone size={11} /> : <IconMail size={11} />}
                        {group.field === "phone" ? "Telefone" : "E-mail"}
                      </span>
                      <span className="font-mono text-[13px] font-semibold text-[var(--text-primary)]">{group.key}</span>
                      <span className="font-body text-[12px] text-[var(--text-muted)]">· {group.contacts.length} contatos</span>
                    </div>

                    {/* Contatos do grupo */}
                    <div className="flex flex-col gap-2">
                      {group.contacts.map((c) => (
                        <DuplicateContactRow
                          key={c.id}
                          contact={c}
                          disabled={isMerging}
                          onKeep={() => void handleMerge(group, c.id)}
                        />
                      ))}
                    </div>

                    {isMerging && (
                      <div className="mt-2 flex items-center gap-2 pt-1 text-[var(--text-muted)]">
                        <IconLoader2 size={14} className="animate-spin" />
                        <span className="font-body text-[12px]">Mesclando…</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </FormDialog>
  );
}

function DuplicateContactRow({
  contact, disabled, onKeep,
}: {
  contact: DuplicateContactSnap;
  disabled: boolean;
  onKeep: () => void;
}) {
  return (
    <div className="flex items-center gap-3 rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-3 py-2.5">
      <ChatAvatar
        user={{ id: contact.id, name: contact.name, imageUrl: contact.avatarUrl ?? null }}
        phone={contact.phone}
        channel={contact.phone ? "whatsapp" : null}
        size={AVATAR_SIZE.sm}
      />

      {/* Info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <Link
            href={`/contacts/${contact.number ?? contact.id}`}
            className="truncate font-display text-[13px] font-bold text-[var(--text-primary)] transition-colors hover:text-[var(--brand-primary)]"
          >
            {contact.name}
          </Link>
          {contact.company && (
            <span className="truncate font-body text-[12px] text-[var(--text-muted)]">
              · {contact.company.name}
            </span>
          )}
        </div>
        <div className="flex gap-3 font-body text-[12px] text-[var(--text-muted)]">
          {contact.email && <span className="truncate">{contact.email}</span>}
          {contact.phone && <span className="truncate">{formatPhoneDisplay(contact.phone)}</span>}
          <span>Criado {fmtDateBR(contact.createdAt)}</span>
          {contact.assignedTo && <span>· {contact.assignedTo.name}</span>}
        </div>
      </div>

      {/* Ação */}
      <ButtonGlass
        variant="primary"
        size="sm"
        type="button"
        disabled={disabled}
        onClick={onKeep}
        className="shrink-0"
      >
        <IconArrowMerge size={14} />
        Manter este
      </ButtonGlass>
    </div>
  );
}

// ── Importação (sheet com ImportPanel) ───────────────────────────────────────

function ImportSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const qc = useQueryClient();
  return (
    <FormDialog open={open} onOpenChange={onOpenChange} title="Importar contatos" size="lg">
      <ImportPanel
        fixedEntity="contacts"
        onDone={() => {
          qc.invalidateQueries({ queryKey: ["v2-contacts"], exact: false });
          qc.invalidateQueries({ queryKey: ["v2-contact-stats"] });
        }}
      />
    </FormDialog>
  );
}

// ── Configurações da lista / colunas (dialog estilo Kommo) ───────────────────

function ColumnsDialog({
  open, onOpenChange, nativeColumns, customColumns, activeKeys, onToggle, onReset,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  nativeColumns: ColumnDef[];
  customColumns: ColumnDef[];
  activeKeys: string[];
  onToggle: (key: string) => void;
  onReset: () => void;
}) {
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
            Escolha as colunas exibidas na visão em Tabela. Suas escolhas ficam salvas neste navegador.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3 py-1">
          <div className="flex items-center justify-between">
            <span className="font-display text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Colunas nativas</span>
            <button
              type="button"
              onClick={onReset}
              className="flex items-center gap-1 font-display text-[11px] font-semibold text-[var(--text-muted)] transition-colors hover:text-[var(--brand-primary)]"
            >
              <IconRotateClockwise size={12} /> Restaurar padrão
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">{nativeColumns.map(renderChip)}</div>
          {customColumns.length > 0 && (
            <>
              <div className="mt-2 font-display text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">Campos personalizados</div>
              <div className="flex flex-wrap gap-1.5">{customColumns.map(renderChip)}</div>
            </>
          )}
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

function ContactRowActions({
  contact: c,
  tour,
  openingLeadId,
  onOpenLead,
  onEdit,
}: {
  contact: ContactListItemDto;
  tour?: boolean;
  openingLeadId: string | null;
  onOpenLead: (c: ContactListItemDto) => void;
  onEdit: (c: ContactListItemDto) => void;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    return (
      <div className="d4-row-more" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()} {...(tour ? { "data-tour": "contacts-row-actions" } : {})}>
        <D4Menu
          label={`Mais ações de ${c.name}`}
          menuLabel={`Ações de ${c.name}`}
          align="end"
          items={[
            { label: "Abrir lead", icon: IconMessageCircle, loading: openingLeadId === c.id, onSelect: () => onOpenLead(c) },
            { label: "Ligar", icon: IconPhone, disabled: !c.phone, onSelect: () => { if (c.phone) window.location.href = `tel:${c.phone}`; } },
            { label: "Enviar e-mail", icon: IconMail, disabled: !c.email, onSelect: () => { if (c.email) window.location.href = `mailto:${c.email}`; } },
            { label: "Editar contato", icon: IconPencil, separated: true, onSelect: () => onEdit(c) },
          ]}
        />
      </div>
    );
  }
  return (
    <div
      className={LIST_ACTIONS_CELL_CLASS}
      {...(tour ? { "data-tour": "contacts-row-actions" } : {})}
    >
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onOpenLead(c); }}
        disabled={openingLeadId === c.id}
        aria-label={`Abrir lead de ${c.name}`}
        title="Abrir lead (cria se não existir)"
        className="touch-target-40 flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--brand-primary)] disabled:opacity-50"
      >
        {openingLeadId === c.id ? <IconLoader2 size={16} className="animate-spin" /> : <IconMessageCircle size={16} />}
      </button>
      <a href={c.phone ? `tel:${c.phone}` : undefined} onClick={(e) => e.stopPropagation()} aria-label="Ligar" aria-disabled={!c.phone} className="touch-target-40 flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]">
        <IconPhone size={16} />
      </a>
      <a href={c.email ? `mailto:${c.email}` : undefined} onClick={(e) => e.stopPropagation()} aria-label="Enviar e-mail" aria-disabled={!c.email} className="touch-target-40 flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] hover:text-[var(--text-primary)]">
        <IconMail size={16} />
      </a>
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onEdit(c); }}
        aria-label={`Editar ${c.name}`}
        className="touch-target-40 flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--brand-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
      >
        <IconPencil size={16} />
      </button>
    </div>
  );
}

function ContactRowIdentity({
  contact: c,
  onEdit,
  d4 = false,
  jobTitleFieldId,
}: {
  contact: ContactListItemDto;
  onEdit: (c: ContactListItemDto) => void;
  d4?: boolean;
  /** Campo personalizado "Cargo" (a API não tem campo nativo de cargo). */
  jobTitleFieldId?: string;
}) {
  if (d4) {
    // Nova interface: avatar de 36 px com o canal no canto (K01/K02).
    return (
      <div className="d4-list-contact">
        <D4Avatar
          size="sm"
          name={c.name}
          seed={c.id}
          imageUrl={c.avatarUrl ?? null}
          channel={c.phone ? "whatsapp" : null}
          srLabel={false}
        />
        <div className="d4-list-deal">
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onEdit(c); }}
            title={c.name}
            className="d4-list-title d4-list-name-btn"
          >
            {c.name}
          </button>
          {(() => {
            const job = jobTitleFieldId ? c.customFields?.[jobTitleFieldId]?.trim() : "";
            const sub = job || c.email;
            return <span className="d4-caption" title={sub ?? undefined}>{sub ?? "Sem e-mail"}</span>;
          })()}
        </div>
      </div>
    );
  }
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <ChatAvatar
        user={{ id: c.id, name: c.name, imageUrl: c.avatarUrl ?? null }}
        phone={c.phone}
        channel={c.phone ? "whatsapp" : null}
        size={AVATAR_SIZE.md}
      />
      <div className="min-w-0 flex-1 leading-tight">
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onEdit(c); }}
          title={c.name}
          className="block w-full truncate text-left font-display text-[14px] font-bold text-[var(--text-primary)] transition-colors hover:text-[var(--brand-primary)]"
        >
          {c.name}
        </button>
        <div title={c.email ?? undefined} className="truncate font-body text-[12px] text-[var(--text-muted)]">{c.email ?? "—"}</div>
      </div>
    </div>
  );
}

function CardsView({
  view = "cards",
  items, selected, allChecked, someChecked, onToggleAll, onToggleOne, columns: allColumns, getWidth, setWidth, sortBy, sortOrder, onSort, onEdit, onOpenLead, openingLeadId, jobTitleFieldId, headerMenu,
}: {
  /** Só D4: o ⋯ da página fica no canto do cabeçalho da tabela (no cabeçalho da página não cabe a 1440 com busca de 299px e chips inteiros). */
  headerMenu?: React.ReactNode;
  jobTitleFieldId?: string;
  view?: CardsTableView;
  items: ContactListItemDto[];
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  columns: ColumnDef[];
  getWidth: (key: string, fallback?: number) => number;
  setWidth: (key: string, px: number) => void;
  sortBy: SortField;
  sortOrder: "asc" | "desc";
  onSort: (field: SortField) => void;
  onEdit: (c: ContactListItemDto) => void;
  onOpenLead: (c: ContactListItemDto) => void;
  openingLeadId: string | null;
}) {
  const dirFor = (f: SortField): SortDir => (sortBy === f ? sortOrder : null);
  const d4 = useUiD4Active();
  // Protótipo (.b-hide-md): até 1100px somem Canal e Tags; Empresa e Responsável só somem no celular (lista de cartões à parte).
  const narrow = useMediaQuery("(max-width: 1100px)");
  const columns = d4 && narrow ? allColumns.filter((c) => c.key !== "channel" && c.key !== "tags") : allColumns;
  const nameW = getWidth(NAME_COL_KEY, 240);
  // Nova interface: a tabela ocupa a largura da página (colunas elásticas, nome quebra linha), sem rolagem horizontal.
  const COL_FR: Record<string, number> = { company: 1.45, channel: 1, tags: 1.35, assignedTo: 1, lastInteraction: 1.1 };
  const gridTemplate = d4
    ? ["var(--d4-ct-check, 0px)", "minmax(220px, 2.1fr)", ...columns.map((c) => `minmax(0, ${COL_FR[c.key] ?? 1}fr)`), "48px"].join(" ")
    : [
        "32px",
        `minmax(${nameW}px, 1fr)`,
        ...columns.map((c) => `${getWidth(c.key, parseWidthClass(c.width))}px`),
        LIST_ACTIONS_TRACK,
      ].join(" ");
  const listClass = d4 ? cn("w-full min-w-0 d4-ct-list", (allChecked || someChecked) && "d4-ct-sel") : LIST_PAGE_STACK_CLASS;

  const header = (
    <>
        <span className={d4 ? "d4-ct-check" : undefined}>
          <CheckboxGlass checked={allChecked} indeterminate={!allChecked && someChecked} onChange={onToggleAll} aria-label="Selecionar todos" touchTarget />
        </span>
        <div className="relative min-w-0 overflow-x-hidden overflow-y-visible pr-1">
          <SortableHeader label="Contato" sort={dirFor("name")} onSort={() => onSort("name")} />
          <ColumnResizer value={nameW} onChange={(px) => setWidth(NAME_COL_KEY, px)} min={160} max={420} />
        </div>
        {columns.map((col) => {
          const w = getWidth(col.key, parseWidthClass(col.width));
          return (
            <div key={col.key} data-col={d4 ? col.key : undefined} className="relative min-w-0 overflow-x-hidden overflow-y-visible pr-1">
              {col.sortField ? (
                <SortableHeader
                  label={col.label}
                  sort={dirFor(col.sortField)}
                  onSort={() => onSort(col.sortField as SortField)}
                />
              ) : (
                <ListColumnLabel align={d4 && col.key === "lastInteraction" ? "right" : "left"}>{col.label}</ListColumnLabel>
              )}
              <ColumnResizer value={w} onChange={(px) => setWidth(col.key, px)} min={72} max={480} />
            </div>
          );
        })}
        {d4 ? <span className="d4-ct-hmenu"><span className="d4-sr">Ações</span>{headerMenu}</span> : <ListColumnLabel align="right">Ações</ListColumnLabel>}
    </>
  );

  const listTable = (
    <DataView
      view={d4 ? "cards" : view}
      columnClass="grid w-full items-center justify-start gap-4"
      header={header}
      className={listClass}
      style={{ gridTemplateColumns: gridTemplate }}
    >
      {items.map((c, i) => {
        const isSelected = selected.has(c.id);
        return (
          <DataRow
            key={c.id}
            role="button"
            tabIndex={0}
            data-d4-part={d4 || view === "cards" ? "list-row" : undefined}
            data-selected={isSelected ? "" : undefined}
            onClick={() => onEdit(c)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEdit(c); } }}
            className={cn(
              "group cursor-pointer",
              isSelected && "border-primary bg-primary/10",
            )}
          >
            <span className={d4 ? "d4-ct-check" : undefined} onClick={(e) => e.stopPropagation()}>
              <CheckboxGlass checked={isSelected} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} touchTarget />
            </span>
            <ContactRowIdentity contact={c} onEdit={onEdit} d4={d4} jobTitleFieldId={jobTitleFieldId} />
            {columns.map((col) => (
              <div key={col.key} data-col={d4 ? col.key : undefined} className="min-w-0">
                {(d4 ? contactCellD4(col.key, c) : undefined) ?? col.cell(c)}
              </div>
            ))}
            <ContactRowActions
              contact={c}
              tour={i === 0}
              openingLeadId={openingLeadId}
              onOpenLead={onOpenLead}
              onEdit={onEdit}
            />
          </DataRow>
        );
      })}
    </DataView>
  );

  return (
    <>
      <ContactMobileCards
        headerMenu={headerMenu}
        jobTitleFieldId={jobTitleFieldId}
        items={items}
        selected={selected}
        allChecked={allChecked}
        someChecked={someChecked}
        onToggleAll={onToggleAll}
        onToggleOne={onToggleOne}
        onEdit={onEdit}
        onOpenLead={onOpenLead}
        openingLeadId={openingLeadId}
      />

      <div className="relative hidden min-w-0 md:block lg:hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 z-20 w-10 bg-gradient-to-l from-[color-mix(in_srgb,var(--text-primary)_28%,transparent)] to-transparent"
        />
        <div className="list-freeze-hscroll min-w-0">{listTable}</div>
      </div>

      <div className="hidden min-w-0 lg:block">
        <ListHScroll scrollerClassName="pb-1">
          <DataView
            view={d4 ? "cards" : view}
            columnClass="grid w-full items-center justify-start gap-4"
            header={header}
            className={listClass}
            style={{ gridTemplateColumns: gridTemplate }}
          >
            {items.map((c, i) => {
              const isSelected = selected.has(c.id);
              return (
                <DataRow
                  key={`${c.id}-lg`}
                  role="button"
                  tabIndex={0}
                  data-d4-part={d4 || view === "cards" ? "list-row" : undefined}
                  data-selected={isSelected ? "" : undefined}
                  onClick={() => onEdit(c)}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onEdit(c); } }}
                  className={cn(
                    "group cursor-pointer",
                    isSelected && "border-primary bg-primary/10",
                  )}
                >
                  <span className={d4 ? "d4-ct-check" : undefined} onClick={(e) => e.stopPropagation()}>
                    <CheckboxGlass checked={isSelected} onChange={() => onToggleOne(c.id)} aria-label={`Selecionar ${c.name}`} touchTarget />
                  </span>
                  <ContactRowIdentity contact={c} onEdit={onEdit} d4={d4} jobTitleFieldId={jobTitleFieldId} />
                  {columns.map((col) => (
                    <div key={col.key} data-col={d4 ? col.key : undefined} className="min-w-0">
                      {(d4 ? contactCellD4(col.key, c) : undefined) ?? col.cell(c)}
                    </div>
                  ))}
                  <ContactRowActions
                    contact={c}
                    tour={i === 0}
                    openingLeadId={openingLeadId}
                    onOpenLead={onOpenLead}
                    onEdit={onEdit}
                  />
                </DataRow>
              );
            })}
          </DataView>
        </ListHScroll>
      </div>
    </>
  );
}

// ── Dialogs (inalterados) ────────────────────────────────────────────────────

export function ConfirmDeleteDialog({ open, count, pending, name, onCancel, onConfirm }: {
  open: boolean; count: number; pending: boolean; name?: string | null; onCancel: () => void; onConfirm: () => void;
}) {
  const d4 = useUiD4Active();
  if (d4) {
    // Protótipo (dlg-c1-excluir-contato / dlg-c1-excluir-massa): lista do que será afetado;
    // em massa, digitar a quantidade. Texto segue o backend: negócios e conversas só perdem o vínculo.
    const one = count === 1;
    const n = count.toLocaleString("pt-BR");
    return (
      <ConfirmDialogD4
        open={open}
        title={one ? "Excluir contato?" : `Excluir ${n} contatos?`}
        description={
          one
            ? name
              ? <>Você está prestes a excluir <strong>{name}</strong>. Não dá para desfazer.</>
              : "Você está prestes a excluir o contato. Não dá para desfazer."
            : "Esta exclusão é definitiva e vale para todos os contatos selecionados."
        }
        destructive
        consequences={[
          one
            ? "Negócios e conversas deste contato perdem o vínculo e ficam só com o número."
            : "Negócios e conversas desses contatos perdem o vínculo e ficam só com o número.",
          one ? "Os dados do contato são removidos da base." : `Os dados dos ${n} contatos são removidos da base.`,
        ]}
        icon={<IconTrash size={24} stroke={2} />}
        extra={
          one ? (
            <fieldset className="d4-del-deals" disabled aria-describedby="d4-del-pend">
              <legend>O que fazer com os negócios?</legend>
              <label><input type="radio" name="d4-del-deals" defaultChecked /> <span>Manter no funil, sem contato</span></label>
              <label><input type="radio" name="d4-del-deals" /> <span>Excluir junto com o contato</span></label>
              <p id="d4-del-pend" className="d4-meta">Dado pendente: a API ainda não deixa escolher. Hoje os negócios ficam no funil, sem contato.</p>
            </fieldset>
          ) : (
            <p className="d4-del-csv">
              <span>Quer guardar uma cópia?</span>{" "}
              <D4Tip label="Dado pendente: a exportação ainda não aceita só os selecionados." hold>
                <button type="button" className="d4-link" disabled>
                  Exportar os {n} contatos em CSV
                </button>
              </D4Tip>
            </p>
          )
        }
        footerExtra={
          one ? (
            <D4Tip label="Dado pendente: a API ainda não arquiva contatos.">
              <ButtonGlass type="button" variant="glass" aria-disabled>
                <IconArchive size={16} /> Arquivar
              </ButtonGlass>
            </D4Tip>
          ) : undefined
        }
        typeToConfirm={one ? undefined : String(count)}
        confirmLabel={one ? "Excluir contato" : `Excluir ${n} contatos`}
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
            <DialogTitle className="text-base">{`Excluir ${count === 1 ? "contato" : `${count} contatos`}?`}</DialogTitle>
          </div>
          <DialogDescription className="text-[13px] leading-relaxed">
            Esta ação não pode ser desfeita. {count === 1 ? "O contato será removido" : "Os contatos serão removidos"} junto com as conversas, mensagens, notas e atividades vinculadas.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <ButtonGlass variant="glass" size="sm" type="button" onClick={onCancel} disabled={pending} className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]">
            Cancelar
          </ButtonGlass>
          <ButtonGlass variant="danger" size="sm" type="button" onClick={onConfirm} disabled={pending}>
            <IconTrash size={14} /> {pending ? "Excluindo..." : "Excluir"}
          </ButtonGlass>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function ContactFormDialog({
  open, contact, availableTags, onOpenChange,
}: {
  open: boolean;
  contact: ContactListItemDto | null;
  availableTags: TagWithCountDto[];
  onOpenChange: (open: boolean) => void;
}) {
  const isEdit = contact !== null;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyId, setCompanyId] = useState<string | null>(null);
  const [companyName, setCompanyName] = useState<string | null>(null);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [tagQuery, setTagQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const d4 = useUiD4Active();
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [newTag, setNewTag] = useState("");
  const [creatingTag, setCreatingTag] = useState(false);
  const [tried, setTried] = useState(false);
  const { data: teamUsers = [] } = useTeamUsers(open && d4);
  const createMut = useCreateContact();
  const updateMut = useUpdateContact();
  const qc = useQueryClient();

  useEffect(() => {
    if (!open) return;
    if (contact) {
      setName(contact.name);
      setEmail(contact.email ?? "");
      setPhone(contact.phone ?? "");
      setCompanyId(contact.company?.id ?? null);
      setCompanyName(contact.company?.name ?? null);
      setSelectedTagIds((contact.tags ?? []).map((t) => t.id));
      setOwnerId(contact.assignedTo?.id ?? null);
    } else {
      setName("");
      setEmail("");
      setPhone("");
      setCompanyId(null);
      setCompanyName(null);
      setSelectedTagIds([]);
      setOwnerId(null);
    }
    setTagQuery("");
    setNewTag("");
    setTried(false);
    createMut.reset();
    updateMut.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, contact?.id]);

  const visibleTags = availableTags
    .filter((t) => t.name.toLowerCase().includes(tagQuery.trim().toLowerCase()))
    .slice(0, 40);
  const tagSet = new Set(selectedTagIds);
  const pending = saving || createMut.isPending || updateMut.isPending;

  // Nova interface: erro embaixo do campo, só depois de tentar salvar (ou de sair do campo).
  const nameErr = !name.trim() ? "Informe o nome do contato." : name.trim().length < 2 ? "Nome muito curto. Escreva o nome completo." : "";
  const emailErr = email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim()) ? "E-mail incompleto. Exemplo: nome@empresa.com.br" : "";
  const phoneErr = phone.trim() && phone.replace(/\D/g, "").length < 10 ? "Telefone incompleto. Inclua o DDD." : "";
  const initial = useMemo(
    () => ({
      name: contact?.name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      company: contact?.company?.id ?? null,
      owner: contact?.assignedTo?.id ?? null,
      tags: (contact?.tags ?? []).map((t) => t.id).sort().join(","),
    }),
    [contact],
  );
  const dirty =
    d4 &&
    open &&
    (name !== initial.name ||
      email !== initial.email ||
      phone !== initial.phone ||
      companyId !== initial.company ||
      ownerId !== initial.owner ||
      [...selectedTagIds].sort().join(",") !== initial.tags);

  async function handleCreateTag() {
    const t = newTag.trim();
    if (!t || creatingTag) return;
    const hit = availableTags.find((x) => x.name.toLowerCase() === t.toLowerCase());
    if (hit) {
      setSelectedTagIds((prev) => (prev.includes(hit.id) ? prev : [...prev, hit.id]));
      setNewTag("");
      return;
    }
    setCreatingTag(true);
    try {
      const created = await createTag({ name: t });
      await qc.invalidateQueries({ queryKey: ["v2-contact-tags"] });
      setSelectedTagIds((prev) => [...prev, created.id]);
      setNewTag("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível criar a tag.");
    } finally {
      setCreatingTag(false);
    }
  }

  function toggleTag(id: string) {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
  }

  async function syncTags(contactId: string, nextIds: string[], prevIds: string[]) {
    const toAdd = nextIds.filter((id) => !prevIds.includes(id));
    const toRemove = prevIds.filter((id) => !nextIds.includes(id));
    await Promise.all([
      ...toAdd.map((tagId) => addContactTag(contactId, tagId)),
      ...toRemove.map((tagId) => removeContactTag(contactId, tagId)),
    ]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const n = name.trim();
    if (d4) {
      setTried(true);
      if (pending || nameErr || emailErr || phoneErr) return;
    }
    if (!n || pending) return;
    setSaving(true);
    const body = {
      name: n,
      email: email.trim() || null,
      phone: phone.trim() || null,
      companyId,
      ...(d4 ? { assignedToId: ownerId } : {}),
    };
    try {
      if (isEdit && contact) {
        await updateMut.mutateAsync({ id: contact.id, body });
        const prevIds = (contact.tags ?? []).map((t) => t.id);
        await syncTags(contact.id, selectedTagIds, prevIds);
        void qc.invalidateQueries({ queryKey: ["v2-contacts"], exact: false });
        toast.success("Contato atualizado.");
      } else {
        const created = await createMut.mutateAsync(body);
        if (selectedTagIds.length > 0) {
          await syncTags(created.id, selectedTagIds, []);
          void qc.invalidateQueries({ queryKey: ["v2-contacts"], exact: false });
        }
        toast.success("Contato criado.");
      }
      onOpenChange(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar contato.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={isEdit ? "Editar contato" : "Novo contato"}
      description={isEdit ? name || contact?.name : d4 ? "Só o nome é obrigatório." : "Cadastre um contato e vincule empresa e tags."}
      icon={
        <FormDialogIcon>
          {isEdit ? <Pencil className="size-4" /> : <UserPlus className="size-4" />}
        </FormDialogIcon>
      }
      size="md"
      busy={pending}
      dirty={dirty}
      footer={
        <>
          <ButtonGlass variant="glass" size="sm" type="button" onClick={() => onOpenChange(false)} disabled={pending} className={formDialogCancelClass}>Cancelar</ButtonGlass>
          <ButtonGlass variant="primary" size="sm" type="submit" form="contact-form-sheet" disabled={(!d4 && !name.trim()) || pending} className={formDialogPrimaryClass}>
            {pending ? "Salvando..." : isEdit ? "Salvar" : d4 ? "Criar contato" : "Criar"}
          </ButtonGlass>
        </>
      }
    >
      {d4 ? (
        <form id="contact-form-sheet" onSubmit={handleSubmit} noValidate className="d4-cf">
          <D4Field label="Nome completo" required error={tried ? nameErr : ""}>
            <D4Input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Paula Vasconcelos" autoComplete="off" />
          </D4Field>
          <div className="d4-cf-2">
            <D4Field label="Telefone" hint="Telefone ou e-mail: um dos dois basta." error={tried || phone ? phoneErr : ""}>
              <D4Input type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+55 31 99999-0000" autoComplete="off" />
            </D4Field>
            <D4Field label="E-mail" error={tried || email ? emailErr : ""}>
              <D4Input type="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nome@empresa.com.br" autoComplete="off" />
            </D4Field>
          </div>
          <div className="d4-cf-2">
            <div className="d4-fld">
              <span className="d4-fld-label">Empresa</span>
              <CompanyPicker valueId={companyId} valueName={companyName} onChange={(id, nm) => { setCompanyId(id); setCompanyName(nm); }} />
            </div>
            <D4Field label="Cargo" optional hint="Dado pendente">
              <D4Input disabled placeholder="Ex.: Gerente de compras" />
            </D4Field>
          </div>
          <div className="d4-cf-2">
            <D4Field label="Responsável">
              <D4PersonSelect
                aria-label="Responsável"
                people={teamUsers.map((u) => ({ id: u.id, name: u.name || u.email, imageUrl: u.avatarUrl ?? null }))}
                noneLabel="Sem responsável"
                placeholder="Sem responsável"
                value={ownerId ?? D4_NO_PERSON}
                onValueChange={(v) => setOwnerId(v === D4_NO_PERSON ? null : v)}
              />
            </D4Field>
            <D4Field label="Canal preferido" hint="Dado pendente">
              <D4Select aria-label="Canal preferido" disabled options={[{ value: "", label: "Não informado" }]} value="" />
            </D4Field>
          </div>
          <fieldset className="d4-cf-tags">
            <legend className="d4-fld-label">Tags{selectedTagIds.length > 0 ? ` (${selectedTagIds.length})` : ""}</legend>
            <div className="d4-cf-chips">
              {availableTags.length === 0 ? <span className="d4-meta">Nenhuma tag ainda. Crie a primeira abaixo.</span> : null}
              {availableTags.slice(0, 40).map((t) => (
                <button key={t.id} type="button" className="d4-chip" aria-pressed={tagSet.has(t.id)} onClick={() => toggleTag(t.id)}>
                  <i className="d4-cf-dot" style={{ background: t.color ?? "var(--primary)" }} aria-hidden />
                  <span>{t.name}</span>
                </button>
              ))}
            </div>
            <div className="d4-cf-newtag">
              <D4Input
                aria-label="Nova tag"
                value={newTag}
                onChange={(e) => setNewTag(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    void handleCreateTag();
                  }
                }}
                placeholder="Nova tag"
                autoComplete="off"
              />
              <button type="button" className="d4-btn" disabled={!newTag.trim() || creatingTag} onClick={() => void handleCreateTag()}>
                <IconPlus aria-hidden />
                <span>Adicionar</span>
              </button>
            </div>
          </fieldset>
        </form>
      ) : (
      <form id="contact-form-sheet" onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="block">
          <span className={formLabelClass}>Nome *</span>
          <InputGlass type="text" autoFocus required value={name} onChange={(e) => setName(e.target.value)} placeholder="Ex.: Maria Silva" className={formControlClass} />
        </label>
        <label className="block">
          <span className={formLabelClass}>E-mail</span>
          <InputGlass type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="maria@empresa.com" className={formControlClass} />
        </label>
        <label className="block">
          <span className={formLabelClass}>Telefone</span>
          <InputGlass type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="(11) 99999-9999" className={formControlClass} />
        </label>
        <div>
          <span className={formLabelClass}>Empresa</span>
          <CompanyPicker valueId={companyId} valueName={companyName} onChange={(id, nm) => { setCompanyId(id); setCompanyName(nm); }} />
        </div>
        <div>
          <span className={formLabelClass}>
            Tags{selectedTagIds.length > 0 ? ` (${selectedTagIds.length})` : ""}
          </span>
          <div className="relative mb-2.5">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={tagQuery}
              onChange={(e) => setTagQuery(e.target.value)}
              placeholder="Localizar tags..."
              className={cn(formControlClass, "w-full pl-9 pr-3 text-[13px] text-foreground outline-none placeholder:text-muted-foreground focus:border-primary focus:ring-2 focus:ring-primary/20")}
            />
          </div>
          <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto">
            {visibleTags.length === 0 ? (
              <span className="px-1 py-1 text-[12px] text-muted-foreground">Nenhuma tag.</span>
            ) : visibleTags.map((t) => {
              const on = tagSet.has(t.id);
              const colored = Boolean(t.color);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTag(t.id)}
                  aria-pressed={on}
                  style={tagChipStyle(t.color, on)}
                  className={cn(
                    "flex items-center gap-1 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                    !colored &&
                      (on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-card text-muted-foreground hover:bg-secondary"),
                  )}
                >
                  {on ? t.name : `+ ${t.name}`}
                </button>
              );
            })}
          </div>
        </div>
      </form>
      )}
    </FormDialog>
  );
}

function CompanyPicker({ valueId, valueName, onChange }: {
  valueId: string | null; valueName: string | null;
  onChange: (id: string | null, name: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 250);
    return () => clearTimeout(t);
  }, [q]);

  const { data, isLoading } = useCompanies({ search: debounced || undefined, page: 1, perPage: 20, enabled: open });
  const options = data?.items ?? [];

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={cn(formControlClass, "flex w-full items-center justify-start gap-2 px-3 text-left outline-none focus:border-primary focus:ring-2 focus:ring-primary/20")}
      >
        {valueName ? (
          <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-border bg-card px-2.5 py-1 text-[13px] text-foreground">
            <Building2 className="size-3.5 shrink-0 text-primary" />
            <span className="truncate">{valueName}</span>
            {valueId ? (
              <span
                role="button"
                tabIndex={0}
                aria-label="Remover vínculo de empresa"
                onClick={(e) => { e.stopPropagation(); onChange(null, null); }}
                className="flex size-4 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-secondary hover:text-destructive"
              >
                <X className="size-3" />
              </span>
            ) : null}
          </span>
        ) : (
          <span className="flex min-w-0 items-center gap-2 text-[13px] text-muted-foreground">
            <Building2 className="size-4 shrink-0" />
            Sem empresa vinculada
          </span>
        )}
      </button>
      {open && (
        <div className="absolute left-0 right-0 top-[calc(100%+4px)] z-10 max-h-56 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="size-3.5 text-muted-foreground" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar empresa..." className="w-full bg-transparent text-[13px] text-foreground outline-none" />
          </div>
          <div className="max-h-44 overflow-y-auto py-1">
            {isLoading ? (
              <div className="px-3 py-2 text-[12px] text-muted-foreground">Carregando...</div>
            ) : options.length === 0 ? (
              <div className="px-3 py-2 text-[12px] text-muted-foreground">{debounced ? "Nenhuma empresa encontrada." : "Digite para buscar."}</div>
            ) : options.map((co) => {
              const active = co.id === valueId;
              return (
                <button key={co.id} type="button" onClick={() => { onChange(co.id, co.name); setOpen(false); setQ(""); }} className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[13px] text-foreground hover:bg-secondary">
                  <span className="truncate">{co.name}</span>
                  {active && <Check className="size-3.5 shrink-0 text-primary" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
