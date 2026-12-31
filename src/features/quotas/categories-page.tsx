"use client";

/**
 * CategoriesPage — lista Categorias de Desconto (fonte da verdade de % +
 * regras) com um resumo agregado das alocações por unidade e o saldo total.
 */
import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPencil, IconPlus, IconTicket, IconTrash } from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { apiUrl } from "@/lib/api";
import { isDeniedError, loadError } from "@/lib/load-error";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { cn, formatCurrency } from "@/lib/utils";
import { useConfirm } from "@/components/ui/confirm-dialog";

import { CategoryDialog } from "./category-dialog";
import { D4Badge, D4SettingsCard, D4State } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4S2Search, D4S2Toolbar } from "@/components/crm/d4/d4-config-s2";

type CategoryRow = {
  id: string;
  name: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  productId: string | null;
  product: { id: string; name: string } | null;
  exclusionGroup: string | null;
  maxStacks: number;
  calcMode: "CASCADE" | "SUM_SIMPLE";
  validFrom: string;
  validTo: string | null;
  active: boolean;
  quotas: Array<{
    id: string;
    orgUnitId: string | null;
    orgUnit: { id: string; name: string } | null;
    qtyTotal: number | null;
    qtyConsumed: number;
    balance: number | null;
    active: boolean;
  }>;
};

async function fetchCategories(search: string): Promise<CategoryRow[]> {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  params.set("includeQuotas", "true");
  const res = await fetch(apiUrl(`/api/discount-categories?${params}`));
  if (!res.ok) throw loadError("Erro ao carregar categorias", res.status);
  const data = (await res.json()) as { categories: CategoryRow[] };
  return data.categories;
}

