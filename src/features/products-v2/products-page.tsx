"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconAlertTriangle,
  IconBriefcase,
  IconLayoutGrid,
  IconPackage,
  IconDownload,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconSchool,
  IconTool,
  IconTrash,
  IconUpload,
  IconBrandWhatsapp,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { isDeniedError } from "@/lib/load-error";
import { ConfirmDialogD4 } from "@/components/ui/confirm-d4";

import { ButtonGlass } from "@/components/crm/button-glass";
import { CheckboxGlass } from "@/components/crm/checkbox-glass";
import { KpiCard, type KpiTone } from "@/components/crm/kpi-card";
import { KpiStrip } from "@/components/crm/kpi-strip";
import { MobileTableScroll } from "@/components/crm/mobile-table-scroll";
import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { SettingsListFilterBar } from "@/components/crm/settings-filter-bar";
import {
  CARD_SURFACE_CLASS,
  LIST_ACTIONS_CELL_CLASS,
  ListColumnLabel,
  SortableHeader,
  listTableHeadRowClass,
  type SortDir,
} from "@/components/crm/sortable-header";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useSettingsHeaderSlots } from "@/app/(app)/settings/_v2-shell";
import { apiFetch, parseApiResponse } from "@/lib/api";
import { cn, formatCurrency } from "@/lib/utils";

import { CsvIoDialog } from "@/features/data-io/csv-io-dialog";
import { useUserRole } from "@/hooks/use-user-role";
import { useCan } from "@/hooks/use-my-permissions";

import { ProductDialog } from "./product-dialog";
import { WhatsAppCatalogDialog } from "./whatsapp-catalog-dialog";
import { KIND_LABEL, type ProductKind } from "./types";
import { ProductsListD4 } from "./products-list-d4";
import type { D4MenuItem } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";

type ProductRow = {
  id: string;
  name: string;
  description: string | null;
  sku: string | null;
  price: number | string;
  unit: string;
  kind: ProductKind;
  isActive: boolean;
};

/** Mini-dash: cada segmento vira um KPI clicável (padrão Empresas). */
const KIND_SEGMENTS: {
  id: ProductKind;
  label: string;
  tone: KpiTone;
  icon: React.ReactNode;
}[] = [
  { id: "PHYSICAL", label: "Físicos", tone: "violet", icon: <IconPackage size={20} stroke={2.2} /> },
  { id: "SERVICE", label: "Serviços", tone: "success", icon: <IconTool size={20} stroke={2.2} /> },
  { id: "COURSE", label: "Cursos", tone: "warning", icon: <IconSchool size={20} stroke={2.2} /> },
  { id: "JOB_OPENING", label: "Vagas", tone: "neutral", icon: <IconBriefcase size={20} stroke={2.2} /> },
];

/** Ícone por tipo — reutilizado no avatar da linha. */
const KIND_ICON: Record<ProductKind, React.ReactNode> = {
  PHYSICAL: <IconPackage size={17} stroke={2.2} />,
  SERVICE: <IconTool size={17} stroke={2.2} />,
  COURSE: <IconSchool size={17} stroke={2.2} />,
  JOB_OPENING: <IconBriefcase size={17} stroke={2.2} />,
};

/** Grid da linha: [check] Produto | Preço | Tipo | Status | Ações. */
const LIST_GRID = "32px minmax(0,1fr) 130px 120px 110px max-content";

type SortField = "name" | "price" | "kind" | "status";

async function fetchProducts(search: string): Promise<ProductRow[]> {
  const perPage = 1000;
  const all: ProductRow[] = [];
  let page = 1;
  let total = Infinity;

  while (all.length < total) {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    // Tela de gestão precisa ver inativos (soft-delete). Default da API é só ativos.
    params.set("active", "false");
    params.set("perPage", String(perPage));
    params.set("page", String(page));
    const res = await apiFetch(`/api/products?${params}`);
    const data = await parseApiResponse<{
      products?: ProductRow[];
      total?: number;
    }>(res, "Erro ao carregar produtos");
    const batch = Array.isArray(data.products) ? data.products : [];
    total = typeof data.total === "number" ? data.total : batch.length;
    all.push(...batch);
    if (batch.length === 0) break;
    page += 1;
  }

  return all;
}

