"use client";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4SelectHint, useD4SelectMode } from "@/app/(app)/settings/_components/d4-select-mode";
import { D4S2Menu, D4S2Search, D4S2Toolbar } from "@/components/crm/d4/d4-config-s2";
import {
  IconBookmark,
  IconBoxMultiple,
  IconPencil,
  IconPlus,
  IconSearch,
  IconStar,
  IconTrash,
} from "@tabler/icons-react";

import { D4Badge, D4SettingsCard, D4SortTh, D4State } from "@/components/crm/d4";
import { D4LoadError, type D4LoadFailure } from "@/components/crm/d4/d4-error-state";

import { capabilityMeta } from "./constants";
import type { CatalogView } from "./types";

type SortField = "name" | "products" | "capabilities";
type SortDir = "asc" | "desc" | null;

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/**
 * Catálogos na nova interface. O protótipo não desenhou esta aba: usa o
 * mesmo vocabulário de Tags e Produtos (cartão, tabela, estados). Os KPIs
 * viram a linha de contexto do cartão; ficam ordenação, seleção em massa,
 * editar, salvar como template e excluir (o catálogo padrão não exclui).
 */
export function CatalogsListD4({
  failure,
  stats,
  rows,
  query,
  search,
  onSearch,
  loading,
  selected,
  bulkableCount,
  allChecked,
  someChecked,
  onToggleAll,
  onToggleOne,
  dirFor,
  onSort,
  onCreate,
  onEdit,
  onSaveTemplate,
  templatePending,
  onDelete,
  onClearSelection,
  onBulkDelete,
}: {
  /** A consulta falhou sem nenhum catálogo carregado. */
  failure?: D4LoadFailure | null;
  stats: { total: number; activeCapabilities: number; totalProducts: number; defaults: number; templates: number };
  rows: CatalogView[];
  query: string;
  search: string;
  onSearch: (v: string) => void;
  loading: boolean;
  selected: Set<string>;
  bulkableCount: number;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  dirFor: (f: SortField) => SortDir;
  onSort: (f: SortField) => void;
  onCreate: () => void;
  onEdit: (c: CatalogView) => void;
  onSaveTemplate: (c: CatalogView) => void;
  templatePending: boolean;
  onDelete: (c: CatalogView) => void;
  onClearSelection: () => void;
  onBulkDelete: () => void;
}) {
  const { selecting, stop: stopSelecting, menuItem: selectItem, allRef } = useD4SelectMode(onClearSelection);
  const showBoxes = selecting && rows.length > 0;
  const createBtn = (
    <button type="button" className="d4-btn d4-btn-primary d4-o2-main" onClick={onCreate}>
      <IconPlus aria-hidden />
      Novo catálogo
    </button>
  );
  const meta = stats.total
    ? [
        plural(stats.total, "catálogo", "catálogos"),
        plural(stats.totalProducts, "produto", "produtos"),
        plural(stats.activeCapabilities, "capacidade ativa", "capacidades ativas"),
        stats.templates ? plural(stats.templates, "modelo", "modelos") : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : failure
      ? undefined
      : "Nenhum catálogo ainda";

  return (
    <D4SettingsCard
      icon={IconBoxMultiple}
      title="Catálogos"
      meta={meta}
      actions={
        <>
          <D4S2Menu tip name="Catálogos" items={stats.total > 0 ? [selectItem] : []} />
          {createBtn}
        </>
      }
    >
      {stats.total > 0 ? (
        <D4S2Toolbar>
          <D4S2Search value={search} onChange={onSearch} placeholder="Buscar catálogo" />
        </D4S2Toolbar>
      ) : null}

      {showBoxes ? <D4SelectHint text="Marque os catálogos para excluir em massa." onCancel={stopSelecting} /> : null}

      {loading ? (
        <D4State kind="loading" icon={IconBoxMultiple} title="Carregando catálogos" headingLevel={3} />
      ) : failure ? (
        <D4LoadError {...failure} />
      ) : rows.length === 0 ? (
        query ? (
          <D4State
            icon={IconSearch}
            title={`Nada encontrado para “${query}”`}
            text="Confira a grafia ou limpe a busca para ver todos os catálogos."
            headingLevel={3}
          />
        ) : (
          <D4State
            icon={IconBoxMultiple}
            title="Nenhum catálogo ainda"
            text="O catálogo define o que os produtos têm (estoque, turmas, vagas…) a partir de perguntas sobre o seu negócio."
            headingLevel={3}
            actions={createBtn}
          />
        )
      ) : (
        <div className="d4-stbl-wrap d4-o2-tbl">
          <table className="d4-stbl d4-s2-tbl" aria-label="Catálogos">
            <thead>
              <tr>
                {showBoxes ? (
                <th scope="col" className="d4-stbl-ck">
                  <input
                    type="checkbox"
                    className="d4-check"
                    checked={allChecked}
                    ref={(el) => {
                      allRef.current = el;
                      if (el) el.indeterminate = !allChecked && someChecked;
                    }}
                    onChange={onToggleAll}
                    aria-label="Selecionar todos"
                  />
                </th>
                ) : null}
                <D4SortTh label="Catálogo" dir={dirFor("name")} onSort={() => onSort("name")} />
                <D4SortTh label="Produtos" dir={dirFor("products")} onSort={() => onSort("products")} align="right" />
                <D4SortTh label="Capacidades" dir={dirFor("capabilities")} onSort={() => onSort("capabilities")} />
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((cat) => {
                const isSel = selected.has(cat.id);
                const caps = cat.capabilities.filter((c) => c.enabled);
                return (
                  <tr key={cat.id} aria-selected={showBoxes ? isSel : undefined}>
                    {showBoxes ? (
                    <td className="d4-stbl-ck">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={isSel}
                        onChange={() => onToggleOne(cat.id)}
                        aria-label={`Selecionar ${cat.name}`}
                      />
                    </td>
                    ) : null}
                    <td className="d4-stbl-main">
                      <span className="d4-scell">
                        <span className="d4-scard-ic" aria-hidden>
                          <IconBoxMultiple />
                        </span>
                        <span className="d4-scell-t">
                          <span className="d4-stag">
                            <button type="button" className="d4-list-name-btn d4-scell-name" onClick={() => onEdit(cat)}>
                              {cat.name}
                            </button>
                            {cat.isDefault ? (
                              <D4Badge tone="info" icon={<IconStar aria-hidden />}>
                                Padrão
                              </D4Badge>
                            ) : null}
                            {cat.isTemplate ? (
                              <D4Badge icon={<IconBookmark aria-hidden />}>Modelo</D4Badge>
                            ) : null}
                          </span>
                          {cat.description ? <span className="d4-meta d4-scell-desc">{cat.description}</span> : null}
                        </span>
                      </span>
                    </td>
                    <td data-l="Produtos" data-d4-align="right" className="d4-num">
                      {(cat._count?.products ?? 0).toLocaleString("pt-BR")}
                    </td>
                    <td data-l="Capacidades">
                      {caps.length === 0 ? (
                        <span className="d4-meta">Nenhuma</span>
                      ) : (
                        <span className="d4-stag">
                          {caps.slice(0, 2).map((c) => {
                            const m = capabilityMeta(c.capabilityKey);
                            const Icon = m.icon;
                            return (
                              <D4Badge key={c.id} icon={<Icon aria-hidden />}>
                                {m.short}
                              </D4Badge>
                            );
                          })}
                          {caps.length > 2 ? (
                            <span className="d4-meta">
                              +{caps.length - 2}
                              <span className="d4-sr"> capacidades</span>
                            </span>
                          ) : null}
                        </span>
                      )}
                    </td>
                    <td className="d4-stbl-act">
                      <button type="button" className="d4-btn" onClick={() => onEdit(cat)}>
                        <IconPencil aria-hidden />
                        Editar<span className="d4-sr"> {cat.name}</span>
                      </button>
                      <D4Tip>
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-label={`Salvar ${cat.name} como modelo`}
                          title="Salvar como modelo"
                          disabled={templatePending}
                          onClick={() => onSaveTemplate(cat)}
                        >
                          <IconBookmark aria-hidden />
                        </button>
                      </D4Tip>
                      <D4Tip>
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-label={`Excluir ${cat.name}`}
                          title={cat.isDefault ? "O catálogo padrão não pode ser excluído" : "Excluir"}
                          disabled={cat.isDefault}
                          onClick={() => onDelete(cat)}
                        >
                          <IconTrash aria-hidden />
                        </button>
                      </D4Tip>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <D4SelectionBar
        count={showBoxes ? selected.size : 0}
        onClear={stopSelecting}
        label="Ações em massa nos catálogos"
        actions={[
          { key: "delete", label: "Excluir", icon: IconTrash, tone: "danger", disabled: bulkableCount === 0, onSelect: onBulkDelete },
        ]}
      />
    </D4SettingsCard>
  );
}