async function deactivateCategory(id: string) {
  const res = await fetch(apiUrl(`/api/discount-categories/${id}`), {
    method: "DELETE",
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(
      (data as { message?: string }).message ?? "Erro ao desativar categoria",
    );
  }
}

function fmtDiscount(type: "PERCENT" | "FIXED", value: number): string {
  return type === "PERCENT" ? `${value}%` : formatCurrency(value);
}

/** Nova interface: 12,5% com vírgula. */
function fmtDiscountD4(type: "PERCENT" | "FIXED", value: number): string {
  return type === "PERCENT" ? `${Number(value).toLocaleString("pt-BR")}%` : formatCurrency(value);
}

const LIST_GRID = "minmax(0,1fr) 110px minmax(0,1.4fr) 130px 90px 90px";

export function CategoriesPage({ search, onSearch }: { search: string; onSearch?: (v: string) => void }) {
  const { confirm, dialog } = useConfirm();
  const d4 = useUiD4Active();
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const queryClient = useQueryClient();

  const { data: categories = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ["discount-categories", search],
    queryFn: () => fetchCategories(search),
  });

  const deactivateMut = useMutation({
    mutationFn: deactivateCategory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["discount-categories"] });
      toast.success("Categoria desativada.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const openCreate = () => {
    setEditingId(null);
    setDialogOpen(true);
  };
  const openEdit = (id: string) => {
    setEditingId(id);
    setDialogOpen(true);
  };

  const askDeactivate = async (c: CategoryRow) => {
    const ok = await confirm(
      d4
        ? {
            title: "Desativar categoria?",
            description: `“${c.name}” deixa de valer para novos negócios. O histórico de uso fica.`,
            confirmLabel: "Desativar",
            destructive: true,
          }
        : {
            title: "Desativar categoria",
            description: `Desativar categoria "${c.name}"?`,
            destructive: true,
          },
    );
    if (ok) deactivateMut.mutate(c.id);
  };

  if (d4) {
    if (isLoadingError && isDeniedError(error)) return <D4DeniedState to="a Cotas" />;
    // Nova interface: cartão com a tabela (o protótipo não desenhou cotas;
    // mesmo vocabulário de Tags e Produtos).
    const activeCount = categories.filter((c) => c.active).length;
    const createBtn = (
      <button type="button" className="d4-btn d4-btn-primary d4-o2-main" onClick={openCreate}>
        <IconPlus aria-hidden />
        Nova categoria
      </button>
    );
    return (
      <>
        <D4SettingsCard
          icon={IconTicket}
          title="Categorias de desconto"
          meta={
            categories.length
              ? `${categories.length} ${categories.length === 1 ? "categoria" : "categorias"} · ${activeCount} ${activeCount === 1 ? "ativa" : "ativas"}`
              : isLoadingError
                ? undefined
                : "Nenhuma categoria ainda"
          }
          actions={createBtn}
        >
          {onSearch && (categories.length > 0 || search) ? (
            <D4S2Toolbar>
              <D4S2Search value={search} onChange={onSearch} placeholder="Buscar categoria" />
            </D4S2Toolbar>
          ) : null}
          {isLoading ? (
            <D4State kind="loading" icon={IconTicket} title="Carregando categorias" headingLevel={3} />
          ) : isLoadingError ? (
            <D4LoadError error={error} onRetry={() => void refetch()} />
          ) : categories.length === 0 ? (
            <D4State
              icon={IconTicket}
              title={search ? "Nenhuma categoria encontrada" : "Nenhuma categoria cadastrada"}
              text={search ? "Confira a grafia ou limpe a busca para ver todas as categorias." : "A categoria define o desconto; as alocações dizem quanto cada unidade pode usar."}
              headingLevel={3}
              actions={
                search && onSearch ? (
                  <button type="button" className="d4-btn" onClick={() => onSearch("")}>
                    Limpar busca
                  </button>
                ) : search ? undefined : (
                  createBtn
                )
              }
            />
          ) : (
            <div className="d4-stbl-wrap d4-o2-tbl">
              <table className="d4-stbl d4-s2-tbl" aria-label="Categorias de desconto">
                <thead>
                  <tr>
                    <th scope="col">Categoria</th>
                    <th scope="col">Desconto</th>
                    <th scope="col">Alocações (unidade · saldo)</th>
                    <th scope="col" data-d4-align="right">Saldo total</th>
                    <th scope="col">Situação</th>
                    <th scope="col"><span className="d4-sr">Ações</span></th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => {
                    const activeQuotas = c.quotas.filter((q) => q.active);
                    const totals = activeQuotas.reduce(
                      (acc, q) =>
                        q.qtyTotal === null
                          ? { ...acc, unlimited: true }
                          : { ...acc, total: acc.total + q.qtyTotal, consumed: acc.consumed + q.qtyConsumed },
                      { total: 0, consumed: 0, unlimited: false },
                    );
                    const sub = [
                      c.product?.name ?? "Qualquer curso/produto",
                      c.exclusionGroup ? `grupo ${c.exclusionGroup}` : "",
                      c.maxStacks > 1 ? `combina até ${c.maxStacks}` : "",
                    ].filter(Boolean).join(" · ");
                    return (
                      <tr key={c.id} data-d4-off={c.active ? undefined : ""}>
                        <td className="d4-stbl-main">
                          <span className="d4-scell-t">
                            <button type="button" className="d4-list-name-btn d4-scell-name" onClick={() => openEdit(c.id)}>
                              {c.name}
                            </button>
                            <span className="d4-meta">{sub}</span>
                          </span>
                        </td>
                        <td data-l="Desconto" className="d4-num">
                          <strong>{fmtDiscountD4(c.discountType, c.discountValue)}</strong>
                        </td>
                        <td data-l="Alocações" className="d4-o2-full">
                          {activeQuotas.length === 0 ? (
                            <span className="d4-meta">Sem alocações</span>
                          ) : (
                            <span className="d4-stag">
                              {activeQuotas.map((q) => (
                                <D4Badge key={q.id} tone={q.balance !== null && q.balance <= 0 ? "danger" : "neutral"}>
                                  {q.orgUnit?.name ?? "Global"} ·{" "}
                                  {q.qtyTotal === null ? "∞" : `${q.qtyTotal - q.qtyConsumed}/${q.qtyTotal}`}
                                </D4Badge>
                              ))}
                            </span>
                          )}
                        </td>
                        <td data-l="Saldo total" data-d4-align="right" className="d4-num">
                          {totals.unlimited ? "∞" : totals.total === 0 ? "—" : `${totals.total - totals.consumed}/${totals.total}`}
                        </td>
                        <td data-l="Situação">
                          <D4Badge tone={c.active ? "success" : "neutral"}>{c.active ? "Ativa" : "Inativa"}</D4Badge>
                        </td>
                        <td className="d4-stbl-act">
                          <button type="button" className="d4-btn" onClick={() => openEdit(c.id)}>
                            <IconPencil aria-hidden />
                            Editar<span className="d4-sr"> {c.name}</span>
                          </button>
                          {c.active ? (
                            <D4Tip>
                              <button
                                type="button"
                                className="d4-btn"
                                data-variant="icon"
                                aria-label={`Desativar ${c.name}`}
                                title="Desativar"
                                onClick={() => void askDeactivate(c)}
                              >
                                <IconTrash aria-hidden />
                              </button>
                            </D4Tip>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </D4SettingsCard>
        <CategoryDialog open={dialogOpen} onOpenChange={setDialogOpen} categoryId={editingId} />
        {dialog}
      </>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3.5">
      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-[68px] animate-pulse rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)]"
            />
          ))}
        </div>
      ) : categories.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg-base)] py-16">
          <IconTicket size={40} className="text-[var(--text-muted)] opacity-40" />
          <p className="text-sm text-[var(--text-muted)]">
            Nenhuma categoria cadastrada.
          </p>
          <ButtonGlass variant="glass" size="sm" onClick={openCreate}>
            <IconPlus size={14} /> Criar primeira categoria
          </ButtonGlass>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-2">
          <div
            className="grid gap-3 px-4 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
            style={{ gridTemplateColumns: LIST_GRID }}
          >
            <span>Categoria</span>
            <span>Desconto</span>
            <span>Alocações (unidade · saldo)</span>
            <span>Saldo total</span>
            <span>Status</span>
            <span className="text-right">Ações</span>
          </div>
          {categories.map((c) => {
            const activeQuotas = c.quotas.filter((q) => q.active);
            const totals = activeQuotas.reduce(
              (acc, q) => {
                if (q.qtyTotal === null) return { ...acc, unlimited: true };
                return {
                  ...acc,
                  total: acc.total + q.qtyTotal,
                  consumed: acc.consumed + q.qtyConsumed,
                };
              },
              { total: 0, consumed: 0, unlimited: false },
            );
            return (
              <div
                key={c.id}
                style={{ gridTemplateColumns: LIST_GRID }}
                className={cn(
                  "group grid items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-4 py-3 shadow-[var(--glass-shadow-sm)] transition-all hover:border-[var(--input-border-focus)]",
                  !c.active && "opacity-60",
                )}
              >
                <div className="min-w-0">
                  <div className="truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
                    {c.name}
                  </div>
                  <div className="truncate text-[11px] text-[var(--text-muted)]">
                    {c.product?.name ?? "Qualquer curso/produto"}
                    {c.exclusionGroup ? ` • grupo ${c.exclusionGroup}` : ""}
                    {c.maxStacks > 1 ? ` • combina até ${c.maxStacks}` : ""}
                  </div>
                </div>

                <span className="font-display text-[13px] font-semibold text-[var(--color-success)]">
                  {fmtDiscount(c.discountType, c.discountValue)}
                </span>

                <div className="flex min-w-0 flex-wrap gap-1">
                  {activeQuotas.length === 0 ? (
                    <span className="text-[11px] italic text-[var(--text-muted)]">
                      sem alocações
                    </span>
                  ) : (
                    activeQuotas.map((q) => (
                      <span
                        key={q.id}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full bg-[var(--glass-bg-strong)] px-2 py-0.5 text-[11px] tabular-nums text-[var(--text-primary)]",
                          q.balance !== null &&
                            q.balance <= 0 &&
                            "text-[var(--color-danger)]",
                        )}
                      >
                        {q.orgUnit?.name ?? "Global"} ·{" "}
                        {q.qtyTotal === null
                          ? "∞"
                          : `${q.qtyTotal - q.qtyConsumed}/${q.qtyTotal}`}
                      </span>
                    ))
                  )}
                </div>

                <span className="font-display text-[13px] tabular-nums text-[var(--text-primary)]">
                  {totals.unlimited
                    ? "∞"
                    : totals.total === 0
                      ? "—"
                      : `${totals.total - totals.consumed}/${totals.total}`}
                </span>

                <span>
                  <span
                    className={cn(
                      "inline-flex items-center rounded-full px-2 py-0.5 font-display text-[11px] font-bold",
                      c.active
                        ? "bg-[var(--color-success-bg)] text-[var(--color-success)]"
                        : "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)]",
                    )}
                  >
                    {c.active ? "Ativa" : "Inativa"}
                  </span>
                </span>

                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => openEdit(c.id)}
                    aria-label={`Editar ${c.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--brand-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
                  >
                    <IconPencil size={15} />
                  </button>
                  {c.active && (
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await confirm({
                          title: "Desativar categoria",
                          description: `Desativar categoria "${c.name}"?`,
                          destructive: true,
                        });
                        if (ok) deactivateMut.mutate(c.id);
                      }}
                      aria-label={`Desativar ${c.name}`}
                      className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] hover:text-[var(--color-danger)]"
                    >
                      <IconTrash size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <CategoryDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        categoryId={editingId}
      />

      {/* Botão flutuante quando há categorias */}
      {categories.length > 0 && (
        <div className="flex justify-end">
          <ButtonGlass variant="glass" size="sm" onClick={openCreate}>
            <IconPlus size={14} /> Nova categoria
          </ButtonGlass>
        </div>
      )}
      {dialog}
    </div>
  );
}
