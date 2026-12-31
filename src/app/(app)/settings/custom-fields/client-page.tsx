"use client";

import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  IconAlertCircle,
  IconArrowLeft,
  IconDots,
  IconBriefcase,
  IconBuilding,
  IconChevronDown,
  IconChevronUp,
  IconUsers,
  IconAsterisk,
  IconCalendar,
  IconCheck,
  IconEye,
  IconEyeOff,
  IconForms,
  IconGripVertical,
  IconHash,
  IconLayoutList,
  IconLetterT,
  IconKeyboard,
  IconLink,
  IconList,
  IconListCheck,
  IconSquareCheck,
  IconLoader2,
  IconMail,
  IconPencil,
  IconPaperclip,
  IconPhone,
  IconPlus,
  IconStack2,
  IconToggleLeft,
  IconTrash,
  IconX,
  IconSearch,
} from "@tabler/icons-react";
import {
  DragDropContext,
  Draggable,
  Droppable,
  type DropResult,
} from "@hello-pangea/dnd";

import { apiUrl } from "@/lib/api";
import { AppLoading } from "@/components/crm/app-loading";
import { cn } from "@/lib/utils";
import { useConfirm } from "@/hooks/use-confirm";
import { useFieldLayout } from "@/hooks/use-field-layout";
import { type SectionConfig } from "@/lib/field-layout";
import { ButtonGlass } from "@/components/crm/button-glass";
import { DropdownGlass } from "@/components/crm/dropdown-glass";
import { InputGlass } from "@/components/crm/input-glass";
import { KpiCard } from "@/components/crm/kpi-card";
import { KpiStrip } from "@/components/crm/kpi-strip";
import { MobileTableScroll } from "@/components/crm/mobile-table-scroll";
import { SwitchGlass } from "@/components/crm/switch-glass";
import { type FieldConfigEntity } from "@/components/crm/fields/field-config-panel";
import {
  PageActionsMenu,
  PageSegmentedControl,
} from "@/components/crm/page-toolbar";
import {
  SettingsListFilterBar,
  type SettingsFilterGroup,
} from "@/components/crm/settings-filter-bar";
import { listTableHeadRowClass } from "@/components/crm/sortable-header";
import { FormDialog, formDialogCancelClass, formDialogPrimaryClass } from "@/components/ui/form-dialog";
import { D4Badge, D4Menu, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { d4DragStyle } from "@/lib/d4-drag-style";
import { D4Checkbox, D4Section, D4Switch } from "@/components/crm/d4/d4-field-controls";
import { D4Field, D4Input, D4Textarea } from "@/components/crm/d4/d4-field";
import { D4Select } from "@/components/crm/d4/d4-select";
import { D4CfgRefresh, D4CfgSeg, D4CfgToolbar, pendingTitle } from "@/components/crm/d4/d4-config-j2";

import {
  SETTINGS_HUB_BACK,
  SettingsV2Shell,
  useSettingsHeaderSlots,
} from "../_v2-shell";

// ─── Types ────────────────────────────────────────────────────────────────────

type CustomFieldItem = {
  id: string;
  name: string;
  label: string;
  type: string;
  options: string[];
  required: boolean;
  entity: string;
  showInInboxLeadPanel?: boolean;
  inboxLeadPanelOrder?: number | null;
  showInDealPanel?: boolean;
};

type EntityTab = "deal" | "contact";
type PageMode = "fields" | "groups" | "extension";

const TYPES = [
  { value: "TEXT", label: "Texto" },
  { value: "SELECT", label: "Seleção" },
  { value: "MULTI_SELECT", label: "Multi-seleção" },
  { value: "NUMBER", label: "Número" },
  { value: "DATE", label: "Data" },
  { value: "BOOLEAN", label: "Sim/Não" },
  { value: "URL", label: "URL" },
  { value: "EMAIL", label: "E-mail" },
  { value: "PHONE", label: "Telefone" },
  { value: "DOCUMENT", label: "Documento" },
] as const;

const TYPE_ICONS: Record<string, React.ReactNode> = {
  TEXT: <IconLetterT size={13} strokeWidth={2.5} />,
  NUMBER: <IconHash size={13} strokeWidth={2.5} />,
  DATE: <IconCalendar size={13} strokeWidth={2.2} />,
  SELECT: <IconList size={13} strokeWidth={2.2} />,
  MULTI_SELECT: <IconList size={13} strokeWidth={2.2} />,
  BOOLEAN: <IconToggleLeft size={13} strokeWidth={2.2} />,
  URL: <IconLink size={13} strokeWidth={2.2} />,
  EMAIL: <IconMail size={13} strokeWidth={2.2} />,
  PHONE: <IconPhone size={13} strokeWidth={2.2} />,
  DOCUMENT: <IconPaperclip size={13} strokeWidth={2.2} />,
};

// D4: nomes e ícones dos tipos como no protótipo (d4-s2.js FTYPE).
const D4_TYPE_LABEL: Record<string, string> = {
  TEXT: "Texto",
  SELECT: "Lista de opções",
  MULTI_SELECT: "Várias opções",
  NUMBER: "Número",
  DATE: "Data",
  BOOLEAN: "Sim ou não",
  URL: "Link",
  EMAIL: "E-mail",
  PHONE: "Telefone",
  DOCUMENT: "Documento",
};

const D4_TYPE_ICONS: Record<string, React.ReactNode> = {
  TEXT: <IconForms />,
  NUMBER: <IconHash />,
  DATE: <IconCalendar />,
  SELECT: <IconList />,
  MULTI_SELECT: <IconListCheck />,
  BOOLEAN: <IconSquareCheck />,
  URL: <IconLink />,
  EMAIL: <IconMail />,
  PHONE: <IconPhone />,
  DOCUMENT: <IconPaperclip />,
};

// grid: handle | Campo (2fr) | Slug | Tipo | Inbox | Negócio | Ações
const CF_COLS =
  "grid-cols-[20px_minmax(180px,2fr)_minmax(120px,1fr)_minmax(90px,0.8fr)_80px_80px_64px]";

// ─── API ──────────────────────────────────────────────────────────────────────

// Vazio estável: um `[]` novo a cada render (quando a consulta falha ou ainda
// carrega) disparava o efeito de `localOrder` de novo e travava a tela em laço.
const NO_FIELDS: CustomFieldItem[] = [];

async function fetchFields(entity: string): Promise<CustomFieldItem[]> {
  const res = await fetch(apiUrl(`/api/custom-fields?entity=${entity}`));
  const data = res.ok ? await res.json() : [];
  return Array.isArray(data) ? data : [];
}
async function createField(data: Record<string, unknown>) {
  const res = await fetch(apiUrl("/api/custom-fields"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { message?: string })?.message ?? "Erro ao criar campo",
    );
  }
  return res.json();
}
async function updateField(id: string, data: Record<string, unknown>) {
  const res = await fetch(apiUrl(`/api/custom-fields/${id}`), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error("Erro ao atualizar campo");
  return res.json();
}
async function deleteField(id: string) {
  const res = await fetch(apiUrl(`/api/custom-fields/${id}`), {
    method: "DELETE",
  });
  if (!res.ok) throw new Error("Erro ao excluir campo");
}

// ─── Shell ────────────────────────────────────────────────────────────────────

export default function CustomFieldsV2ClientPage() {
  return (
    <SettingsV2Shell
      back={SETTINGS_HUB_BACK}
      title="Campos"
      description="Configure os campos exibidos nos registros. Arraste pelo indicador para definir a ordem no painel lateral da Inbox."
      icon={<IconForms size={22} />}
    >
      <CustomFieldsPage />
    </SettingsV2Shell>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

function CustomFieldsPage() {
  const d4 = useUiD4Active();
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const slots = useSettingsHeaderSlots();

  const [activeEntity, setActiveEntity] = React.useState<EntityTab>("deal");
  const [mode, setMode] = React.useState<PageMode>("fields");
  const [search, setSearch] = React.useState("");
  const [visFilter, setVisFilter] = React.useState<"todos" | "inbox" | "deal">(
    "todos",
  );
  const [reqFilter, setReqFilter] = React.useState<"todos" | "sim">("todos");
  const [typeFilter, setTypeFilter] = React.useState<string>("todos");
  const [createOpen, setCreateOpen] = React.useState(false);
  const [editItem, setEditItem] = React.useState<CustomFieldItem | null>(null);

  const resetFilters = React.useCallback(() => {
    setSearch("");
    setVisFilter("todos");
    setReqFilter("todos");
    setTypeFilter("todos");
  }, []);

  const queryKey = React.useMemo(
    () => ["custom-fields", activeEntity] as const,
    [activeEntity],
  );

  const { data: fields = NO_FIELDS, isLoading, isFetching, isLoadingError, error, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchFields(activeEntity),
  });

  const [localOrder, setLocalOrder] = React.useState<string[]>([]);
  React.useEffect(() => {
    setLocalOrder(fields.map((f) => f.id));
  }, [fields]);

  const orderedFields = React.useMemo(() => {
    const map = Object.fromEntries(fields.map((f) => [f.id, f]));
    return localOrder.map((id) => map[id]).filter(Boolean);
  }, [fields, localOrder]);

  const filtered = React.useMemo(() => {
    const q = search.toLowerCase().trim();
    return orderedFields.filter((f) => {
      if (
        q &&
        !f.label.toLowerCase().includes(q) &&
        !f.name.toLowerCase().includes(q)
      )
        return false;
      if (visFilter === "inbox" && !f.showInInboxLeadPanel) return false;
      if (visFilter === "deal" && !f.showInDealPanel) return false;
      if (reqFilter === "sim" && !f.required) return false;
      if (typeFilter !== "todos" && f.type !== typeFilter) return false;
      return true;
    });
  }, [orderedFields, search, visFilter, reqFilter, typeFilter]);

  const inboxCount = fields.filter((f) => f.showInInboxLeadPanel).length;
  const dealCount = fields.filter((f) => f.showInDealPanel).length;
  const requiredCount = fields.filter((f) => f.required).length;

  const filterGroups = React.useMemo<SettingsFilterGroup[]>(
    () => [
      {
        key: "vis",
        label: "Exibição no painel",
        value: visFilter,
        onChange: (v) => setVisFilter(v as "todos" | "inbox" | "deal"),
        options: [
          { value: "todos", label: "Todos" },
          { value: "inbox", label: "Inbox", count: inboxCount },
          ...(activeEntity === "deal"
            ? [{ value: "deal", label: "Negócio", count: dealCount }]
            : []),
        ],
      },
      {
        key: "req",
        label: "Obrigatoriedade",
        value: reqFilter,
        onChange: (v) => setReqFilter(v as "todos" | "sim"),
        options: [
          { value: "todos", label: "Todos" },
          { value: "sim", label: "Só obrigatórios", count: requiredCount },
        ],
      },
      {
        key: "type",
        label: "Tipo de campo",
        value: typeFilter,
        onChange: setTypeFilter,
        options: [
          { value: "todos", label: "Todos" },
          ...TYPES.map((t) => ({
            value: t.value,
            label: t.label,
            count: fields.filter((f) => f.type === t.value).length,
          })),
        ],
      },
    ],
    [
      visFilter,
      reqFilter,
      typeFilter,
      activeEntity,
      inboxCount,
      dealCount,
      requiredCount,
      fields,
    ],
  );

  const deleteMutation = useMutation({
    mutationFn: deleteField,
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  const reorderMutation = useMutation({
    mutationFn: async ({
      id,
      inboxLeadPanelOrder,
    }: {
      id: string;
      inboxLeadPanelOrder: number;
    }) => updateField(id, { inboxLeadPanelOrder }),
  });

  function onDragEnd(result: DropResult) {
    if (!result.destination) return;
    const next = Array.from(localOrder);
    const [moved] = next.splice(result.source.index, 1);
    next.splice(result.destination.index, 0, moved);
    setLocalOrder(next);
    next.forEach((id, idx) =>
      reorderMutation.mutate({ id, inboxLeadPanelOrder: idx }),
    );
  }

  // D4 (protótipo): ↑ ↓ na linha, a mesma gravação do arraste.
  function moveField(index: number, delta: -1 | 1) {
    onDragEnd({
      source: { index, droppableId: "custom-fields-list-d4" },
      destination: { index: index + delta, droppableId: "custom-fields-list-d4" },
    } as DropResult);
  }

  // D4 (protótipo): Obrigatório e "onde aparece" mudam na própria linha (mesmo PUT do editar).
  const toggleMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Record<string, unknown> }) => updateField(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível salvar o campo."),
  });

  // D4: "no cartão" na linha vem da extensão de card (mesma lista da aba Extensão).
  const { data: cardExt } = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: fetchExtension,
    enabled: d4,
  });
  const cardIds = new Set((cardExt ?? []).map((f) => f.id));

  // D4: contagem de cada entidade no filtro do cartão (protótipo "Negócios 43 · Contatos 3").
  const otherEntity: EntityTab = activeEntity === "deal" ? "contact" : "deal";
  const { data: otherFields } = useQuery({
    queryKey: ["custom-fields", otherEntity] as const,
    queryFn: () => fetchFields(otherEntity),
    enabled: d4,
  });
  const entityCount = (e: EntityTab) =>
    e === activeEntity ? fields.length : otherFields?.length;

  // Header slots — busca com filtros (center) + pills + hamburger (actions).
  const filterBar = (
    <SettingsListFilterBar
      search={search}
      onSearch={setSearch}
      placeholder="Buscar campo…"
      ariaLabel="Buscar campo personalizado"
      icon={<IconSearch size={15} />}
      groups={filterGroups}
      popoverTitle="Filtrar campos"
      onClearAll={resetFilters}
    />
  );
  React.useEffect(() => {
    if (!slots) return;
    // Na nova interface a busca fica dentro do cartão, na linha do segmentado (decisão: o protótipo não tem busca).
    if (mode !== "fields" || d4) {
      slots.setCenter(null);
      return () => slots.setCenter(null);
    }
    slots.setCenter(
      <SettingsListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Buscar campo…"
        ariaLabel="Buscar campo personalizado"
        icon={<IconForms size={15} />}
        groups={filterGroups}
        popoverTitle="Filtrar campos"
        onClearAll={resetFilters}
      />,
    );
    return () => slots.setCenter(null);
  }, [slots, search, mode, filterGroups, resetFilters, d4]);

  React.useEffect(() => {
    if (!slots) return;
    // D4: entidade e ⋯ ficam dentro do cartão de cada tela (lista, grupos).
    if (d4) {
      slots.setActions(null);
      return;
    }
    slots.setActions(
      <div className="flex items-center gap-2">
        {d4 ? null : (
        <PageSegmentedControl
          items={[
            { value: "fields", label: "Campos" },
            { value: "groups", label: "Grupos" },
            { value: "extension", label: "Extensão" },
          ]}
          value={mode}
          onChange={(v) => setMode(v as PageMode)}
          size="compact"
          aria-label="Modo de exibição"
        />
        )}
        {mode !== "extension" && !(d4 && mode === "fields") ? (
          <PageSegmentedControl
            items={[
              { value: "deal", label: "Negócio" },
              { value: "contact", label: "Contato" },
            ]}
            value={activeEntity}
            onChange={(v) => {
              setActiveEntity(v as EntityTab);
              resetFilters();
            }}
            size="compact"
            aria-label="Entidade dos campos"
          />
        ) : null}
        {d4 && mode === "fields" ? null : (
        <PageActionsMenu
          aria-label="Ações de campos personalizados"
          items={[
            {
              icon: <IconPlus size={16} />,
              label: "Novo campo",
              onClick: () => setCreateOpen(true),
              primary: true,
            },
            {
              icon: <IconStack2 size={16} />,
              label: mode === "groups" ? "Ver campos" : "Organizar grupos",
              onClick: () => setMode(mode === "groups" ? "fields" : "groups"),
              divider: true,
            },
          ]}
        />
        )}
      </div>,
    );
    return () => slots.setActions(null);
  }, [slots, activeEntity, mode, resetFilters, d4]);

  // D4 (regra "parte do protótipo"): Grupos e Extensão do cartão são só do CRM,
  // então saem de cima do cartão de Campos e entram pelo ⋯ dele. Cada um abre
  // a sua tela, com "Campos" para voltar.
  const fieldDialogs = (
    <>
      <FieldFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        mode="create"
        defaultEntity={activeEntity}
        onSaved={() => {
          queryClient.invalidateQueries({ queryKey });
          setCreateOpen(false);
        }}
      />
      {editItem && (
        <FieldFormDialog
          open={!!editItem}
          onOpenChange={(o) => {
            if (!o) setEditItem(null);
          }}
          mode="edit"
          initial={editItem}
          onSaved={() => {
            queryClient.invalidateQueries({ queryKey });
            setEditItem(null);
          }}
        />
      )}
    </>
  );

  // D4: o mesmo segmentado de entidade da lista, usado também em Grupos.
  const entitySeg = (
    <D4CfgSeg
      label="Entidade"
      value={activeEntity as EntityTab | "company"}
      onChange={(v) => {
        if (v === "company") return;
        setActiveEntity(v);
        resetFilters();
      }}
      items={[
        { value: "deal", label: "Negócios", icon: <IconBriefcase aria-hidden />, count: entityCount("deal") },
        { value: "contact", label: "Contatos", icon: <IconUsers aria-hidden />, count: entityCount("contact") },
        {
          value: "company",
          label: "Empresas",
          icon: <IconBuilding aria-hidden />,
          disabled: true,
          title: pendingTitle("ainda não dá para personalizar os dados de empresas."),
        },
      ]}
    />
  );

  // D4 (regra "parte do protótipo"): Grupos e Extensão do cartão são só do CRM
  // e entram pelo ⋯ do cartão de Campos; dentro do cartão, "Campos" volta.
  const backBtn = (
    <button type="button" className="d4-btn d4-j2-back" onClick={() => setMode("fields")}>
      <IconArrowLeft aria-hidden />
      Campos
    </button>
  );

  if (mode === "groups") {
    return d4 ? (
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3.5">
        <CustomFieldGroupsManager
          entity={activeEntity}
          toolbar={
            <D4CfgToolbar>
              {backBtn}
              {entitySeg}
            </D4CfgToolbar>
          }
          actions={
            <D4Menu
              label="Mais ações de grupos"
              tip
              menuLabel="Ações de grupos"
              icon={IconDots}
              align="end"
              items={[{ label: "Novo campo", icon: IconPlus, onSelect: () => setCreateOpen(true) }]}
            />
          }
        />
        {fieldDialogs}
      </div>
    ) : (
      <CustomFieldGroupsManager entity={activeEntity} />
    );
  }

  if (mode === "extension") {
    return d4 ? (
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3.5">
        <CardExtensionManager toolbar={<D4CfgToolbar>{backBtn}</D4CfgToolbar>} />
      </div>
    ) : (
      <CardExtensionManager />
    );
  }

  const askDelete = async (field: CustomFieldItem) => {
    const ok = await confirm({
      title: d4 ? `Excluir o campo ${field.label}?` : "Excluir campo",
      description: d4
        ? "Todos os valores preenchidos neste campo serão perdidos. Esta ação não pode ser desfeita."
        : `Excluir o campo "${field.label}"? Todos os valores serão perdidos.`,
      confirmLabel: "Excluir",
      variant: "destructive",
    });
    if (ok) deleteMutation.mutate(field.id);
  };

  if (d4) {
    // Nova interface (protótipo d4-s2.js fieldsHtml): cartão com a lista na
    // ordem em que os campos aparecem, arrastável; cada campo com o ícone do
    // tipo, nome, tipo e identificador, onde aparece e as ações. Os KPIs
    // viram a linha de contexto (o filtro do cabeçalho filtra por eles).
    const entityName = activeEntity === "deal" ? "Negócio" : "Contato";
    const newBtn = (
      <button type="button" className="d4-btn d4-btn-primary" onClick={() => setCreateOpen(true)}>
        <IconPlus aria-hidden />
        Novo campo
      </button>
    );
    const filtering = filtered.length !== fields.length;
    return (
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3.5">
        <D4SettingsCard
          icon={IconForms}
          title="Campos personalizados"
          meta="Aparecem na ficha, nos filtros e na importação, nesta ordem"
          actions={
            <>
              <D4CfgRefresh label="Campos personalizados" onClick={() => void refetch()} busy={isFetching} />
              <D4Menu
                label="Mais ações de campos"
                tip
                menuLabel="Ações de campos"
                icon={IconDots}
                align="end"
                items={[
                  {
                    label: "Organizar grupos",
                    description: "Grupos de campos na ficha",
                    icon: IconStack2,
                    onSelect: () => setMode("groups"),
                  },
                  {
                    label: "Extensão do cartão",
                    description: "Campos que aparecem no cartão",
                    icon: IconLayoutList,
                    onSelect: () => setMode("extension"),
                  },
                ]}
              />
              {newBtn}
            </>
          }
        >
          <D4CfgToolbar className="d4-j2-cftools">
            {entitySeg}
            <span className="d4-j2-spacer" />
            <div className="d4-j2-cfsearch">{filterBar}</div>
          </D4CfgToolbar>
          {isLoading ? (
            <D4State kind="loading" icon={IconForms} title="Carregando campos" headingLevel={3} />
          ) : isLoadingError ? (
            <D4LoadError error={error} onRetry={() => void refetch()} />
          ) : filtered.length === 0 ? (
            <D4State
              icon={IconForms}
              title={fields.length === 0 ? `Nenhum campo em ${entityName}` : "Nenhum campo encontrado"}
              text={
                fields.length === 0
                  ? "Crie campos para guardar o que é específico do seu negócio, como segmento, número de filiais ou data de renovação."
                  : "Confira a busca ou limpe os filtros."
              }
              headingLevel={3}
              actions={
                fields.length === 0 ? (
                  newBtn
                ) : (
                  <button type="button" className="d4-btn" onClick={resetFilters}>
                    Limpar filtros
                  </button>
                )
              }
            />
          ) : (
            <>
              <DragDropContext onDragEnd={onDragEnd}>
                <Droppable droppableId="custom-fields-list-d4" isDropDisabled={filtering}>
                  {(provided) => (
                    <ol
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className="d4-sfields"
                      aria-label={`Campos de ${entityName.toLowerCase()}, na ordem em que aparecem`}
                    >
                      {filtered.map((field, index) => {
                        const typeLabel = D4_TYPE_LABEL[field.type] ?? field.type;
                        const opts =
                          (field.type === "SELECT" || field.type === "MULTI_SELECT") && field.options?.length
                            ? ` · ${field.options.length} ${field.options.length === 1 ? "opção" : "opções"}`
                            : "";
                        const onCard = cardIds.has(field.id);
                        const showVis = field.entity === "deal" || field.entity === "contact";
                        return (
                          <Draggable key={field.id} draggableId={field.id} index={index} isDragDisabled={filtering}>
                            {(drag, snapshot) => (
                              <li
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                                style={d4DragStyle(drag.draggableProps.style)}
                                className="d4-sfield d4-j2-field"
                                data-d4-dragging={snapshot.isDragging ? "" : undefined}
                                tabIndex={0}
                                aria-label={`${field.label}, posição ${index + 1} de ${filtered.length}.${filtering ? "" : " Alt e seta para cima ou para baixo muda a ordem."}`}
                                onKeyDown={(e) => {
                                  // Protótipo: Alt + ↑ ↓ com a linha em foco (a mesma gravação do arraste).
                                  if (e.target !== e.currentTarget || !e.altKey || filtering) return;
                                  if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
                                  e.preventDefault();
                                  const delta = e.key === "ArrowUp" ? -1 : 1;
                                  if (index + delta < 0 || index + delta >= filtered.length) return;
                                  moveField(index, delta);
                                }}
                              >
                                <span
                                  {...drag.dragHandleProps}
                                  className="d4-sfield-grip"
                                  title={filtering ? "Limpe a busca e os filtros para reordenar" : "Arraste para reordenar"}
                                  aria-label={`Reordenar ${field.label}`}
                                >
                                  <IconGripVertical aria-hidden />
                                </span>
                                <span className="d4-scard-ic" aria-hidden>
                                  {D4_TYPE_ICONS[field.type] ?? <IconForms />}
                                </span>
                                <span className="d4-sfield-t d4-j2-field-t">
                                  <span className="d4-j2-fname">{field.label}</span>
                                  <span className="d4-meta" title={`Identificador: ${field.name}`}>
                                    {typeLabel}
                                    {opts}
                                    {onCard ? " · no cartão" : ""}
                                  </span>
                                  {showVis ? (
                                    <span className="d4-sfield-vis" role="group" aria-label={`Onde ${field.label} aparece`}>
                                      {(
                                        [
                                          ["showInInboxLeadPanel", "Inbox", "painel lateral da Inbox", !!field.showInInboxLeadPanel],
                                          ...(field.entity === "deal"
                                            ? ([["showInDealPanel", "Negócio", "painel e página do negócio", !!field.showInDealPanel]] as const)
                                            : []),
                                        ] as const
                                      ).map(([key, name, where, on]) => (
                                        <button
                                          key={key}
                                          type="button"
                                          className="d4-j2-vis-b"
                                          aria-pressed={on}
                                          aria-label={`Mostrar ${field.label} no ${where}`}
                                          title={`${where.charAt(0).toUpperCase()}${where.slice(1)}: ${on ? "visível" : "oculto"}`}
                                          disabled={toggleMutation.isPending}
                                          onClick={() => toggleMutation.mutate({ id: field.id, data: { [key]: !on } })}
                                        >
                                          {on ? <IconEye aria-hidden /> : <IconEyeOff aria-hidden />}
                                          <span>{name}</span>
                                        </button>
                                      ))}
                                    </span>
                                  ) : null}
                                </span>
                                <label className="d4-j2-req">
                                  <D4Switch
                                    checked={field.required}
                                    aria-label={`${field.label}: obrigatório`}
                                    disabled={toggleMutation.isPending}
                                    onCheckedChange={(v) => toggleMutation.mutate({ id: field.id, data: { required: v } })}
                                  />
                                  <span aria-hidden>Obrigatório</span>
                                </label>
                                <span className="d4-stbl-act d4-j2-item-act">
                                  <D4Tip>
                                    <button
                                      type="button"
                                      className="d4-btn"
                                      data-variant="icon"
                                      aria-label={`Mover ${field.label} para cima`}
                                      title={filtering ? "Limpe a busca e os filtros para reordenar" : "Mover para cima"}
                                      disabled={filtering || index === 0}
                                      onClick={() => moveField(index, -1)}
                                    >
                                      <IconChevronUp aria-hidden />
                                    </button>
                                  </D4Tip>
                                  <D4Tip>
                                    <button
                                      type="button"
                                      className="d4-btn"
                                      data-variant="icon"
                                      aria-label={`Mover ${field.label} para baixo`}
                                      title={filtering ? "Limpe a busca e os filtros para reordenar" : "Mover para baixo"}
                                      disabled={filtering || index === filtered.length - 1}
                                      onClick={() => moveField(index, 1)}
                                    >
                                      <IconChevronDown aria-hidden />
                                    </button>
                                  </D4Tip>
                                  <D4Tip>
                                    <button
                                      type="button"
                                      className="d4-btn"
                                      data-variant="icon"
                                      aria-label={`Editar campo ${field.label}`}
                                      title="Editar"
                                      onClick={() => setEditItem(field)}
                                    >
                                      <IconPencil aria-hidden />
                                    </button>
                                  </D4Tip>
                                  <D4Tip>
                                    <button
                                      type="button"
                                      className="d4-btn"
                                      data-variant="icon"
                                      aria-label={`Excluir campo ${field.label}`}
                                      title="Excluir"
                                      onClick={() => void askDelete(field)}
                                    >
                                      <IconTrash aria-hidden />
                                    </button>
                                  </D4Tip>
                                </span>
                              </li>
                            )}
                          </Draggable>
                        );
                      })}
                      {provided.placeholder}
                    </ol>
                  )}
                </Droppable>
              </DragDropContext>
              <p className="d4-meta d4-j2-kbd-hint">
                {filtering ? (
                  "Com busca ou filtro ativo a ordem não muda. Limpe-os para arrastar."
                ) : (
                  <>
                    <IconKeyboard aria-hidden />
                    Arraste pela alça ou use <kbd className="d4-j2-kbd">Alt</kbd> + <kbd className="d4-j2-kbd">↑</kbd>{" "}
                    <kbd className="d4-j2-kbd">↓</kbd> com o campo em foco.
                  </>
                )}
              </p>
            </>
          )}
        </D4SettingsCard>
        {fieldDialogs}
      </div>
    );
  }

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3.5">
      {isLoading ? (
        <AppLoading variant="inline" className="min-h-0 flex-1" />
      ) : (
      <>
      {/* Mini-dash KPI */}
      <KpiStrip
        aria-label="Indicadores de campos"
        gridClassName="grid grid-cols-2 gap-2.5 sm:gap-3.5 lg:grid-cols-4"
      >
        <KpiCard
          label="Total"
          value={fields.length.toLocaleString("pt-BR")}
          icon={<IconForms size={20} stroke={2.2} />}
          tone="brand"
          active={visFilter === "todos" && reqFilter === "todos"}
          onClick={() => {
            setVisFilter("todos");
            setReqFilter("todos");
          }}
        />
        <KpiCard
          label="No painel Inbox"
          value={inboxCount.toLocaleString("pt-BR")}
          icon={<IconEye size={20} stroke={2.2} />}
          tone="success"
          active={visFilter === "inbox"}
          onClick={() =>
            setVisFilter((v) => (v === "inbox" ? "todos" : "inbox"))
          }
        />
        {activeEntity === "deal" && (
          <KpiCard
            label="No painel Negócio"
            value={dealCount.toLocaleString("pt-BR")}
            icon={<IconEye size={20} stroke={2.2} />}
            tone="violet"
            active={visFilter === "deal"}
            onClick={() =>
              setVisFilter((v) => (v === "deal" ? "todos" : "deal"))
            }
          />
        )}
        <KpiCard
          label="Obrigatórios"
          value={requiredCount.toLocaleString("pt-BR")}
          icon={<IconAsterisk size={20} stroke={2.2} />}
          tone="warning"
          active={reqFilter === "sim"}
          onClick={() =>
            setReqFilter((v) => (v === "sim" ? "todos" : "sim"))
          }
        />
      </KpiStrip>

      {/* Lista */}
      {filtered.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-[var(--radius-xl)] border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--glass-bg-strong)]">
            <IconLayoutList
              size={22}
              className="text-[var(--text-muted)] opacity-50"
            />
          </div>
          <div>
            <p className="font-display text-[14px] font-semibold text-[var(--text-primary)]">
              {fields.length === 0
                ? "Nenhum campo personalizado criado"
                : "Nenhum campo encontrado"}
            </p>
            <p className="mt-1 font-body text-[12.5px] text-[var(--text-muted)]">
              {fields.length === 0
                ? "Crie campos para enriquecer seus registros."
                : "Tente um termo diferente."}
            </p>
          </div>
          {fields.length === 0 && (
            <ButtonGlass
              variant="primary"
              size="sm"
              onClick={() => setCreateOpen(true)}
              className="mt-1 gap-1.5"
            >
              <IconPlus size={13} /> Criar campo
            </ButtonGlass>
          )}
        </div>
      ) : (
        <MobileTableScroll minWidth={780}>
            {/* Header de colunas — padrão Contatos */}
            <div
              className={listTableHeadRowClass(
                cn(
                  "grid gap-3 border border-transparent px-4 py-2",
                  CF_COLS,
                ),
              )}
            >
              <span />
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--text-muted)]">
                Campo
              </span>
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--text-muted)]">
                Slug
              </span>
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--text-muted)]">
                Tipo
              </span>
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.05em] text-emerald-600">
                Inbox
              </span>
              <span className="font-display text-[11px] font-bold uppercase tracking-[0.05em] text-violet-600">
                Negócio
              </span>
              <span className="text-right font-display text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--text-muted)]">
                Ações
              </span>
            </div>

            {/* Linhas em cards com DnD */}
            <DragDropContext onDragEnd={onDragEnd}>
              <Droppable droppableId="custom-fields-list">
                {(provided) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className="flex flex-col gap-2"
                  >
                    {filtered.map((field, index) => (
                      <Draggable
                        key={field.id}
                        draggableId={field.id}
                        index={index}
                      >
                        {(drag, snapshot) => (
                          <div
                            ref={drag.innerRef}
                            {...drag.draggableProps}
                            className={cn(
                              "group grid items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-4 py-3 shadow-[var(--glass-shadow-sm)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:shadow-[var(--glass-shadow)]",
                              CF_COLS,
                              snapshot.isDragging &&
                                "border-[var(--brand-primary)]/40 bg-[var(--color-primary-soft)] shadow-[var(--glass-shadow)]",
                            )}
                          >
                            {/* Drag handle */}
                            <div
                              {...drag.dragHandleProps}
                              className="cursor-grab text-[var(--text-muted)]/40 transition-colors hover:text-[var(--text-muted)] active:cursor-grabbing"
                              title="Arrastar para reordenar"
                            >
                              <IconGripVertical size={14} />
                            </div>

                            {/* Campo */}
                            <div className="flex min-w-0 items-center gap-2.5">
                              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
                                {TYPE_ICONS[field.type] ?? (
                                  <IconLetterT size={13} strokeWidth={2.5} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate font-display text-[13.5px] font-semibold text-[var(--text-primary)]">
                                    {field.label}
                                  </span>
                                  {field.required && (
                                    <span className="shrink-0 rounded-[4px] bg-red-50 px-1.5 py-0.5 font-display text-[10px] font-bold uppercase tracking-wide text-red-500">
                                      Obrigatório
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Slug */}
                            <span className="inline-block max-w-full truncate rounded-[4px] bg-[var(--glass-bg-strong)] px-1.5 py-0.5 font-mono text-[11.5px] text-[var(--text-muted)]">
                              {field.name}
                            </span>

                            {/* Tipo */}
                            <span className="truncate font-display text-[13px] text-[var(--text-secondary)]">
                              {TYPES.find((t) => t.value === field.type)
                                ?.label ?? field.type}
                            </span>

                            {/* Inbox */}
                            <div>
                              {(field.entity === "contact" ||
                                field.entity === "deal") && (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-display text-[11px] font-semibold",
                                    field.showInInboxLeadPanel
                                      ? "bg-emerald-100 text-emerald-700"
                                      : "bg-[var(--glass-bg-strong)] text-[var(--text-muted)]",
                                  )}
                                >
                                  {field.showInInboxLeadPanel ? (
                                    <IconEye size={11} />
                                  ) : (
                                    <IconEyeOff size={11} />
                                  )}
                                  {field.showInInboxLeadPanel ? "Sim" : "Não"}
                                </span>
                              )}
                            </div>

                            {/* Negócio */}
                            <div>
                              {field.entity === "deal" && (
                                <span
                                  className={cn(
                                    "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-display text-[11px] font-semibold",
                                    field.showInDealPanel
                                      ? "bg-violet-100 text-violet-700"
                                      : "bg-[var(--glass-bg-strong)] text-[var(--text-muted)]",
                                  )}
                                >
                                  {field.showInDealPanel ? (
                                    <IconEye size={11} />
                                  ) : (
                                    <IconEyeOff size={11} />
                                  )}
                                  {field.showInDealPanel ? "Sim" : "Não"}
                                </span>
                              )}
                            </div>

                            {/* Ações — sempre visíveis no mobile (sem hover);
                                no desktop só aparecem no hover da linha. */}
                            <div className="flex items-center justify-end gap-0.5 opacity-100 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                              <button
                                type="button"
                                onClick={() => setEditItem(field)}
                                className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-strong)] hover:text-[var(--text-primary)]"
                                title="Editar"
                                aria-label={`Editar ${field.label}`}
                              >
                                <IconPencil size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const ok = await confirm({
                                    title: "Excluir campo",
                                    description: `Excluir o campo "${field.label}"? Todos os valores serão perdidos.`,
                                    confirmLabel: "Excluir",
                                    variant: "destructive",
                                  });
                                  if (ok) deleteMutation.mutate(field.id);
                                }}
                                className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-red-50 hover:text-red-500"
                                title="Excluir"
                                aria-label={`Excluir ${field.label}`}
                              >
                                <IconTrash size={13} />
                              </button>
                            </div>
                          </div>
                        )}
                      </Draggable>
                    ))}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </DragDropContext>
        </MobileTableScroll>
      )}
      </>
      )}

      {/* Modais */}
      {fieldDialogs}
    </div>
  );
}

