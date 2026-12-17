"use client";

import type { ReactNode } from "react";
import {
  IconAlertTriangle,
  IconBriefcase,
  IconPackage,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconSchool,
  IconTool,
  IconTrash,
} from "@tabler/icons-react";

import { D4Badge, D4SettingsCard, D4SortTh, D4State } from "@/components/crm/d4";
import { formatCurrency } from "@/lib/utils";

export type ProductKindD4 = "PHYSICAL" | "SERVICE" | "COURSE" | "JOB_OPENING";

export type ProductRowD4 = {
  id: string;
  name: string;
  sku: string | null;
  price: number | string;
  kind: ProductKindD4;
  isActive: boolean;
};

type SortField = "name" | "price" | "kind" | "status";
type SortDir = "asc" | "desc" | null;

const KINDS: { id: ProductKindD4; label: string; one: string; icon: ReactNode }[] = [
  { id: "PHYSICAL", label: "Físicos", one: "Físico", icon: <IconPackage aria-hidden /> },
  { id: "SERVICE", label: "Serviços", one: "Serviço", icon: <IconTool aria-hidden /> },
  { id: "COURSE", label: "Cursos", one: "Curso", icon: <IconSchool aria-hidden /> },
  { id: "JOB_OPENING", label: "Vagas", one: "Vaga", icon: <IconBriefcase aria-hidden /> },
];
const KIND_BY_ID = new Map(KINDS.map((k) => [k.id, k]));

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/**
 * Produtos na nova interface (protótipo d4-s2.js `productsHtml`): cartão com
 * "N produtos · N ativos" e "Novo produto", filtro por tipo em segmentos (no
 * lugar dos KPIs) e a tabela com o produto (ícone do tipo, nome e código), o
 * tipo, o preço, a chave "Ativo" e as ações. Da tela atual ficam ordenação,
 * seleção em massa (ativar, desativar, excluir), editar e excluir.
 */
