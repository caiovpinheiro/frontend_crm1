"use client";

import * as React from "react";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  IconPencil,
  IconPlus,
  IconTicket,
  IconTrash,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { ButtonGlass } from "@/components/crm/button-glass";
import { PageActionsMenu } from "@/components/crm/page-toolbar";
import { SettingsListFilterBar } from "@/components/crm/settings-filter-bar";
import { useSettingsHeaderSlots } from "@/app/(app)/settings/_v2-shell";
import { apiUrl } from "@/lib/api";
import { isDeniedError, loadError } from "@/lib/load-error";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { cn, formatCurrency } from "@/lib/utils";
import { useConfirm } from "@/components/ui/confirm-dialog";

import { CategoriesPage } from "./categories-page";
import { CategoryDialog } from "./category-dialog";
import { QuotaDialog } from "./quota-dialog";
import { D4Badge, D4SettingsCard, D4State } from "@/components/crm/d4";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { D4S2Search, D4S2Toolbar } from "@/components/crm/d4/d4-config-s2";

type QuotaRow = {
  id: string;
  name: string;
  discountType: "PERCENT" | "FIXED";
  discountValue: number;
  productId: string | null;
  product: { id: string; name: string } | null;
  orgUnitId: string | null;
  orgUnit: { id: string; name: string } | null;
  qtyTotal: number | null;
  qtyConsumed: number;
  balance: number | null;
  validFrom: string;
  validTo: string | null;
  exclusionGroup: string | null;
  maxStacks: number;
  calcMode: "CASCADE" | "SUM_SIMPLE";
  active: boolean;
};

async function fetchQuotas(search: string): Promise<QuotaRow[]> {
  const params = new URLSearchParams();
  if (search) params.set("search", search);
  const res = await fetch(apiUrl(`/api/quotas?${params}`));
  if (!res.ok) throw loadError("Erro ao carregar cotas", res.status);
  const data = (await res.json()) as { quotas: QuotaRow[] };
  return data.quotas;
}

async function deleteQuota(id: string) {
  const res = await fetch(apiUrl(`/api/quotas/${id}`), { method: "DELETE" });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error((data as { message?: string }).message ?? "Erro ao remover cota");
  }
}

function fmtDiscount(type: "PERCENT" | "FIXED", value: number): string {
  return type === "PERCENT" ? `${value}%` : formatCurrency(value);
}

/** Nova interface: 12,5% com vírgula. */
function fmtDiscountD4(type: "PERCENT" | "FIXED", value: number): string {
  return type === "PERCENT" ? `${Number(value).toLocaleString("pt-BR")}%` : formatCurrency(value);
}

function fmtValidity(from: string, to: string | null): string {
  const fromStr = new Date(from).toLocaleDateString("pt-BR");
  if (!to) return `${fromStr} → sem prazo`;
  return `${fromStr} → ${new Date(to).toLocaleDateString("pt-BR")}`;
}

const LIST_GRID = "minmax(0,1fr) 110px 120px 130px 90px 90px";

type Tab = "categories" | "quotas";

