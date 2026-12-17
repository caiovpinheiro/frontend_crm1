"use client";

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
  stats,
  rows,
  query,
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
  stats: { total: number; activeCapabilities: number; totalProducts: number; defaults: number; templates: number };
  rows: CatalogView[];
  query: string;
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
  const createBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
      <IconPlus aria-hidden />
      Novo catálogo
    </button>
  );
  const meta = stats.total
    ? [
        plural(stats.total, "catálogo", "catálogos"),
        plural(stats.totalProducts, "produto", "produtos"),
        plural(stats.activeCapabilities, "capacidade ativa", "capacidades ativas"),
        stats.templates ? plural(stats.templates, "template", "templates") : "",
      ]
        .filter(Boolean)
        .join(" · ")
    : "Nenhum catálogo ainda";

  return (
    <D4SettingsCard icon={IconBoxMultiple} title="Catálogos" meta={meta} actions={createBtn}>
      {selected.size > 0 ? (
        <div className="d4-sbulk" role="status">
          <span>
            {selected.size} selecionado{selected.size > 1 ? "s" : ""}
          </span>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={onClearSelection}>
            Limpar
          </button>
          <button
            type="button"
            className="d4-btn"
            data-tone="danger"
            disabled={bulkableCount === 0}
            onClick={onBulkDelete}
          >
            <IconTrash aria-hidden />
            Excluir
          </button>
        </div>
      ) : null}

      {loading ? (
        <D4State kind="loading" icon={IconBoxMultiple} title="Carregando catálogos" headingLevel={3} />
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
        <div className="d4-stbl-wrap">
          <table className="d4-stbl" aria-label="Catálogos">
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
                  <tr key={cat.id} aria-selected={isSel}>
                    <td className="d4-stbl-ck">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={isSel}
                        onChange={() => onToggleOne(cat.id)}
                        aria-label={`Selecionar ${cat.name}`}
                      />
                    </td>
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
                              <D4Badge icon={<IconBookmark aria-hidden />}>Template</D4Badge>
                            ) : null}
                          </span>
                          {cat.description ? <span className="d4-meta d4-scell-desc">{cat.description}</span> : null}
                        </span>
                      </span>
                    </td>
                    <td data-d4-align="right" className="d4-num">
                      {(cat._count?.products ?? 0).toLocaleString("pt-BR")}
                    </td>
                    <td>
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
                      <button
                        type="button"
                        className="d4-btn"
                        data-variant="icon"
                        aria-label={`Salvar ${cat.name} como template`}
                        title="Salvar como template"
                        disabled={templatePending}
                        onClick={() => onSaveTemplate(cat)}
                      >
                        <IconBookmark aria-hidden />
                      </button>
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