export function ProductsListD4({
  total,
  activeCount,
  rows,
  kindCounts,
  kindFilter,
  onKindFilter,
  loading,
  error,
  onRetry,
  selected,
  allChecked,
  someChecked,
  onToggleAll,
  onToggleOne,
  dirFor,
  onSort,
  canCreate,
  canEdit,
  canDelete,
  onCreate,
  onEdit,
  onDelete,
  onToggleActive,
  togglingId,
  onClearSelection,
  onBulkActive,
  bulkPending,
  onBulkDelete,
}: {
  total: number;
  activeCount: number;
  rows: ProductRowD4[];
  kindCounts: Record<string, number>;
  kindFilter: ProductKindD4 | "";
  onKindFilter: (k: ProductKindD4 | "") => void;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  dirFor: (f: SortField) => SortDir;
  onSort: (f: SortField) => void;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onDelete: (p: ProductRowD4) => void;
  onToggleActive: (p: ProductRowD4) => void;
  togglingId: string | null;
  onClearSelection: () => void;
  onBulkActive: (isActive: boolean) => void;
  bulkPending: boolean;
  onBulkDelete: () => void;
}) {
  const createBtn = canCreate ? (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
      <IconPlus aria-hidden />
      Novo produto
    </button>
  ) : null;

  return (
    <D4SettingsCard
      icon={IconPackage}
      title="Produtos"
      meta={
        total
          ? `${plural(total, "produto", "produtos")} · ${plural(activeCount, "ativo", "ativos")}`
          : "Nenhum produto ainda"
      }
      actions={createBtn}
      foot={total ? "Os preços entram como sugestão no negócio. Quem vende pode ajustar o valor na hora de fechar." : undefined}
    >
      {total > 0 ? (
        <div className="d4-stools">
          <div className="d4-seg" role="group" aria-label="Filtrar por tipo">
            <button
              type="button"
              className="d4-seg-item"
              aria-pressed={kindFilter === ""}
              onClick={() => onKindFilter("")}
            >
              Todos <span className="d4-num">{total}</span>
            </button>
            {KINDS.filter((k) => (kindCounts[k.id] ?? 0) > 0 || kindFilter === k.id).map((k) => (
              <button
                key={k.id}
                type="button"
                className="d4-seg-item"
                aria-pressed={kindFilter === k.id}
                onClick={() => onKindFilter(kindFilter === k.id ? "" : k.id)}
              >
                {k.label} <span className="d4-num">{kindCounts[k.id] ?? 0}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      {selected.size > 0 ? (
        <div className="d4-sbulk" role="status">
          <span>
            {selected.size} selecionado{selected.size > 1 ? "s" : ""}
          </span>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={onClearSelection}>
            Limpar
          </button>
          {canEdit ? (
            <>
              <button type="button" className="d4-btn" disabled={bulkPending} onClick={() => onBulkActive(true)}>
                <IconPlayerPlay aria-hidden />
                Ativar
              </button>
              <button type="button" className="d4-btn" disabled={bulkPending} onClick={() => onBulkActive(false)}>
                <IconPlayerPause aria-hidden />
                Desativar
              </button>
            </>
          ) : null}
          {canDelete ? (
            <button type="button" className="d4-btn" data-tone="danger" onClick={onBulkDelete}>
              <IconTrash aria-hidden />
              Excluir
            </button>
          ) : null}
        </div>
      ) : null}

      {loading ? (
        <D4State kind="loading" icon={IconPackage} title="Carregando produtos" headingLevel={3} />
      ) : error ? (
        <D4State
          kind="error"
          icon={IconAlertTriangle}
          title="Não deu para carregar os produtos"
          text={error}
          headingLevel={3}
          actions={
            <button type="button" className="d4-btn" onClick={onRetry}>
              Tentar de novo
            </button>
          }
        />
      ) : rows.length === 0 ? (
        <D4State
          icon={IconPackage}
          title={total ? "Nenhum produto neste filtro" : "Nenhum produto no catálogo"}
          text={
            total
              ? "Troque o filtro ou a busca para ver o restante do catálogo."
              : "Cadastre produtos e serviços para somar o valor dos negócios sem digitar preço a cada vez."
          }
          headingLevel={3}
          actions={
            total ? (
              <button type="button" className="d4-btn" onClick={() => onKindFilter("")}>
                Ver todos
              </button>
            ) : (
              createBtn
            )
          }
        />
      ) : (
        <div className="d4-stbl-wrap">
          <table className="d4-stbl" aria-label="Produtos">
            <thead>
              <tr>
                <th scope="col" className="d4-stbl-ck">
                  <input
                    type="checkbox"
                    className="d4-check"
                    checked={allChecked}
                    ref={(el) => {
                      if (el) el.indeterminate = !allChecked && someChecked;
                    }}
                    onChange={onToggleAll}
                    aria-label="Selecionar todos"
                  />
                </th>
                <D4SortTh label="Produto" dir={dirFor("name")} onSort={() => onSort("name")} />
                <D4SortTh label="Tipo" dir={dirFor("kind")} onSort={() => onSort("kind")} />
                <D4SortTh label="Preço" dir={dirFor("price")} onSort={() => onSort("price")} align="right" />
                <D4SortTh label="Ativo" dir={dirFor("status")} onSort={() => onSort("status")} />
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const isSel = selected.has(p.id);
                const kind = KIND_BY_ID.get(p.kind);
                const toggling = togglingId === p.id;
                return (
                  <tr key={p.id} aria-selected={isSel} data-d4-off={p.isActive ? undefined : ""}>
                    <td className="d4-stbl-ck">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={isSel}
                        onChange={() => onToggleOne(p.id)}
                        aria-label={`Selecionar ${p.name}`}
                      />
                    </td>
                    <td className="d4-stbl-main">
                      <span className="d4-scell">
                        <span className="d4-scard-ic" aria-hidden>
                          {kind?.icon ?? <IconPackage aria-hidden />}
                        </span>
                        <span className="d4-scell-t">
                          {canEdit ? (
                            <button type="button" className="d4-list-name-btn d4-scell-name" onClick={() => onEdit(p.id)}>
                              {p.name}
                            </button>
                          ) : (
                            <strong className="d4-scell-name">{p.name}</strong>
                          )}
                          <span className="d4-meta">{p.sku || "Sem código"}</span>
                        </span>
                      </span>
                    </td>
                    <td>
                      <D4Badge>{kind?.one ?? p.kind}</D4Badge>
                    </td>
                    <td data-d4-align="right" className="d4-num">
                      <strong>{formatCurrency(Number(p.price))}</strong>
                    </td>
                    <td>
                      <span className="d4-swl">
                        <button
                          type="button"
                          role="switch"
                          className="d4-sw"
                          aria-checked={p.isActive}
                          aria-label={`${p.name}: ativo`}
                          disabled={!canEdit || toggling}
                          onClick={() => onToggleActive(p)}
                        />
                        <span className="d4-meta" aria-hidden>
                          {p.isActive ? "Sim" : "Inativo"}
                        </span>
                      </span>
                    </td>
                    <td className="d4-stbl-act">
                      {canEdit ? (
                        <button type="button" className="d4-btn" onClick={() => onEdit(p.id)}>
                          <IconPencil aria-hidden />
                          Editar<span className="d4-sr"> {p.name}</span>
                        </button>
                      ) : null}
                      {canDelete ? (
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-label={`Excluir ${p.name}`}
                          title="Excluir"
                          onClick={() => onDelete(p)}
                        >
                          <IconTrash aria-hidden />
                        </button>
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
  );
}
