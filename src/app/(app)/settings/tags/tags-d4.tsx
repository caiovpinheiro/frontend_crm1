"use client";

import { IconPencil, IconPlus, IconSearch, IconTag, IconTrash } from "@tabler/icons-react";

import { D4Badge, D4SettingsCard, D4SortTh, D4State, D4Tag, D4Usage } from "@/components/crm/d4";

export type TagRowD4 = {
  id: string;
  name: string;
  color: string;
  dealCount: number;
  contactCount: number;
};

type SortField = "name" | "deals" | "contatos" | "total";
type SortDir = "asc" | "desc" | null;

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

function usageText(t: TagRowD4): string {
  const parts = [
    t.contactCount ? plural(t.contactCount, "contato", "contatos") : "",
    t.dealCount ? plural(t.dealCount, "negócio", "negócios") : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Sem uso";
}

/**
 * Tags na nova interface (protótipo d4-s2.js `tagsHtml`): um cartão com
 * "N tags · N sem uso" e "Nova tag", e a tabela com a tag, o uso (contatos ·
 * negócios e a barra proporcional) e as ações. Da tela atual ficam a
 * ordenação, a seleção em massa, editar e excluir; os KPIs saem (o filtro do
 * cabeçalho já tem Negócios, Contatos e Sem uso).
 */
export function TagsListD4({
  all,
  rows,
  unusedCount,
  filtered,
  selected,
  allChecked,
  someChecked,
  onToggleAll,
  onToggleOne,
  dirFor,
  onSort,
  onCreate,
  onEdit,
  onDelete,
  onClearSelection,
  onBulkDelete,
  onClearFilters,
}: {
  all: number;
  rows: TagRowD4[];
  unusedCount: number;
  /** Busca ou filtro ativo (o vazio oferece "Ver todas"). */
  filtered: boolean;
  selected: Set<string>;
  allChecked: boolean;
  someChecked: boolean;
  onToggleAll: () => void;
  onToggleOne: (id: string) => void;
  dirFor: (f: SortField) => SortDir;
  onSort: (f: SortField) => void;
  onCreate: () => void;
  onEdit: (t: TagRowD4) => void;
  onDelete: (t: TagRowD4) => void;
  onClearSelection: () => void;
  onBulkDelete: () => void;
  onClearFilters: () => void;
}) {
  const max = Math.max(1, ...rows.map((t) => t.dealCount + t.contactCount));
  const meta = all
    ? `${plural(all, "tag", "tags")}${unusedCount ? ` · ${unusedCount.toLocaleString("pt-BR")} sem uso` : ""}`
    : "Nenhuma tag ainda";

  return (
    <D4SettingsCard
      icon={IconTag}
      title="Tags"
      meta={meta}
      actions={
        <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
          <IconPlus aria-hidden />
          Nova tag
        </button>
      }
    >
      {selected.size > 0 ? (
        <div className="d4-sbulk" role="status">
          <span>
            {selected.size} selecionada{selected.size > 1 ? "s" : ""}
          </span>
          <button type="button" className="d4-btn" data-variant="ghost" onClick={onClearSelection}>
            Limpar
          </button>
          <button type="button" className="d4-btn" data-tone="danger" onClick={onBulkDelete}>
            <IconTrash aria-hidden />
            Excluir
          </button>
        </div>
      ) : null}

      {all === 0 ? (
        <D4State
          icon={IconTag}
          title="Nenhuma tag ainda"
          text="Tags agrupam contatos e negócios para filtrar, segmentar campanhas e disparar automações."
          headingLevel={3}
          actions={
            <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
              <IconPlus aria-hidden />
              Nova tag
            </button>
          }
        />
      ) : rows.length === 0 ? (
        <D4State
          icon={IconSearch}
          title="Nenhuma tag encontrada"
          text={filtered ? "Confira a busca ou limpe os filtros para ver todas as tags." : undefined}
          headingLevel={3}
          actions={
            filtered ? (
              <button type="button" className="d4-btn" onClick={onClearFilters}>
                Ver todas
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="d4-stbl-wrap">
          <table className="d4-stbl" aria-label="Tags">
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
                    aria-label="Selecionar todas"
                  />
                </th>
                <D4SortTh label="Tag" dir={dirFor("name")} onSort={() => onSort("name")} />
                <D4SortTh label="Negócios" dir={dirFor("deals")} onSort={() => onSort("deals")} align="right" />
                <D4SortTh label="Contatos" dir={dirFor("contatos")} onSort={() => onSort("contatos")} align="right" />
                <D4SortTh label="Uso" dir={dirFor("total")} onSort={() => onSort("total")} />
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => {
                const isSel = selected.has(t.id);
                const total = t.dealCount + t.contactCount;
                return (
                  <tr key={t.id} aria-selected={isSel}>
                    <td className="d4-stbl-ck">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={isSel}
                        onChange={() => onToggleOne(t.id)}
                        aria-label={`Selecionar ${t.name}`}
                      />
                    </td>
                    <td className="d4-stbl-main">
                      <span className="d4-stag">
                        <D4Tag tag={{ id: t.id, name: t.name, color: t.color }} />
                        {total === 0 ? <D4Badge>Sem uso</D4Badge> : null}
                      </span>
                    </td>
                    <td data-d4-align="right" className="d4-num">
                      {t.dealCount.toLocaleString("pt-BR")}
                    </td>
                    <td data-d4-align="right" className="d4-num">
                      {t.contactCount.toLocaleString("pt-BR")}
                    </td>
                    <td>
                      <D4Usage text={usageText(t)} pct={(total / max) * 100} />
                    </td>
                    <td className="d4-stbl-act">
                      <button type="button" className="d4-btn" onClick={() => onEdit(t)}>
                        <IconPencil aria-hidden />
                        Editar<span className="d4-sr"> {t.name}</span>
                      </button>
                      <button
                        type="button"
                        className="d4-btn"
                        data-variant="icon"
                        aria-label={`Excluir ${t.name}`}
                        title="Excluir"
                        onClick={() => onDelete(t)}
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