export function QuotasPage() {
  const { confirm, dialog } = useConfirm();
  const slots = useSettingsHeaderSlots();
  const d4 = useUiD4Active();
  const [search, setSearch] = React.useState("");
  const [tab, setTab] = React.useState<Tab>("categories");
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [catDialogOpen, setCatDialogOpen] = React.useState(false);
  const queryClient = useQueryClient();

  const { data: quotas = [], isLoading, isLoadingError, error, refetch } = useQuery({
    queryKey: ["quotas", search],
    queryFn: () => fetchQuotas(search),
  });

  const deleteMut = useMutation({
    mutationFn: deleteQuota,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["quotas"] });
      toast.success("Cota desativada.");
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Erro"),
  });

  const openCreate = React.useCallback(() => {
    setEditingId(null);
    setDialogOpen(true);
  }, []);

  const openEdit = React.useCallback((id: string) => {
    setEditingId(id);
    setDialogOpen(true);
  }, []);

  const searchNode = React.useMemo(
    () => (
      <SettingsListFilterBar
        search={search}
        onSearch={setSearch}
        placeholder="Buscar cotas…"
        ariaLabel="Buscar cotas"
        onClearAll={() => setSearch("")}
      />
    ),
    [search],
  );

  const actionsNode = React.useMemo(
    () => (
      <PageActionsMenu
        items={
          tab === "categories"
            ? [
                {
                  icon: <IconPlus size={16} />,
                  label: "Nova categoria",
                  onClick: () => setCatDialogOpen(true),
                  primary: true,
                },
              ]
            : [
                {
                  icon: <IconPlus size={16} />,
                  label: "Nova cota avulsa",
                  onClick: openCreate,
                  primary: true,
                },
              ]
        }
      />
    ),
    [openCreate, tab],
  );

  React.useEffect(() => {
    // Nova interface: busca e criar ficam dentro do cartão.
    if (!slots || d4) return;
    slots.setCenter(searchNode);
    slots.setActions(actionsNode);
    return () => {
      slots.setCenter(null);
      slots.setActions(null);
    };
  }, [slots, searchNode, actionsNode, d4]);

  if (d4) {
    // Nova interface: as duas listas em segmentos e cada uma num cartão com
    // tabela (o protótipo não desenhou cotas; vocabulário de Tags e Produtos).
    const askDeactivate = async (q: QuotaRow) => {
      const ok = await confirm({
        title: "Desativar cota?",
        description: `“${q.name}” deixa de valer para novos negócios. O histórico de uso fica.`,
        confirmLabel: "Desativar",
        destructive: true,
      });
      if (ok) deleteMut.mutate(q.id);
    };
    const activeCount = quotas.filter((q) => q.active).length;
    const createBtn = (
      <button type="button" className="d4-btn d4-btn-primary d4-o2-main" onClick={openCreate}>
        <IconPlus aria-hidden />
        Nova cota
      </button>
    );
    return (
      <div className="flex w-full min-w-0 flex-col gap-3.5">
        <div className="d4-stools">
          <div className="d4-seg" role="group" aria-label="Tipo de desconto">
            {(
              [
                { key: "categories", label: "Categorias" },
                { key: "quotas", label: "Cotas avulsas (legado)" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                className="d4-seg-item"
                aria-pressed={tab === t.key}
                onClick={() => setTab(t.key)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
        {tab === "categories" ? (
          <CategoriesPage search={search} onSearch={setSearch} />
        ) : isLoadingError && isDeniedError(error) ? (
          <D4DeniedState to="a Cotas" />
        ) : (
          <D4SettingsCard
            icon={IconTicket}
            title="Cotas avulsas"
            meta={quotas.length ? `${quotas.length} ${quotas.length === 1 ? "cota" : "cotas"} · ${activeCount} ${activeCount === 1 ? "ativa" : "ativas"}` : isLoadingError ? undefined : "Nenhuma cota avulsa"}
            actions={createBtn}
          >
            {quotas.length > 0 || search ? (
              <D4S2Toolbar>
                <D4S2Search value={search} onChange={setSearch} placeholder="Buscar cota" />
              </D4S2Toolbar>
            ) : null}
            {isLoading ? (
              <D4State kind="loading" icon={IconTicket} title="Carregando cotas" headingLevel={3} />
            ) : isLoadingError ? (
              <D4LoadError error={error} onRetry={() => void refetch()} />
            ) : quotas.length === 0 ? (
              <D4State
                icon={IconTicket}
                title={search ? "Nenhuma cota encontrada" : "Nenhuma cota cadastrada"}
                headingLevel={3}
                actions={search ? undefined : createBtn}
              />
            ) : (
              <div className="d4-stbl-wrap d4-o2-tbl">
                <table className="d4-stbl d4-s2-tbl" aria-label="Cotas avulsas">
                  <thead>
                    <tr>
                      <th scope="col">Cota</th>
                      <th scope="col">Desconto</th>
                      <th scope="col" data-d4-align="right">Usado</th>
                      <th scope="col">Vigência</th>
                      <th scope="col">Situação</th>
                      <th scope="col"><span className="d4-sr">Ações</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {quotas.map((q) => {
                      const sub = [
                        q.product?.name ?? "Qualquer produto",
                        q.orgUnit?.name ?? "Qualquer unidade",
                        q.exclusionGroup ? `grupo ${q.exclusionGroup}` : "",
                        q.maxStacks > 1 ? `combina até ${q.maxStacks}` : "",
                        q.calcMode === "SUM_SIMPLE" ? "soma simples" : "",
                      ].filter(Boolean).join(" · ");
                      return (
                        <tr key={q.id} data-d4-off={q.active ? undefined : ""}>
                          <td className="d4-stbl-main">
                            <span className="d4-scell-t">
                              <button type="button" className="d4-list-name-btn d4-scell-name" onClick={() => openEdit(q.id)}>
                                {q.name}
                              </button>
                              <span className="d4-meta">{sub}</span>
                            </span>
                          </td>
                          <td data-l="Desconto" className="d4-num"><strong>{fmtDiscountD4(q.discountType, q.discountValue)}</strong></td>
                          <td data-l="Usado" data-d4-align="right" className="d4-num">
                            {q.qtyTotal === null ? "Ilimitada" : `${q.qtyConsumed}/${q.qtyTotal}`}
                          </td>
                          <td data-l="Vigência">{fmtValidity(q.validFrom, q.validTo)}</td>
                          <td data-l="Situação">
                            <D4Badge tone={q.active ? "success" : "neutral"}>{q.active ? "Ativa" : "Inativa"}</D4Badge>
                          </td>
                          <td className="d4-stbl-act">
                            <button type="button" className="d4-btn" onClick={() => openEdit(q.id)}>
                              <IconPencil aria-hidden />
                              Editar<span className="d4-sr"> {q.name}</span>
                            </button>
                            {q.active ? (
                              <D4Tip>
                                <button
                                  type="button"
                                  className="d4-btn"
                                  data-variant="icon"
                                  aria-label={`Desativar ${q.name}`}
                                  title="Desativar"
                                  onClick={() => void askDeactivate(q)}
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
        )}
        <QuotaDialog open={dialogOpen} onOpenChange={setDialogOpen} quotaId={editingId} />
        <CategoryDialog open={catDialogOpen} onOpenChange={setCatDialogOpen} categoryId={null} />
        {dialog}
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-col gap-3.5">
      <div className="flex items-center gap-1 rounded-[var(--radius-lg)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] p-1 text-[13px]">
        {(
          [
            { key: "categories", label: "Categorias" },
            { key: "quotas", label: "Cotas avulsas (legado)" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "flex-1 rounded-[var(--radius-md)] px-3 py-1.5 font-medium transition-colors",
              tab === t.key
                ? "bg-[var(--glass-bg-strong)] text-[var(--text-primary)]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "categories" ? (
        <CategoriesPage search={search} onSearch={setSearch} />
      ) : isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div
              key={i}
              className="h-[64px] animate-pulse rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)]"
            />
          ))}
        </div>
      ) : quotas.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-lg)] border border-dashed border-[var(--glass-border)] bg-[var(--glass-bg-base)] py-16">
          <IconTicket size={40} className="text-[var(--text-muted)] opacity-40" />
          <p className="text-sm text-[var(--text-muted)]">Nenhuma cota cadastrada.</p>
          <ButtonGlass variant="glass" size="sm" onClick={openCreate}>
            <IconPlus size={14} /> Criar primeira
          </ButtonGlass>
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-2">
          <div
            className="grid gap-3 px-4 text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]"
            style={{ gridTemplateColumns: LIST_GRID }}
          >
            <span>Cota</span>
            <span>Desconto</span>
            <span>Saldo</span>
            <span>Vigência</span>
            <span>Status</span>
            <span className="text-right">Ações</span>
          </div>
          {quotas.map((q) => (
            <div
              key={q.id}
              style={{ gridTemplateColumns: LIST_GRID }}
              className={cn(
                "group grid items-center gap-3 rounded-[var(--radius-xl)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] px-4 py-3 shadow-[var(--glass-shadow-sm)] transition-all hover:border-[var(--input-border-focus)]",
                !q.active && "opacity-60",
              )}
            >
              <div className="min-w-0">
                <div className="truncate font-display text-[14px] font-bold text-[var(--text-primary)]">
                  {q.name}
                </div>
                <div className="truncate text-[11px] text-[var(--text-muted)]">
                  {q.product?.name ?? "Qualquer produto"} • {q.orgUnit?.name ?? "Qualquer unidade"}
                  {q.exclusionGroup ? ` • grupo ${q.exclusionGroup}` : ""}
                  {q.maxStacks > 1 ? ` • combina até ${q.maxStacks}` : ""}
                  {q.calcMode === "SUM_SIMPLE" ? " • soma simples" : ""}
                </div>
              </div>

              <span className="font-display text-[13px] font-semibold text-[var(--color-success)]">
                {fmtDiscount(q.discountType, q.discountValue)}
              </span>

              <span className="font-display text-[13px] tabular-nums text-[var(--text-primary)]">
                {q.qtyTotal === null
                  ? "Ilimitada"
                  : `${q.qtyConsumed}/${q.qtyTotal}`}
              </span>

              <span className="truncate font-body text-[12px] text-[var(--text-secondary)]">
                {fmtValidity(q.validFrom, q.validTo)}
              </span>

              <span>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 font-display text-[11px] font-bold",
                    q.active
                      ? "bg-[var(--color-success-bg)] text-[var(--color-success)]"
                      : "bg-[var(--glass-bg-overlay)] text-[var(--text-muted)]",
                  )}
                >
                  {q.active ? "Ativa" : "Inativa"}
                </span>
              </span>

              <div className="flex items-center justify-end gap-1">
                <button
                  type="button"
                  onClick={() => openEdit(q.id)}
                  aria-label={`Editar ${q.name}`}
                  className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] border border-[var(--glass-border)] bg-[var(--glass-bg-base)] text-[var(--brand-primary)] transition-colors hover:bg-[var(--color-primary-soft)]"
                >
                  <IconPencil size={15} />
                </button>
                {q.active && (
                  <button
                    type="button"
                    onClick={async () => {
                      const ok = await confirm({
                        title: "Desativar cota",
                        description: `Desativar cota "${q.name}"?`,
                        destructive: true,
                      });
                      if (ok) deleteMut.mutate(q.id);
                    }}
                    aria-label={`Desativar ${q.name}`}
                    className="flex h-8 w-8 items-center justify-center rounded-[var(--radius-md)] text-[var(--text-muted)] transition-colors hover:bg-[color-mix(in_srgb,var(--color-danger)_12%,transparent)] hover:text-[var(--color-danger)]"
                  >
                    <IconTrash size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <QuotaDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        quotaId={editingId}
      />

      <CategoryDialog
        open={catDialogOpen}
        onOpenChange={setCatDialogOpen}
        categoryId={null}
      />
      {dialog}
    </div>
  );
}