// ─── Extensão de card ──────────────────────────────────────────────────────────

type ExtensionField = {
  id: string;
  label: string;
  entity: string;
  type: string;
  options: string[];
};

const TYPE_LABEL: Record<string, string> = Object.fromEntries(
  TYPES.map((item) => [item.value, item.label]),
);

async function fetchExtension(): Promise<ExtensionField[]> {
  const res = await fetch(apiUrl("/api/custom-fields/card-extension"));
  const data = res.ok ? await res.json() : [];
  return Array.isArray(data) ? data : [];
}

async function saveExtension(fieldIds: string[]): Promise<ExtensionField[]> {
  const res = await fetch(apiUrl("/api/custom-fields/card-extension"), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fieldIds }),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error((body as { message?: string })?.message ?? "Erro ao salvar a extensão");
  }
  const data = await res.json();
  return Array.isArray(data) ? data : [];
}

function CardExtensionManager({ toolbar }: { toolbar?: React.ReactNode } = {}) {
  const d4 = useUiD4Active();
  const queryClient = useQueryClient();
  const { data: selected = [], isLoading: loadingSelected } = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: fetchExtension,
  });
  const { data: dealFields = [], isLoading: loadingDeal } = useQuery({
    queryKey: ["custom-fields", "deal"],
    queryFn: () => fetchFields("deal"),
  });
  const { data: contactFields = [], isLoading: loadingContact } = useQuery({
    queryKey: ["custom-fields", "contact"],
    queryFn: () => fetchFields("contact"),
  });

  const catalog = React.useMemo(() => {
    const rows = [...dealFields, ...contactFields].filter(
      (field) => field.entity === "deal" || field.entity === "contact",
    );
    rows.sort((a, b) => a.label.localeCompare(b.label, "pt-BR"));
    return rows;
  }, [dealFields, contactFields]);

  const selectedIds = selected.map((field) => field.id);
  const selectedSet = new Set(selectedIds);
  const rest = catalog.filter((field) => !selectedSet.has(field.id));

  const save = useMutation({
    mutationFn: saveExtension,
    onSuccess: (fields) => {
      queryClient.setQueryData(["custom-fields-card-extension"], fields);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  function toggle(id: string) {
    if (save.isPending) return;
    const next = selectedSet.has(id)
      ? selectedIds.filter((item) => item !== id)
      : [...selectedIds, id];
    save.mutate(next);
  }

  function onDragEnd(result: DropResult) {
    if (!result.destination || result.destination.index === result.source.index) return;
    const next = Array.from(selectedIds);
    const [moved] = next.splice(result.source.index, 1);
    if (!moved) return;
    next.splice(result.destination.index, 0, moved);
    save.mutate(next);
  }

  if (d4) {
    // Nova interface: o mesmo item de lista dos campos; os marcados ficam no
    // topo, na ordem do segundo card, e arrastam; os demais logo abaixo.
    const loading = loadingSelected || loadingDeal || loadingContact;
    const item = (field: ExtensionField, on: boolean) => (
      <>
        <button
          type="button"
          className="d4-scheck"
          aria-pressed={on}
          aria-label={on ? `Tirar ${field.label} da extensão` : `Incluir ${field.label} na extensão`}
          disabled={save.isPending}
          onClick={() => toggle(field.id)}
        >
          {on ? <IconCheck aria-hidden /> : null}
        </button>
        <span className="d4-sfield-t">
          <span className="d4-j2-fname">{field.label}</span>
          <span className="d4-meta">{D4_TYPE_LABEL[field.type] ?? TYPE_LABEL[field.type] ?? field.type}</span>
        </span>
        <D4Badge tone={field.entity === "deal" ? "info" : "neutral"}>
          {field.entity === "deal" ? "Negócio" : "Contato"}
        </D4Badge>
      </>
    );
    return (
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3.5">
        <D4SettingsCard
          icon={IconStack2}
          title="Extensão do cartão"
          meta="Marque campos que já existem. Eles aparecem num segundo card na conversa do negócio, nesta ordem. O que for preenchido ali fica só nesse card, separado do card de cima."
        >
          {toolbar}
          {loading ? (
            <D4State kind="loading" icon={IconStack2} title="Carregando campos" headingLevel={3} />
          ) : catalog.length === 0 ? (
            <D4State icon={IconStack2} title="Nenhum campo cadastrado" text="Crie campos em Campos para escolher os que vão para o segundo card." headingLevel={3} />
          ) : (
            <>
              {selected.length ? (
                <DragDropContext onDragEnd={onDragEnd}>
                  <Droppable droppableId="card-extension-d4">
                    {(provided) => (
                      <ol
                        ref={provided.innerRef}
                        {...provided.droppableProps}
                        className="d4-sfields"
                        aria-label="Campos no segundo card, na ordem em que aparecem"
                      >
                        {selected.map((field, index) => (
                          <Draggable key={field.id} draggableId={field.id} index={index}>
                            {(drag, snapshot) => (
                              <li
                                ref={drag.innerRef}
                                {...drag.draggableProps}
                                style={d4DragStyle(drag.draggableProps.style)}
                                className="d4-sfield"
                                data-d4-dragging={snapshot.isDragging ? "" : undefined}
                              >
                                <span {...drag.dragHandleProps} className="d4-sfield-grip" aria-label={`Reordenar ${field.label}`}>
                                  <IconGripVertical aria-hidden />
                                </span>
                                {item(field, true)}
                              </li>
                            )}
                          </Draggable>
                        ))}
                        {provided.placeholder}
                      </ol>
                    )}
                  </Droppable>
                </DragDropContext>
              ) : (
                <p className="d4-meta">Nenhum campo marcado: o segundo card não aparece.</p>
              )}
              {rest.length ? (
                <ul className="d4-sfields" aria-label="Outros campos">
                  {rest.map((field) => (
                    <li key={field.id} className="d4-sfield" data-d4-quiet="">
                      <span className="d4-sfield-grip" aria-hidden />
                      {item(field, false)}
                    </li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
        </D4SettingsCard>
      </div>
    );
  }

  if (loadingSelected || loadingDeal || loadingContact) {
    return <AppLoading variant="inline" className="min-h-0 flex-1" />;
  }

  return (
    <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3">
      <p className="text-[13px] text-[var(--text-muted)]">
        Marque campos que já existem. Eles aparecem num segundo card na conversa do negócio, nesta ordem. O que for preenchido ali fica só nesse card, separado do card de cima.
      </p>
      <DragDropContext onDragEnd={onDragEnd}>
        <Droppable droppableId="card-extension">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps} className="flex flex-col gap-1.5">
              {selected.map((field, index) => (
                <Draggable key={field.id} draggableId={field.id} index={index}>
                  {(drag) => (
                    <div
                      ref={drag.innerRef}
                      {...drag.draggableProps}
                      className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--glass-border-subtle)] bg-white px-3 py-2"
                    >
                      <span
                        {...drag.dragHandleProps}
                        className="cursor-grab text-[var(--text-muted)]"
                        aria-label={`Arrastar ${field.label}`}
                      >
                        <IconGripVertical size={16} />
                      </span>
                      <button
                        type="button"
                        onClick={() => toggle(field.id)}
                        aria-pressed
                        aria-label={`Tirar ${field.label} da extensão`}
                        className="flex size-5 items-center justify-center rounded border border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white"
                      >
                        <IconCheck size={12} />
                      </button>
                      <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--text-primary)]">
                        {field.label}
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        {TYPE_LABEL[field.type] ?? field.type}
                      </span>
                      <span
                        className={cn(
                          "rounded-full px-1.5 py-px text-[10px] font-semibold",
                          field.entity === "deal"
                            ? "bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]"
                            : "bg-orange-500/15 text-orange-600",
                        )}
                      >
                        {field.entity === "deal" ? "Negócio" : "Contato"}
                      </span>
                    </div>
                  )}
                </Draggable>
              ))}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
      {rest.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          {rest.map((field) => (
            <div
              key={field.id}
              className="flex items-center gap-2 rounded-[var(--radius-lg)] border border-transparent px-3 py-2 hover:bg-[var(--glass-bg-overlay)]"
            >
              <span className="size-4" />
              <button
                type="button"
                onClick={() => toggle(field.id)}
                aria-pressed={false}
                aria-label={`Incluir ${field.label} na extensão`}
                className="flex size-5 items-center justify-center rounded border border-[var(--glass-border)] bg-white"
              />
              <span className="min-w-0 flex-1 truncate text-[13px] text-[var(--text-secondary)]">
                {field.label}
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                {TYPE_LABEL[field.type] ?? field.type}
              </span>
              <span
                className={cn(
                  "rounded-full px-1.5 py-px text-[10px] font-semibold",
                  field.entity === "deal"
                    ? "bg-[var(--brand-primary)]/15 text-[var(--brand-primary)]"
                    : "bg-orange-500/15 text-orange-600",
                )}
              >
                {field.entity === "deal" ? "Negócio" : "Contato"}
              </span>
            </div>
          ))}
        </div>
      ) : null}
      {catalog.length === 0 ? (
        <p className="text-[13px] text-[var(--text-muted)]">Nenhum campo cadastrado.</p>
      ) : null}
    </div>
  );
}

// ─── Grupos de campos (organização para o agente) ──────────────────────────────

/** Extrai os grupos (custom_fields_group) de uma entidade a partir de um layout. */
function pickGroups(sections: SectionConfig[], entity: FieldConfigEntity) {
  return sections.filter(
    (s) => s.kind === "custom_fields_group" && s.entity === entity,
  );
}

const genGroupId = (entity: string) =>
  `cfg_${entity}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

/**
 * Editor unificado de grupos: o gestor organiza os campos personalizados em
 * grupos e o resultado vale para os dois painéis laterais (Inbox e Negócio).
 * Persiste no escopo "admin" (padrão para os agentes) em ambos os contextos.
 */
function CustomFieldGroupsManager({
  entity,
  toolbar,
  actions,
}: {
  entity: FieldConfigEntity;
  toolbar?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  const d4 = useUiD4Active();
  const deal = useFieldLayout("deal_panel_v2");
  const inbox = useFieldLayout("inbox_lead_v2");

  const { data: allFields = [] } = useQuery({
    queryKey: ["custom-fields", entity],
    queryFn: () => fetchFields(entity),
  });

  // Base canônica: prioriza o que já existe no painel do Negócio; se vazio,
  // usa o da Inbox. A partir do primeiro salvamento os dois ficam idênticos.
  const initialGroups = React.useMemo(() => {
    const fromDeal = pickGroups(deal.adminSections, entity);
    return fromDeal.length > 0 ? fromDeal : pickGroups(inbox.adminSections, entity);
  }, [deal.adminSections, inbox.adminSections, entity]);

  const [draft, setDraft] = React.useState<SectionConfig[] | null>(null);
  const [newName, setNewName] = React.useState("");
  const working = draft ?? initialGroups;
  const dirty = draft !== null;

  // Ao trocar de entidade, descarta rascunho não salvo.
  React.useEffect(() => {
    setDraft(null);
    setNewName("");
  }, [entity]);

  const fieldsById = React.useMemo(
    () => new Map(allFields.map((f) => [f.id, f] as const)),
    [allFields],
  );
  const assigned = React.useMemo(
    () => new Set(working.flatMap((g) => g.fields.map((f) => f.id))),
    [working],
  );
  const orphans = React.useMemo(
    () => allFields.filter((f) => !assigned.has(f.id)),
    [allFields, assigned],
  );

  const addGroup = () => {
    const label = newName.trim();
    if (!label) return;
    setDraft([
      ...working,
      {
        id: genGroupId(entity),
        label,
        kind: "custom_fields_group",
        entity,
        fields: [],
        collapsedDefault: false,
      },
    ]);
    setNewName("");
  };
  const renameGroup = (id: string, label: string) =>
    setDraft(working.map((g) => (g.id === id ? { ...g, label } : g)));
  const deleteGroup = (id: string) =>
    setDraft(working.filter((g) => g.id !== id));
  const assignField = (groupId: string, field: CustomFieldItem) =>
    setDraft(
      working.map((g) => {
        if (g.id === groupId) {
          if (g.fields.some((f) => f.id === field.id)) return g;
          return { ...g, fields: [...g.fields, { id: field.id, label: field.label }] };
        }
        // 1 campo por grupo (mesma entidade): remove dos demais.
        return { ...g, fields: g.fields.filter((f) => f.id !== field.id) };
      }),
    );
  const removeField = (groupId: string, fieldId: string) =>
    setDraft(
      working.map((g) =>
        g.id === groupId
          ? { ...g, fields: g.fields.filter((f) => f.id !== fieldId) }
          : g,
      ),
    );

  const save = () => {
    for (const ctx of [deal, inbox] as const) {
      const merged = [
        ...ctx.adminSections.filter(
          (s) => !(s.kind === "custom_fields_group" && s.entity === entity),
        ),
        ...working,
      ];
      ctx.saveAdmin(merged);
    }
    setDraft(null);
    toast.success("Grupos salvos");
  };

  const saving = deal.saveAdminPending || inbox.saveAdminPending;
  const entityLabel = entity === "deal" ? "Negócio" : "Contato";

  if (d4) {
    // Nova interface: um cartão com a explicação e as contagens na linha de
    // contexto; os cartões de grupo ganham o visual da D4 pelo data-d4-part.
    return (
      <div className="flex w-full min-w-0 flex-col gap-3.5">
        <D4SettingsCard
          icon={IconStack2}
          title={`Grupos de campos de ${entityLabel.toLowerCase()}`}
          meta={`${working.length} ${working.length === 1 ? "grupo" : "grupos"} · ${assigned.size} ${assigned.size === 1 ? "campo agrupado" : "campos agrupados"} · ${orphans.length} sem grupo. Os grupos aparecem nos painéis laterais da Inbox e do Negócio para todos os agentes; cada campo fica em um grupo só.`}
          actions={actions}
        >
          {toolbar}
          <div className="d4-sgroups">
            {working.map((g) => (
              <GroupCardRow
                key={g.id}
                group={g}
                fieldsById={fieldsById}
                orphans={orphans}
                onRename={(label) => renameGroup(g.id, label)}
                onDelete={() => deleteGroup(g.id)}
                onAssign={(field) => assignField(g.id, field)}
                onRemoveField={(fieldId) => removeField(g.id, fieldId)}
              />
            ))}
          </div>
          {orphans.length > 0 ? (
            <div className="d4-sorphans">
              <p className="d4-meta">Sem grupo ({orphans.length})</p>
              <span className="d4-stag">
                {orphans.map((f) => (
                  <D4Badge key={f.id}>{f.label}</D4Badge>
                ))}
              </span>
            </div>
          ) : null}
          <div className="d4-snew">
            <label className="d4-sr" htmlFor="d4-new-group">Nome do novo grupo</label>
            <input
              id="d4-new-group"
              className="d4-sinput"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addGroup();
                }
              }}
              placeholder="Nome do novo grupo (ex.: Documentos)"
              autoComplete="off"
            />
            <button type="button" className="d4-btn" onClick={addGroup} disabled={!newName.trim()}>
              <IconPlus aria-hidden />
              Grupo
            </button>
          </div>
        </D4SettingsCard>
        {dirty ? (
          <div className="d4-ssave" role="status">
            <span>Alterações não salvas</span>
            <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setDraft(null)} disabled={saving}>
              Cancelar
            </button>
            <button type="button" className="d4-btn d4-btn-primary" onClick={save} disabled={saving}>
              {saving ? <IconLoader2 aria-hidden className="animate-spin" /> : <IconCheck aria-hidden />}
              Salvar grupos
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3.5">
      {/* Mini-dash KPI */}
      <section
        className="grid shrink-0 grid-cols-3 gap-2.5 sm:gap-3.5"
        aria-label="Indicadores de grupos"
      >
        <KpiCard
          label="Grupos"
          value={working.length.toLocaleString("pt-BR")}
          icon={<IconStack2 size={20} stroke={2.2} />}
          tone="brand"
        />
        <KpiCard
          label="Campos agrupados"
          value={assigned.size.toLocaleString("pt-BR")}
          icon={<IconForms size={20} stroke={2.2} />}
          tone="success"
        />
        <KpiCard
          label="Sem grupo"
          value={orphans.length.toLocaleString("pt-BR")}
          icon={<IconLayoutList size={20} stroke={2.2} />}
          tone="neutral"
        />
      </section>

      <p className="font-body text-[12.5px] leading-relaxed text-[var(--text-muted)]">
        Organize os campos de{" "}
        <span className="font-semibold text-[var(--text-secondary)]">
          {entityLabel}
        </span>{" "}
        em grupos. Os grupos aparecem nos painéis laterais da Inbox e do Negócio
        para todos os agentes. Cada campo pode estar em apenas um grupo; os campos
        sem grupo continuam listados normalmente.
      </p>

      <div className="flex flex-col gap-2.5">
        {working.map((g) => (
          <GroupCardRow
            key={g.id}
            group={g}
            fieldsById={fieldsById}
            orphans={orphans}
            onRename={(label) => renameGroup(g.id, label)}
            onDelete={() => deleteGroup(g.id)}
            onAssign={(field) => assignField(g.id, field)}
            onRemoveField={(fieldId) => removeField(g.id, fieldId)}
          />
        ))}

        {/* Campos sem grupo */}
        {orphans.length > 0 && (
          <div className="rounded-[var(--radius-xl)] border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-4 py-3.5">
            <p className="mb-2 font-display text-[11px] font-bold uppercase tracking-[0.05em] text-[var(--text-muted)]">
              Sem grupo ({orphans.length})
            </p>
            <div className="flex flex-wrap gap-1.5">
              {orphans.map((f) => (
                <span
                  key={f.id}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-2.5 py-1 font-display text-[12px] text-[var(--text-secondary)]"
                >
                  <span className="text-[var(--brand-primary)]">
                    {TYPE_ICONS[f.type] ?? <IconLetterT size={12} strokeWidth={2.5} />}
                  </span>
                  {f.label}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Novo grupo */}
        <div className="flex items-center gap-2 rounded-[var(--radius-xl)] border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-4 py-3">
          <InputGlass
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addGroup();
              }
            }}
            placeholder="Nome do novo grupo (ex.: Documentos)"
            className="flex-1"
          />
          <ButtonGlass
            variant="primary"
            size="sm"
            onClick={addGroup}
            disabled={!newName.trim()}
            className="shrink-0 gap-1.5"
          >
            <IconPlus size={14} /> Grupo
          </ButtonGlass>
        </div>
      </div>

      {dirty && (
        <div className="sticky bottom-3 flex items-center justify-end gap-2 rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-3 py-2 shadow-[var(--glass-shadow)] backdrop-blur-md">
          <span className="mr-auto font-body text-[11.5px] text-[var(--text-muted)]">
            Alterações não salvas
          </span>
          <button
            type="button"
            onClick={() => setDraft(null)}
            disabled={saving}
            className="rounded-full px-3 py-1.5 font-display text-[12px] font-semibold text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)] disabled:opacity-50"
          >
            Cancelar
          </button>
          <ButtonGlass
            variant="primary"
            size="sm"
            onClick={save}
            disabled={saving}
            className="gap-1.5"
          >
            {saving ? (
              <IconLoader2 size={13} className="animate-spin" />
            ) : (
              <IconCheck size={13} />
            )}
            Salvar grupos
          </ButtonGlass>
        </div>
      )}
    </div>
  );
}

function GroupCardRow({
  group,
  fieldsById,
  orphans,
  onRename,
  onDelete,
  onAssign,
  onRemoveField,
}: {
  group: SectionConfig;
  fieldsById: Map<string, CustomFieldItem>;
  orphans: CustomFieldItem[];
  onRename: (label: string) => void;
  onDelete: () => void;
  onAssign: (field: CustomFieldItem) => void;
  onRemoveField: (fieldId: string) => void;
}) {
  const [editing, setEditing] = React.useState(false);
  const [draftName, setDraftName] = React.useState(group.label);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const pickerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node))
        setPickerOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [pickerOpen]);

  const commitName = () => {
    const v = draftName.trim();
    if (v && v !== group.label) onRename(v);
    setEditing(false);
  };

  return (
    <div data-d4-part="sgroup" className="group rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-4 py-3.5 shadow-[var(--glass-shadow-sm)] backdrop-blur-md transition-all hover:shadow-[var(--glass-shadow)]">
      {/* Cabeçalho do grupo */}
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--brand-primary)]/10 text-[var(--brand-primary)]">
          <IconStack2 size={16} strokeWidth={2.2} />
        </div>
        {editing ? (
          <input
            autoFocus
            type="text"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                commitName();
              } else if (e.key === "Escape") {
                setDraftName(group.label);
                setEditing(false);
              }
            }}
            className="h-8 min-w-0 flex-1 rounded-[var(--radius-sm)] border border-[var(--brand-primary)] bg-[var(--glass-bg-strong)] px-2.5 font-display text-[14px] font-semibold text-[var(--text-primary)] outline-none"
          />
        ) : (
          <button
            type="button"
            onClick={() => {
              setDraftName(group.label);
              setEditing(true);
            }}
            className="flex min-w-0 items-center gap-1.5 text-left"
            title="Renomear grupo"
          >
            <span className="truncate font-display text-[14px] font-semibold text-[var(--text-primary)]">
              {group.label}
            </span>
            <IconPencil
              size={13}
              className="shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
            />
          </button>
        )}
        <span className="ml-1 shrink-0 rounded-full bg-[var(--glass-bg-strong)] px-2 py-0.5 font-display text-[11px] font-semibold text-[var(--text-muted)]">
          {group.fields.length} campo{group.fields.length !== 1 ? "s" : ""}
        </span>
        <button
          type="button"
          onClick={onDelete}
          aria-label="Excluir grupo"
          className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-red-50 hover:text-red-500"
        >
          <IconTrash size={14} />
        </button>
      </div>

      {/* Campos do grupo */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        {group.fields.length === 0 && (
          <span className="font-body text-[12px] italic text-[var(--text-muted)]">
            Nenhum campo neste grupo.
          </span>
        )}
        {group.fields.map((f) => {
          const def = fieldsById.get(f.id);
          const label = def?.label ?? f.label;
          const missing = !def;
          return (
            <span
              key={f.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-display text-[12px]",
                missing
                  ? "border-dashed border-amber-300 text-amber-600"
                  : "border-[var(--glass-border)] bg-[var(--glass-bg-strong)] text-[var(--text-secondary)]",
              )}
              title={missing ? "Campo excluído (será ignorado)" : undefined}
            >
              {def && (
                <span className="text-[var(--brand-primary)]">
                  {TYPE_ICONS[def.type] ?? <IconLetterT size={12} strokeWidth={2.5} />}
                </span>
              )}
              {label}
              <button
                type="button"
                onClick={() => onRemoveField(f.id)}
                aria-label={`Remover ${label} do grupo`}
                className="text-[var(--text-muted)] transition-colors hover:text-red-500"
              >
                <IconX size={12} />
              </button>
            </span>
          );
        })}

        {/* Picker de campos órfãos */}
        <div ref={pickerRef} className="relative">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            disabled={orphans.length === 0}
            className="inline-flex items-center gap-1 rounded-full border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-2.5 py-1 font-display text-[12px] font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--brand-primary)]/40 hover:text-[var(--brand-primary)] disabled:opacity-50"
          >
            <IconPlus size={12} />
            {orphans.length === 0 ? "Sem campos disponíveis" : "Adicionar campo"}
          </button>
          {pickerOpen && orphans.length > 0 && (
            <div className="absolute left-0 top-[calc(100%+6px)] z-20 max-h-64 w-64 overflow-y-auto rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-modal,#fff)] p-1 shadow-[var(--glass-shadow-lg)] backdrop-blur-md">
              {orphans.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => {
                    onAssign(f);
                    setPickerOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 text-left font-display text-[12.5px] text-[var(--text-primary)] transition-colors hover:bg-[var(--glass-bg-strong)]"
                >
                  <span className="text-[var(--brand-primary)]">
                    {TYPE_ICONS[f.type] ?? <IconLetterT size={12} strokeWidth={2.5} />}
                  </span>
                  <span className="truncate">{f.label}</span>
                  <span className="ml-auto shrink-0 font-body text-[10.5px] text-[var(--text-muted)]">
                    {TYPES.find((t) => t.value === f.type)?.label ?? f.type}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Field form dialog ────────────────────────────────────────────────────────

function FieldLabel({
  children,
  htmlFor,
  hint,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  hint?: string;
}) {
  // D4: a dica no tom "muted" cheio (com /70 não passa no contraste).
  const d4 = useUiD4Active();
  return (
    <label
      htmlFor={htmlFor}
      className="block font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]"
    >
      {children}
      {hint && (
        <span className={d4 ? "ml-1 font-normal normal-case text-[var(--text-muted)]" : "ml-1 font-normal normal-case text-[var(--text-muted)]/70"}>
          {hint}
        </span>
      )}
    </label>
  );
}

function AlternativesEditor({
  options,
  onChange,
  error,
}: {
  options: string[];
  onChange: (next: string[]) => void;
  error?: string | null;
}) {
  const [draft, setDraft] = React.useState("");

  function addOption() {
    const value = draft.trim();
    if (!value || options.includes(value)) {
      setDraft("");
      return;
    }
    onChange([...options, value]);
    setDraft("");
  }

  function removeOption(index: number) {
    onChange(options.filter((_, i) => i !== index));
  }

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel>Alternativas</FieldLabel>
      <p className="-mt-1 font-body text-[11.5px] text-[var(--text-muted)]">
        Opções exibidas na lista de seleção
      </p>

      {options.length > 0 ? (
        <div className="flex flex-wrap gap-1.5">
          {options.map((opt, i) => (
            <span
              key={`${opt}-${i}`}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] pl-3 pr-1.5 py-1 font-body text-[12.5px] text-[var(--text-primary)]"
            >
              {opt}
              <D4Tip>
                <button
                  type="button"
                  onClick={() => removeOption(i)}
                  className="flex h-4.5 w-4.5 items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-red-50 hover:text-red-500"
                  title={`Remover "${opt}"`}
                >
                  <IconX size={11} />
                </button>
              </D4Tip>
            </span>
          ))}
        </div>
      ) : (
        <p className="font-body text-[12px] text-[var(--text-muted)]/80">
          Adicione pelo menos uma alternativa
        </p>
      )}

      <div className="flex gap-2">
        <InputGlass
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addOption();
            }
          }}
          placeholder="Nova alternativa"
          className="flex-1"
        />
        <ButtonGlass type="button" variant="glass" size="sm" onClick={addOption}>
          Adicionar
        </ButtonGlass>
      </div>

      {error && <p className="font-body text-[11.5px] text-red-500">{error}</p>}
    </div>
  );
}

type FieldFormDialogProps = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  mode: "create" | "edit";
  initial?: CustomFieldItem;
  defaultEntity?: string;
  onSaved: () => void;
};

/** Novo/Editar campo: na nova interface, a janela do protótipo; na clássica, a de sempre. */
export function FieldFormDialog(props: FieldFormDialogProps) {
  const d4 = useUiD4Active();
  return d4 ? <FieldFormDialogD4 {...props} /> : <FieldFormDialogClassic {...props} />;
}

const D4_ENTITY: Record<string, { title: string; article: string }> = {
  deal: { title: "Negócios", article: "um negócio" },
  contact: { title: "Contatos", article: "um contato" },
  product: { title: "Produtos", article: "um produto" },
};

function slugify(v: string) {
  return v
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

type FieldDraft = {
  name: string;
  label: string;
  type: string;
  entity: string;
  required: boolean;
  optionsText: string;
  inbox: boolean;
  panel: boolean;
  /** `null` = segue a extensão de card do servidor. */
  card: boolean | null;
};

function fieldDraft(initial: CustomFieldItem | undefined, entity: string): FieldDraft {
  return {
    name: initial?.name ?? "",
    label: initial?.label ?? "",
    type: initial?.type ?? "TEXT",
    entity: initial?.entity ?? entity,
    required: initial?.required ?? false,
    optionsText: (initial?.options ?? []).join("\n"),
    inbox: initial?.showInInboxLeadPanel ?? false,
    // Campo novo: no painel do negócio por padrão (protótipo); a API grava na criação.
    panel: initial ? (initial.showInDealPanel ?? false) : true,
    card: null,
  };
}

/**
 * Janela do campo na nova interface (protótipo d4-s2.js fieldDialog): Nome, Tipo,
 * opções e as caixas com descrição. O que só o CRM tem (identificador, entidade)
 * fica em "Mais opções", recolhido. "Mostrar no cartão" grava na extensão de card.
 */
function FieldFormDialogD4({ open, onOpenChange, mode, initial, defaultEntity = "deal", onSaved }: FieldFormDialogProps) {
  const queryClient = useQueryClient();
  const [d, setD] = React.useState<FieldDraft>(() => fieldDraft(initial, defaultEntity));
  const [tried, setTried] = React.useState(false);
  // Reabrir começa do zero (ajuste no render, sem efeito).
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setD(fieldDraft(initial, defaultEntity));
      setTried(false);
    }
  }
  const set = <K extends keyof FieldDraft>(k: K, v: FieldDraft[K]) => setD((p) => ({ ...p, [k]: v }));

  const cardOk = d.entity === "deal" || d.entity === "contact";
  const ext = useQuery({
    queryKey: ["custom-fields-card-extension"],
    queryFn: fetchExtension,
    enabled: open && cardOk,
  });
  const extIds = (ext.data ?? []).map((f) => f.id);
  const onCardNow = !!initial && extIds.includes(initial.id);
  const card = d.card ?? onCardNow;

  const showOptions = d.type === "SELECT" || d.type === "MULTI_SELECT";
  const options = d.optionsText
    .split("\n")
    .map((o) => o.trim())
    .filter(Boolean);
  const nameErr = tried && !d.label.trim() ? "Dê um nome ao campo." : undefined;
  const optsErr = tried && showOptions && options.length === 0 ? "Adicione pelo menos uma opção." : undefined;
  const inboxOk = d.entity === "contact" || d.entity === "deal";
  const ent = D4_ENTITY[d.entity] ?? D4_ENTITY.deal;

  const mutation = useMutation({
    mutationFn: async () => {
      const data = {
        label: d.label.trim(),
        type: d.type,
        options: showOptions ? options : [],
        required: d.required,
        ...(inboxOk ? { showInInboxLeadPanel: d.inbox } : {}),
        ...(d.entity === "deal" ? { showInDealPanel: d.panel } : {}),
      };
      let id = initial?.id;
      if (mode === "create") {
        const created = (await createField({ ...data, name: d.name, entity: d.entity })) as { id?: string } | null;
        id = created?.id;
      } else if (initial) {
        await updateField(initial.id, data);
      }
      if (cardOk && id && d.card !== null && d.card !== onCardNow) {
        await saveExtension(d.card ? [...extIds, id] : extIds.filter((x) => x !== id));
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["custom-fields-card-extension"] });
      onSaved();
    },
  });

  const formId = mode === "create" ? "d4-field-form-create" : "d4-field-form-edit";
  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={mutation.isPending}
      size="md"
      title={mode === "create" ? `Novo campo em ${ent.title}` : "Editar campo"}
      description={mode === "create" ? "O campo entra no fim da lista. Depois é só reordenar." : undefined}
      footer={
        <>
          <ButtonGlass variant="glass" type="button" className={formDialogCancelClass} onClick={() => onOpenChange(false)}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            variant="primary"
            type="submit"
            form={formId}
            className={formDialogPrimaryClass}
            aria-disabled={mutation.isPending || undefined}
          >
            {mutation.isPending ? "Salvando…" : mode === "create" ? "Adicionar campo" : "Aplicar"}
          </ButtonGlass>
        </>
      }
    >
      <form
        id={formId}
        className="flex flex-col gap-5"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          if (mutation.isPending) return;
          setTried(true);
          if (!d.label.trim() || (showOptions && options.length === 0)) return;
          mutation.mutate();
        }}
      >
        <D4Field label="Nome do campo" error={nameErr}>
          <D4Input
            value={d.label}
            onChange={(e) => set("label", e.target.value)}
            placeholder="Ex.: Segmento"
            autoComplete="off"
            autoFocus
          />
        </D4Field>
        <D4Field label="Tipo">
          <D4Select
            options={TYPES.map((t) => ({ value: t.value, label: D4_TYPE_LABEL[t.value] ?? t.label }))}
            value={d.type}
            onValueChange={(v) => set("type", v)}
          />
        </D4Field>
        {showOptions ? (
          <D4Field label="Opções" error={optsErr} hint="Uma por linha, na ordem em que devem aparecer.">
            <D4Textarea
              rows={4}
              value={d.optionsText}
              placeholder="Uma opção por linha"
              onChange={(e) => set("optionsText", e.target.value)}
            />
          </D4Field>
        ) : null}
        <div className="d4-j2-checks">
          <D4Checkbox
            label="Obrigatório"
            description={`Quem criar ou editar ${ent.article} precisa preencher.`}
            checked={d.required}
            onChange={(e) => set("required", e.target.checked)}
          />
          {cardOk ? (
            <D4Checkbox
              label="Mostrar no cartão"
              description="O valor aparece no cartão do negócio, no pipeline."
              checked={card}
              disabled={ext.isLoading || ext.isError}
              title={ext.isError ? "Não foi possível ler a extensão de card. Tente de novo mais tarde." : undefined}
              onChange={(e) => set("card", e.target.checked)}
            />
          ) : null}
          {inboxOk ? (
            <D4Checkbox
              label="Mostrar na Inbox"
              description="O campo aparece no painel do contato, ao lado da conversa, e pode ser editado ali."
              checked={d.inbox}
              onChange={(e) => set("inbox", e.target.checked)}
            />
          ) : null}
          {d.entity === "deal" ? (
            <D4Checkbox
              label="Mostrar no painel do negócio"
              description="O campo aparece no painel e na página do negócio."
              checked={d.panel}
              onChange={(e) => set("panel", e.target.checked)}
            />
          ) : null}
        </div>
        <D4Section title="Mais opções" summary={mode === "edit" ? d.name : undefined} headingLevel={3}>
          <div className="d4-j2-more">
            <D4Field
              label="Identificador"
              optional={mode === "create"}
              disabled={mode === "edit"}
              hint={mode === "create" ? "Usado na importação e nas integrações. Vazio, nasce do nome." : "Não muda depois de criado."}
            >
              <D4Input
                value={d.name}
                onChange={(e) => set("name", slugify(e.target.value))}
                placeholder="Ex.: segmento"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
            </D4Field>
            <D4Field
              label="Entidade"
              disabled={mode === "edit"}
              hint={mode === "edit" ? "Não muda depois de criado." : "Onde o campo é preenchido."}
            >
              <D4Select
                options={[
                  { value: "deal", label: "Negócio" },
                  { value: "contact", label: "Contato" },
                  { value: "product", label: "Produto/Serviço" },
                ]}
                value={d.entity}
                disabled={mode === "edit"}
                onValueChange={(v) => set("entity", v)}
              />
            </D4Field>
          </div>
        </D4Section>
        {mutation.isError ? (
          <p role="alert" className="d4-fld-err">
            {mutation.error instanceof Error ? mutation.error.message : "Não foi possível salvar o campo."}
          </p>
        ) : null}
      </form>
    </FormDialog>
  );
}

function FieldFormDialogClassic({
  open,
  onOpenChange,
  mode,
  initial,
  defaultEntity = "deal",
  onSaved,
}: FieldFormDialogProps) {
  const [name, setName] = React.useState(initial?.name ?? "");
  const [label, setLabel] = React.useState(initial?.label ?? "");
  const [type, setType] = React.useState(initial?.type ?? "TEXT");
  const [entity, setEntity] = React.useState(initial?.entity ?? defaultEntity);
  const [required, setRequired] = React.useState(initial?.required ?? false);
  const [options, setOptions] = React.useState<string[]>(
    initial?.options ?? [],
  );
  const [optionsError, setOptionsError] = React.useState<string | null>(null);
  const [showInInboxLeadPanel, setShowInInboxLeadPanel] = React.useState(
    initial?.showInInboxLeadPanel ?? false,
  );
  const [showInDealPanel, setShowInDealPanel] = React.useState(
    initial?.showInDealPanel ?? false,
  );

  React.useEffect(() => {
    if (open && initial) {
      setName(initial.name);
      setLabel(initial.label);
      setType(initial.type);
      setEntity(initial.entity);
      setRequired(initial.required);
      setOptions(initial.options ?? []);
      setOptionsError(null);
      setShowInInboxLeadPanel(initial.showInInboxLeadPanel ?? false);
      setShowInDealPanel(initial.showInDealPanel ?? false);
    } else if (open && !initial) {
      setName("");
      setLabel("");
      setType("TEXT");
      setEntity(defaultEntity);
      setRequired(false);
      setOptions([]);
      setOptionsError(null);
      setShowInInboxLeadPanel(false);
      setShowInDealPanel(false);
    }
  }, [open, initial, defaultEntity]);

  const supportsInboxPanel = entity === "contact" || entity === "deal";
  React.useEffect(() => {
    if (open && mode === "create" && !supportsInboxPanel) {
      setShowInInboxLeadPanel(false);
    }
  }, [supportsInboxPanel, open, mode]);

  const mutation = useMutation({
    mutationFn: async () => {
      if (mode === "create") {
        return createField({
          name,
          label,
          type,
          options,
          required,
          entity,
          ...(supportsInboxPanel ? { showInInboxLeadPanel } : {}),
          ...(entity === "deal" ? { showInDealPanel } : {}),
        });
      } else if (initial) {
        const editSupports =
          initial.entity === "contact" || initial.entity === "deal";
        return updateField(initial.id, {
          label,
          type,
          options,
          required,
          ...(editSupports ? { showInInboxLeadPanel } : {}),
          ...(initial.entity === "deal" ? { showInDealPanel } : {}),
        });
      }
    },
    onSuccess: () => onSaved(),
  });

  const showOptions = type === "SELECT" || type === "MULTI_SELECT";
  // IDs únicos: create e edit ficam montados ao mesmo tempo; `form="…"` no
  // footer apontava para o primeiro `#field-form` (sempre o de create) e o
  // Salvar da edição acabava em POST /api/custom-fields → 400.
  const formId = mode === "create" ? "field-form-create" : "field-form-edit";
  const entityOptions = [
    { value: "contact", label: "Contato" },
    { value: "deal", label: "Negócio" },
    { value: "product", label: "Produto/Serviço" },
  ];

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      busy={mutation.isPending}
      size="lg"
      icon={
        <span className="text-[var(--brand-primary)]">
          {TYPE_ICONS[type] ?? <IconLetterT size={16} strokeWidth={2.5} />}
        </span>
      }
      title={mode === "create" ? "Novo campo" : "Editar campo"}
      description={
        mode === "create"
          ? "Defina o nome, tipo e entidade."
          : `Editando "${initial?.label}"`
      }
      footer={
        <>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-[var(--radius-md)] border border-[var(--glass-border)] px-4 py-1.5 font-display text-[13px] font-semibold text-[var(--text-muted)] transition-colors hover:bg-[var(--glass-bg-overlay)]"
          >
            Cancelar
          </button>
          <ButtonGlass
            type="submit"
            form={formId}
            variant="primary"
            disabled={mutation.isPending || !label.trim()}
          >
            {mutation.isPending
              ? "Salvando…"
              : mode === "create"
                ? "Criar campo"
                : "Salvar"}
          </ButtonGlass>
        </>
      }
    >
      <form
        id={formId}
        onSubmit={(e) => {
          e.preventDefault();
          if (showOptions && options.length === 0) {
            setOptionsError("Adicione pelo menos uma alternativa");
            return;
          }
          setOptionsError(null);
          mutation.mutate();
        }}
      >
        <div className="flex flex-col gap-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <FieldLabel>Entidade</FieldLabel>
              <DropdownGlass
                options={entityOptions}
                value={entity}
                onValueChange={(v) => setEntity(v)}
                disabled={mode === "edit"}
                triggerClassName="w-full"
              />
              {mode === "edit" && (
                <p className="font-body text-[11px] text-[var(--text-muted)]">
                  Não pode ser alterada
                </p>
              )}
            </div>
            <div className="flex flex-col gap-1.5">
              <FieldLabel>Tipo</FieldLabel>
              <DropdownGlass
                options={TYPES.map((t) => ({ value: t.value, label: t.label }))}
                value={type}
                onValueChange={(v) => setType(v)}
                triggerClassName="w-full"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel hint="— deixe vazio para gerar automaticamente">
              Identificador (slug)
            </FieldLabel>
            <InputGlass
              value={name}
              onChange={(e) => {
                const cleaned = e.target.value
                  .toLowerCase()
                  .normalize("NFD")
                  .replace(/[\u0300-\u036f]/g, "")
                  .replace(/[^a-z0-9]+/g, "_")
                  .replace(/^_+|_+$/g, "")
                  .replace(/_+/g, "_");
                setName(cleaned);
              }}
              placeholder="ex: fonte_do_lead"
              disabled={mode === "edit"}
              className="font-mono"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <FieldLabel>Nome (exibição)</FieldLabel>
            <InputGlass
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="ex: Fonte do Lead"
              autoFocus={mode === "create"}
            />
          </div>

          {showOptions && (
            <AlternativesEditor
              options={options}
              onChange={(next) => {
                setOptions(next);
                if (next.length > 0) setOptionsError(null);
              }}
              error={optionsError}
            />
          )}

          <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-4 py-3">
            <div>
              <p className="font-display text-[13px] font-semibold text-[var(--text-primary)]">
                Campo obrigatório
              </p>
              <p className="mt-0.5 font-body text-[11.5px] text-[var(--text-muted)]">
                Impede salvar o registro sem preencher este campo.
              </p>
            </div>
            <SwitchGlass
              checked={required}
              onChange={setRequired}
              aria-label="Campo obrigatório"
              size="sm"
            />
          </div>

          {supportsInboxPanel && (
            <div className="flex flex-col gap-2">
              <p className="font-display text-[11px] font-bold uppercase tracking-[0.08em] text-[var(--text-muted)]">
                Visibilidade nos painéis
              </p>
              <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-4 py-3">
                <div>
                  <p className="font-display text-[13px] font-semibold text-[var(--text-primary)]">
                    Painel lateral — Inbox
                  </p>
                  <p className="mt-0.5 font-body text-[11.5px] leading-snug text-[var(--text-muted)]">
                    Exibir no chat ao atender
                  </p>
                </div>
                <SwitchGlass
                  checked={showInInboxLeadPanel}
                  onChange={setShowInInboxLeadPanel}
                  aria-label="Exibir no painel Inbox"
                  size="sm"
                />
              </div>
              {entity === "deal" && (
                <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-overlay)] px-4 py-3">
                  <div>
                    <p className="font-display text-[13px] font-semibold text-[var(--text-primary)]">
                      Painel do Negócio
                    </p>
                    <p className="mt-0.5 font-body text-[11.5px] leading-snug text-[var(--text-muted)]">
                      Exibir no deal detail
                    </p>
                  </div>
                  <SwitchGlass
                    checked={showInDealPanel}
                    onChange={setShowInDealPanel}
                    aria-label="Exibir no painel do Negócio"
                    size="sm"
                  />
                </div>
              )}
            </div>
          )}

          {mutation.isError && (
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-red-100 bg-red-50 px-3 py-2.5">
              <IconAlertCircle size={14} className="shrink-0 text-red-500" />
              <p className="font-body text-[12.5px] text-red-600">
                {mutation.error instanceof Error
                  ? mutation.error.message
                  : "Erro ao salvar"}
              </p>
            </div>
          )}
        </div>
      </form>
    </FormDialog>
  );
}