/** Ativa/desativa sem mexer no resto do cadastro (PUT parcial). */
export async function setProductActiveRequest(id: string, isActive: boolean) {
  const res = await apiFetch(`/api/products/${id}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ isActive }),
  });
  await parseApiResponse(res, isActive ? "Erro ao ativar produto" : "Erro ao desativar produto");
}

async function deleteProductRequest(id: string) {
  const res = await apiFetch(`/api/products/${id}`, { method: "DELETE" });
  await parseApiResponse(res, "Erro ao excluir produto");
}

export function ProductsV2Page({
  onHeaderMenu,
  d4Related = [],
}: {
  onHeaderMenu?: (node: React.ReactNode) => void;
  /** Só D4: telas que abrem pelo ⋯ do cartão (Catálogos, Cotas, Mensagens). */
  d4Related?: D4MenuItem[];
} = {}) {
  const slots = useSettingsHeaderSlots();
  const { role } = useUserRole();
  const canIo = role === "ADMIN" || role === "MANAGER";
  // Cadastro de produtos: só quem tem a permissão (Administrador e Gestor).
  // O servidor já recusa; aqui os botões somem para não levar a um erro.
  const d4 = useUiD4Active();
  const canCreate = useCan("product:create");
  const canEdit = useCan("product:edit");
  const canDelete = useCan("product:delete");
  const [ioMode, setIoMode] = React.useState<"import" | "export" | null>(null);
  const [whatsappOpen, setWhatsappOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const [kindFilter, setKindFilter] = React.useState<ProductKind | "">("");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [deleting, setDeleting] = React.useState<ProductRow | null>(null);
  const [selected, setSelected] = React.useState<Set<string>>(new Set());
  const [confirmBulk, setConfirmBulk] = React.useState(false);
  const [sortBy, setSortBy] = React.useState<SortField>("name");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("asc");
  const queryClient = useQueryClient();

  const {
    data: products = [],
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useQuery({
    queryKey: ["products", search],
    queryFn: () => fetchProducts(search),
  });
  // Busca é no servidor: o total do catálogo vem da lista sem busca, já carregada ao abrir a tela.
  const catalogTotal = search ? queryClient.getQueryData<ProductRow[]>(["products", ""])?.length : products.length;

  const deleteMut = useMutation({
    mutationFn: deleteProductRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      toast.success(d4 ? "Produto arquivado." : "Produto removido.");
      setDeleting(null);
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro ao excluir produto."),
  });

  // Liga/desliga direto na lista. Otimista: o selo troca na hora e volta
  // se o servidor recusar.
  const toggleActiveMut = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      setProductActiveRequest(id, isActive),
    onMutate: async ({ id, isActive }) => {
      await queryClient.cancelQueries({ queryKey: ["products", search] });
      const prev = queryClient.getQueryData<ProductRow[]>(["products", search]);
      queryClient.setQueryData<ProductRow[]>(["products", search], (rows) =>
        rows?.map((r) => (r.id === id ? { ...r, isActive } : r)),
      );
      return { prev };
    },
    onError: (e, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(["products", search], ctx.prev);
      toast.error(e instanceof Error ? e.message : "Erro ao atualizar produto.");
    },
    onSuccess: (_d, { isActive }) => {
      toast.success(isActive ? "Produto ativado." : "Produto desativado.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["products"] });
    },
  });

  const bulkActiveMut = useMutation({
    mutationFn: async ({ ids, isActive }: { ids: string[]; isActive: boolean }) => {
      let fail = 0;
      for (const id of ids) {
        try {
          await setProductActiveRequest(id, isActive);
        } catch {
          fail += 1;
        }
      }
      return { ok: ids.length - fail, fail, isActive };
    },
    onSuccess: ({ ok, fail, isActive }) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setSelected(new Set());
      const verb = isActive ? "ativado" : "desativado";
      if (fail === 0) toast.success(ok === 1 ? `Produto ${verb}.` : `${ok} produtos ${verb}s.`);
      else if (ok === 0) toast.error("Não foi possível atualizar os produtos selecionados.");
      else toast.error(`${ok} ${verb}(s), ${fail} falharam.`);
    },
  });

  const bulkDeleteMut = useMutation({
    mutationFn: async (ids: string[]) => {
      let fail = 0;
      for (const id of ids) {
        try {
          await deleteProductRequest(id);
        } catch {
          fail += 1;
        }
      }
      return { ok: ids.length - fail, fail };
    },
    onSuccess: ({ ok, fail }) => {
      queryClient.invalidateQueries({ queryKey: ["products"] });
      setSelected(new Set());
      setConfirmBulk(false);
      const verb = d4 ? "arquivado" : "removido";
      if (fail === 0) toast.success(ok === 1 ? `Produto ${verb}.` : `${ok} produtos ${verb}s.`);
      else if (ok === 0) toast.error(`Não foi possível ${d4 ? "arquivar" : "remover"} os produtos selecionados.`);
      else toast.error(`${ok} ${verb}(s), ${fail} falharam.`);
    },
  });

  const filtered = kindFilter
    ? products.filter((p) => p.kind === kindFilter)
    : products;

  const sorted = React.useMemo(() => {
    const arr = [...filtered];
    arr.sort((a, b) => {
      let cmp = 0;
      switch (sortBy) {
        case "name":
          cmp = a.name.localeCompare(b.name, "pt-BR");
          break;
        case "price":
          cmp = Number(a.price) - Number(b.price);
          break;
        case "kind":
          cmp = KIND_LABEL[a.kind].localeCompare(KIND_LABEL[b.kind], "pt-BR");
          break;
        case "status":
          cmp = Number(a.isActive) - Number(b.isActive);
          break;
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return arr;
  }, [filtered, sortBy, sortDir]);

  React.useEffect(() => {
    setSelected(new Set());
  }, [search, kindFilter]);

  const allChecked = sorted.length > 0 && sorted.every((p) => selected.has(p.id));
  const someChecked = sorted.some((p) => selected.has(p.id));

  const toggleAll = React.useCallback(() => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (sorted.every((p) => next.has(p.id))) sorted.forEach((p) => next.delete(p.id));
      else sorted.forEach((p) => next.add(p.id));
      return next;
    });
  }, [sorted]);

  const toggleOne = React.useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const toggleSort = React.useCallback((field: SortField) => {
    setSortBy((prevField) => {
      if (prevField === field) {
        setSortDir((d) => (d === "asc" ? "desc" : "asc"));
        return prevField;
      }
      setSortDir(field === "name" || field === "kind" ? "asc" : "desc");
      return field;
    });
  }, []);

  const dirFor = (f: SortField): SortDir => (sortBy === f ? sortDir : null);

  const openCreate = React.useCallback(() => {
    setEditingId(null);
    setDialogOpen(true);
  }, []);
  const openEdit = React.useCallback((id: string) => {
    setEditingId(id);
    setDialogOpen(true);
  }, []);

  /* Contagem por tipo — alimenta os KPIs do mini-dash. */
  const kindCounts = React.useMemo(() => {
    const acc: Record<string, number> = {};
    for (const p of products) acc[p.kind] = (acc[p.kind] ?? 0) + 1;
    return acc;
  }, [products]);

  const searchNode = React.useMemo(
    () => (
      <SettingsListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Buscar por nome ou SKU…"
        ariaLabel="Buscar produtos"
        onClearAll={() => setSearch("")}
      />
    ),
    [search],
  );

  const actionsNode = React.useMemo(
    () => (
      <PageActionsMenu
        items={[
          ...(canCreate
            ? [
                {
                  icon: <IconPlus size={16} />,
                  label: "Novo produto",
                  onClick: openCreate,
                  primary: true,
                },
              ]
            : []),
          ...(canEdit
            ? [
                {
                  icon: <IconBrandWhatsapp size={16} />,
                  label: "Envio WhatsApp / Meta",
                  onClick: () => setWhatsappOpen(true),
                  divider: true,
                },
              ]
            : []),
          ...(canIo
            ? [
                {
                  icon: <IconUpload size={16} />,
                  label: "Importar CSV",
                  onClick: () => setIoMode("import"),
                },
                {
                  icon: <IconDownload size={16} />,
                  label: "Exportar CSV",
                  onClick: () => setIoMode("export"),
                },
              ]
            : []),
        ]}
      />
    ),
    [openCreate, canIo, canCreate, canEdit],
  );

  /* Injeta busca (center) + ações (actions) no PageHeader do
     SettingsV2Shell — padrão canônico. Quando o pai já monta as
     abas (`onHeaderMenu`), só devolve o hamburger para não sobrescrever. */
  React.useEffect(() => {
    // Nova interface: busca e ações ficam dentro do cartão.
    if (d4) return;
    if (onHeaderMenu) {
      onHeaderMenu(actionsNode);
      if (!slots) return;
      slots.setCenter(searchNode);
      return () => {
        onHeaderMenu(null);
        slots.setCenter(null);
      };
    }
    if (!slots) return;
    slots.setCenter(searchNode);
    slots.setActions(actionsNode);
    return () => {
      slots.setCenter(null);
      slots.setActions(null);
    };
  }, [slots, searchNode, actionsNode, onHeaderMenu, d4]);

  return (
    <div className="flex w-full min-w-0 flex-col gap-3.5">
      {d4 ? (
        <ProductsListD4
          total={products.length}
          catalogTotal={catalogTotal}
          search={search}
          onSearch={setSearch}
          onRefresh={() => void refetch()}
          refreshing={isFetching}
          cardItems={[
            ...d4Related,
            ...(canEdit
              ? [{ label: "Envio WhatsApp / Meta", icon: IconBrandWhatsapp, onSelect: () => setWhatsappOpen(true) }]
              : []),
            ...(canIo
              ? [
                  { label: "Importar CSV", icon: IconUpload, onSelect: () => setIoMode("import") },
                  { label: "Exportar CSV", icon: IconDownload, onSelect: () => setIoMode("export") },
                ]
              : []),
          ]}
          rows={sorted}
          kindCounts={kindCounts}
          kindFilter={kindFilter}
          onKindFilter={setKindFilter}
          loading={isLoading}
          denied={isError && products.length === 0 && isDeniedError(error)}
          error={isError ? (error instanceof Error ? error.message : "Erro ao carregar produtos.") : null}
          onRetry={() => void refetch()}
          selected={selected}
          allChecked={allChecked}
          someChecked={someChecked}
          onToggleAll={toggleAll}
          onToggleOne={toggleOne}
          dirFor={dirFor}
          onSort={toggleSort}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onCreate={openCreate}
          onEdit={openEdit}
          onDelete={(p) => setDeleting(products.find((x) => x.id === p.id) ?? null)}
          onToggleActive={(p) => toggleActiveMut.mutate({ id: p.id, isActive: !p.isActive })}
          togglingId={toggleActiveMut.isPending ? (toggleActiveMut.variables?.id ?? null) : null}
          onClearSelection={() => setSelected(new Set())}
          onBulkActive={(isActive) => bulkActiveMut.mutate({ ids: [...selected], isActive })}
          bulkPending={bulkActiveMut.isPending}
          onBulkDelete={() => setConfirmBulk(true)}
        />
      ) : (
      <>
      <KpiStrip aria-label="Indicadores de produtos">
        <KpiCard
          label="Todos"
          value={products.length.toLocaleString("pt-BR")}
          icon={<IconLayoutGrid size={20} stroke={2.2} />}
          tone="brand"
          onClick={() => setKindFilter("")}
        />
        {KIND_SEGMENTS.map((seg) => (
          <KpiCard
            key={seg.id}
            label={seg.label}
            value={(kindCounts[seg.id] ?? 0).toLocaleString("pt-BR")}
            icon={seg.icon}
            tone={seg.tone}
            active={kindFilter === seg.id}
            onClick={() =>
              setKindFilter((prev) => (prev === seg.id ? "" : seg.id))
            }
          />
        ))}
      </KpiStrip>

      {selected.size > 0 && (
        <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-strong)] px-4 py-2.5 backdrop-blur-md">
          <span className="font-display text-[13px] font-bold text-[var(--text-primary)]">
            {selected.size} selecionado{selected.size > 1 ? "s" : ""}
          </span>
          <div className="flex items-center gap-2">
            <ButtonGlass
              variant="glass"
              size="sm"
              type="button"
              onClick={() => setSelected(new Set())}
              className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]"
            >
              Limpar
            </ButtonGlass>
            {canEdit && (
              <>
                <ButtonGlass
                  variant="glass"
                  size="sm"
                  type="button"
                  disabled={bulkActiveMut.isPending}
                  onClick={() => bulkActiveMut.mutate({ ids: [...selected], isActive: true })}
                >
                  <IconPlayerPlay size={14} /> Ativar
                </ButtonGlass>
                <ButtonGlass
                  variant="glass"
                  size="sm"
                  type="button"
                  disabled={bulkActiveMut.isPending}
                  onClick={() => bulkActiveMut.mutate({ ids: [...selected], isActive: false })}
                >
                  <IconPlayerPause size={14} /> Desativar
                </ButtonGlass>
              </>
            )}
            {canDelete && (
              <ButtonGlass variant="danger" size="sm" type="button" onClick={() => setConfirmBulk(true)}>
                <IconTrash size={14} /> Excluir
              </ButtonGlass>
            )}
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-[64px] animate-pulse rounded-xl border border-border bg-card"
            />
          ))}
        </div>
      ) : isError ? (
        <div className={cn(CARD_SURFACE_CLASS, "flex flex-col items-center justify-center gap-3 py-16")}>
          <IconAlertTriangle size={40} className="text-muted-foreground opacity-40" />
          <p className="text-sm text-muted-foreground">
            {error instanceof Error ? error.message : "Erro ao carregar produtos."}
          </p>
          <ButtonGlass variant="glass" size="sm" onClick={() => void refetch()}>
            Tentar de novo
          </ButtonGlass>
        </div>
      ) : sorted.length === 0 ? (
        <div className={cn(CARD_SURFACE_CLASS, "flex flex-col items-center justify-center gap-3 border-dashed py-16")}>
          <IconPackage size={40} className="text-muted-foreground opacity-40" />
          <p className="text-sm text-muted-foreground">Nenhum produto encontrado.</p>
          {canCreate && (
            <ButtonGlass variant="glass" size="sm" onClick={openCreate}>
              <IconPlus size={14} /> Criar primeiro
            </ButtonGlass>
          )}
        </div>
      ) : (
        <MobileTableScroll minWidth={720}>
          {/* Cabeçalho de colunas (padrão Empresas/Contatos). */}
          <div
            className={listTableHeadRowClass("gap-3 border border-transparent px-4")}
            style={{ gridTemplateColumns: LIST_GRID }}
          >
            <span>
              <CheckboxGlass
                checked={allChecked}
                indeterminate={!allChecked && someChecked}
                onChange={toggleAll}
                aria-label="Selecionar todos"
              />
            </span>
            <SortableHeader label="Produto" sort={dirFor("name")} onSort={() => toggleSort("name")} />
            <SortableHeader label="Preço" sort={dirFor("price")} onSort={() => toggleSort("price")} />
            <SortableHeader label="Tipo" sort={dirFor("kind")} onSort={() => toggleSort("kind")} />
            <SortableHeader label="Status" sort={dirFor("status")} onSort={() => toggleSort("status")} />
            <ListColumnLabel align="right">Ações</ListColumnLabel>
          </div>

          {sorted.map((p) => {
            const isSelected = selected.has(p.id);
            return (
            <div
              key={p.id}
              style={{ gridTemplateColumns: LIST_GRID }}
              className={cn(
                "group grid items-center gap-3 rounded-[var(--radius-xl)] border px-4 py-3 shadow-[var(--glass-shadow-sm)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:shadow-[var(--glass-shadow)]",
                isSelected
                  ? "border-[var(--brand-primary)] bg-[var(--color-primary-soft)]"
                  : "border-[var(--glass-border)] bg-[var(--glass-bg-base)] hover:border-[var(--input-border-focus)]",
                !p.isActive && "opacity-60",
              )}
            >
              <span>
                <CheckboxGlass
                  checked={isSelected}
                  onChange={() => toggleOne(p.id)}
                  aria-label={`Selecionar ${p.name}`}
                />
              </span>

              <div className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--color-primary-soft)] text-[var(--brand-primary)]">
                  {KIND_ICON[p.kind]}
                </span>
                <div className="min-w-0 leading-tight">
                  <button
                    type="button"
                    disabled={!canEdit}
                    onClick={() => openEdit(p.id)}
                    className="block max-w-full truncate text-left disabled:cursor-default font-display text-[14px] font-bold text-[var(--text-primary)] transition-colors hover:text-[var(--brand-primary)]"
                  >
                    {p.name}
                  </button>
                  <div className="truncate font-body text-[12px] text-[var(--text-muted)]">
                    {p.sku || "Sem SKU"}
                  </div>
                </div>
              </div>

              <span className="truncate font-display text-[13px] font-semibold text-[var(--text-primary)]">
                {formatCurrency(Number(p.price))}
              </span>

              <span className="truncate font-display text-[13px] text-[var(--text-secondary)]">
                {KIND_LABEL[p.kind]}
              </span>

              <span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={p.isActive}
                  aria-label={`${p.isActive ? "Desativar" : "Ativar"} ${p.name}`}
                  title={
                    !canEdit ? undefined : p.isActive ? "Clique para desativar" : "Clique para ativar"
                  }
                  disabled={
                    !canEdit ||
                    (toggleActiveMut.isPending && toggleActiveMut.variables?.id === p.id)
                  }
                  onClick={() => toggleActiveMut.mutate({ id: p.id, isActive: !p.isActive })}
                  className={cn(
                    "group/status inline-flex items-center gap-1.5 rounded-full py-0.5 pl-1 pr-2 font-display text-[11px] font-bold transition-colors disabled:opacity-60",
                    p.isActive
                      ? "bg-[var(--color-success-bg)] text-[var(--color-success)] hover:brightness-95"
                      : "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)] hover:bg-[var(--color-primary-soft)] hover:text-[var(--brand-primary)]",
                  )}
                >
                  <span
                    aria-hidden
                    className={cn(
                      "relative inline-flex h-3.5 w-6 shrink-0 items-center rounded-full transition-colors",
                      p.isActive ? "bg-[var(--color-success)]" : "bg-[var(--text-muted)]/40",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-block size-2.5 rounded-full bg-white shadow transition-transform",
                        p.isActive ? "translate-x-[12px]" : "translate-x-[2px]",
                      )}
                    />
                  </span>
                  {p.isActive ? "Ativo" : "Inativo"}
                </button>
              </span>

              <div className={LIST_ACTIONS_CELL_CLASS}>
                {canEdit && (
                <button
                  type="button"
                  onClick={() => openEdit(p.id)}
                  aria-label={`Editar ${p.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--brand-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
                >
                  <IconPencil size={15} />
                </button>
                )}
                {canDelete && (
                <button
                  type="button"
                  onClick={() => setDeleting(p)}
                  aria-label={`Excluir ${p.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] hover:text-[var(--color-danger)]"
                >
                  <IconTrash size={15} />
                </button>
                )}
              </div>
            </div>
            );
          })}
        </MobileTableScroll>
      )}
      </>
      )}

      <ProductDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        productId={editingId}
        onCreated={(id) => {
          setEditingId(id);
          void queryClient.invalidateQueries({ queryKey: ["products"] });
        }}
      />

      <WhatsAppCatalogDialog open={whatsappOpen} onOpenChange={setWhatsappOpen} />

      {d4 ? (
        <>
          <ConfirmDialogD4
            open={deleting !== null}
            title="Arquivar produto?"
            description={
              deleting
                ? `“${deleting.name}” fica pausado e sai das seleções. Continua nesta lista: para voltar a vender, ligue a chave À venda. Negócios antigos não mudam.`
                : undefined
            }
            confirmLabel="Arquivar"
            pendingLabel="Arquivando…"
            destructive
            pending={deleteMut.isPending}
            onCancel={() => setDeleting(null)}
            onConfirm={() => deleting && deleteMut.mutate(deleting.id)}
          />
          <ConfirmDialogD4
            open={confirmBulk}
            title={selected.size === 1 ? "Arquivar produto?" : `Arquivar ${selected.size.toLocaleString("pt-BR")} produtos?`}
            description="Os produtos selecionados ficam pausados e saem das seleções. Continuam nesta lista: para voltar a vender, ligue a chave À venda. Negócios antigos não mudam."
            confirmLabel="Arquivar"
            pendingLabel="Arquivando…"
            destructive
            pending={bulkDeleteMut.isPending}
            onCancel={() => setConfirmBulk(false)}
            onConfirm={() => bulkDeleteMut.mutate([...selected])}
          />
        </>
      ) : (
      <>
      <Dialog open={deleting !== null} onOpenChange={(next) => !next && setDeleting(null)}>
        <DialogContent size="sm">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] text-[var(--color-danger)]">
                <IconAlertTriangle size={18} />
              </span>
              <DialogTitle className="text-base">Excluir produto?</DialogTitle>
            </div>
            <DialogDescription className="text-[13px] leading-relaxed">
              {deleting
                ? `"${deleting.name}" será desativado e deixará de aparecer nas seleções. Você pode recriá-lo depois.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <ButtonGlass
              variant="glass"
              size="sm"
              type="button"
              onClick={() => setDeleting(null)}
              disabled={deleteMut.isPending}
              className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]"
            >
              Cancelar
            </ButtonGlass>
            <ButtonGlass
              variant="danger"
              size="sm"
              type="button"
              disabled={deleteMut.isPending}
              onClick={() => deleting && deleteMut.mutate(deleting.id)}
            >
              <IconTrash size={14} /> {deleteMut.isPending ? "Excluindo..." : "Excluir"}
            </ButtonGlass>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmBulk} onOpenChange={(next) => !next && setConfirmBulk(false)}>
        <DialogContent size="sm">
          <DialogHeader>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] text-[var(--color-danger)]">
                <IconAlertTriangle size={18} />
              </span>
              <DialogTitle className="text-base">
                {`Excluir ${selected.size === 1 ? "produto" : `${selected.size} produtos`}?`}
              </DialogTitle>
            </div>
            <DialogDescription className="text-[13px] leading-relaxed">
              Os produtos selecionados serão desativados e deixarão de aparecer nas seleções.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <ButtonGlass
              variant="glass"
              size="sm"
              type="button"
              onClick={() => setConfirmBulk(false)}
              disabled={bulkDeleteMut.isPending}
              className="border-transparent bg-transparent shadow-none text-[var(--text-secondary)] hover:bg-[color-mix(in_srgb,var(--text-primary)_8%,transparent)]"
            >
              Cancelar
            </ButtonGlass>
            <ButtonGlass
              variant="danger"
              size="sm"
              type="button"
              disabled={bulkDeleteMut.isPending}
              onClick={() => bulkDeleteMut.mutate([...selected])}
            >
              <IconTrash size={14} /> {bulkDeleteMut.isPending ? "Excluindo..." : "Excluir"}
            </ButtonGlass>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      </>
      )}

      {ioMode ? (
        <CsvIoDialog
          open
          onOpenChange={(next) => {
            if (!next) setIoMode(null);
          }}
          entity="products"
          mode={ioMode}
          onDone={() => {
            void queryClient.invalidateQueries({ queryKey: ["products"] });
          }}
        />
      ) : null}
    </div>
  );
}
