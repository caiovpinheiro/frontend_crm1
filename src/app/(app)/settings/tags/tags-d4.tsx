"use client";

import * as React from "react";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import {
  IconAdjustmentsHorizontal,
  IconChecks,
  IconDots,
  IconGitBranch,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTag,
  IconTrash,
} from "@tabler/icons-react";

import { D4Menu, D4SettingsCard, D4SortTh, D4State, D4Tag, D4Usage } from "@/components/crm/d4";
import {
  D4CfgRefresh,
  D4CfgSearch,
  D4CfgSeg,
  D4CfgToolbar,
  pendingTitle,
} from "@/components/crm/d4/d4-config-j2";

export type TagRowD4 = {
  id: string;
  name: string;
  color: string;
  dealCount: number;
  contactCount: number;
};

type SortField = "name" | "deals" | "contatos" | "total";
type SortDir = "asc" | "desc" | null;
export type TagUseFilterD4 = "todos" | "deals" | "contatos" | "sem-uso";

/** Nome das cores da paleta de tags (o protótipo sempre mostra o nome da cor). */
export const TAG_COLOR_NAMES: Record<string, string> = {
  "#2563eb": "Azul",
  "#7c3aed": "Roxo",
  "#db2777": "Rosa",
  "#dc2626": "Vermelho",
  "#ea580c": "Laranja",
  "#ca8a04": "Âmbar",
  "#16a34a": "Verde",
  "#0d9488": "Verde-água",
  "#0891b2": "Azul-claro",
  "#4f46e5": "Anil",
  "#6b7280": "Cinza",
  "#334155": "Grafite",
};

export function tagColorName(color: string): string {
  return TAG_COLOR_NAMES[color.toLowerCase()] ?? "Personalizada";
}

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

export function tagUsageText(t: TagRowD4): string {
  const parts = [
    t.contactCount ? plural(t.contactCount, "contato", "contatos") : "",
    t.dealCount ? plural(t.dealCount, "negócio", "negócios") : "",
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Sem uso";
}

/** "Mesclar tags" do protótipo: a API não junta tags (ponto de backend). */
export const TAG_MERGE_PENDING = pendingTitle("a API ainda não junta duas tags em uma");

/**
 * Tags na nova interface (protótipo d4-s2.js `tagsHtml`/`tagRows`): cartão com
 * "N tags · N sem uso", Atualizar e "Nova tag"; busca no cartão; tabela com
 * Tag, Cor, Uso (contatos · negócios e a barra proporcional) e as ações
 * Renomear, Mesclar e ⋯. Da tela atual ficam a seleção em massa, a ordenação,
 * o filtro por uso e "Limpar sem uso". Mesclar aparece desligado: a API não
 * junta tags.
 */
export function TagsListD4({
  all,
  rows,
  unusedCount,
  counts,
  filtered,
  search,
  onSearch,
  useFilter,
  onUseFilter,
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
  onRefresh,
  refreshing,
  onClearUnused,
  clearingUnused,
  onClearSelection,
  onBulkDelete,
  onClearFilters,
}: {
  all: number;
  rows: TagRowD4[];
  unusedCount: number;
  counts: { deals: number; contatos: number };
  /** Busca ou filtro ativo (o vazio oferece "Limpar busca"). */
  filtered: boolean;
  search: string;
  onSearch: (v: string) => void;
  useFilter: TagUseFilterD4;
  onUseFilter: (v: TagUseFilterD4) => void;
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
  onRefresh: () => void;
  refreshing: boolean;
  onClearUnused: () => void;
  clearingUnused: boolean;
  onClearSelection: () => void;
  onBulkDelete: () => void;
  onClearFilters: () => void;
}) {
  const max = Math.max(1, ...rows.map((t) => t.dealCount + t.contactCount));
  const meta = all
    ? `${plural(all, "tag", "tags")}${unusedCount ? ` · ${unusedCount.toLocaleString("pt-BR")} sem uso` : ""}`
    : "Nenhuma tag ainda";

  // Seleção em massa como em Usuários: as caixas só aparecem depois de "Selecionar vários" no ⋯.
  const [selecting, setSelecting] = React.useState(false);
  const allRef = React.useRef<HTMLInputElement>(null);
  const startSelecting = () => {
    setSelecting(true);
    requestAnimationFrame(() => allRef.current?.focus());
  };
  const stopSelecting = () => {
    setSelecting(false);
    onClearSelection();
  };
  const showBoxes = selecting && rows.length > 0;

  return (
    <D4SettingsCard
      icon={IconTag}
      title="Tags"
      meta={meta}
      actions={
        <>
          <D4CfgRefresh label="Tags" onClick={onRefresh} busy={refreshing} />
          <D4Menu
            label="Mais ações de tags"
            menuLabel="Ações de tags"
            icon={IconDots}
            align="end"
            items={[
              selecting
                ? { label: "Parar de selecionar", icon: IconChecks, onSelect: stopSelecting }
                : {
                    label: "Selecionar vários",
                    description: "Mostra as caixas para excluir várias tags de uma vez",
                    icon: IconChecks,
                    disabled: all === 0,
                    onSelect: startSelecting,
                  },
              {
                label: "Limpar sem uso",
                separated: true,
                description: unusedCount
                  ? `Exclui ${plural(unusedCount, "tag sem uso", "tags sem uso")}`
                  : "Nenhuma tag sem uso",
                icon: IconTrash,
                tone: "danger",
                disabled: unusedCount === 0 || clearingUnused,
                loading: clearingUnused,
                onSelect: onClearUnused,
              },
            ]}
          />
          <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
            <IconPlus aria-hidden />
            Nova tag
          </button>
        </>
      }
    >
      {all > 0 ? (
        <D4CfgToolbar>
          <D4CfgSearch value={search} onChange={onSearch} placeholder="Buscar tag" />
          <span className="d4-j2-spacer" />
          <D4CfgSeg
            label="Filtrar por uso"
            value={useFilter}
            onChange={onUseFilter}
            items={[
              { value: "todos", label: "Todas", count: all },
              { value: "deals", label: "Em negócios", count: counts.deals },
              { value: "contatos", label: "Em contatos", count: counts.contatos },
              { value: "sem-uso", label: "Sem uso", count: unusedCount },
            ]}
          />
        </D4CfgToolbar>
      ) : null}

      {showBoxes && selected.size === 0 ? (
        <div className="d4-j2-selhint" role="status">
          <span>Marque as tags para agir em massa.</span>
          <button type="button" className="d4-btn" onClick={stopSelecting}>
            Cancelar
          </button>
        </div>
      ) : null}

      <D4SelectionBar
        count={showBoxes ? selected.size : 0}
        onClear={stopSelecting}
        label="Ações em massa nas tags"
        noun={{ one: "selecionada", other: "selecionadas" }}
        actions={[{ key: "delete", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: onBulkDelete }]}
      />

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
          title={search.trim() ? `Nada encontrado para “${search.trim()}”` : "Nenhuma tag neste filtro"}
          text={filtered ? "Confira a grafia ou limpe a busca para ver todas as tags." : undefined}
          headingLevel={3}
          actions={
            filtered ? (
              <button type="button" className="d4-btn" onClick={onClearFilters}>
                Limpar busca
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="d4-stbl-wrap d4-j2-tbl">
          <table className="d4-stbl" aria-label="Tags">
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
                    aria-label="Selecionar todas"
                  />
                </th>
                ) : null}
                <D4SortTh label="Tag" dir={dirFor("name")} onSort={() => onSort("name")} />
                <th scope="col">Cor</th>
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
                  <tr key={t.id} aria-selected={showBoxes ? isSel : undefined}>
                    {showBoxes ? (
                    <td className="d4-stbl-ck">
                      <input
                        type="checkbox"
                        className="d4-check"
                        checked={isSel}
                        onChange={() => onToggleOne(t.id)}
                        aria-label={`Selecionar ${t.name}`}
                      />
                    </td>
                    ) : null}
                    <td className="d4-stbl-main" data-d4-l="Tag">
                      <D4Tag tag={{ id: t.id, name: t.name, color: t.color }} />
                    </td>
                    <td className="d4-tg-color" data-d4-l="Cor">{tagColorName(t.color)}</td>
                    <td data-d4-l="Uso">
                      <D4Usage text={tagUsageText(t)} pct={(total / max) * 100} />
                    </td>
                    <td className="d4-stbl-act">
                      <button type="button" className="d4-btn" onClick={() => onEdit(t)}>
                        <IconPencil aria-hidden />
                        Renomear<span className="d4-sr"> {t.name}</span>
                      </button>
                      <button
                        type="button"
                        className="d4-btn"
                        aria-disabled="true"
                        title={TAG_MERGE_PENDING}
                        onClick={(e) => e.preventDefault()}
                      >
                        <IconGitBranch aria-hidden />
                        Mesclar<span className="d4-sr"> {t.name} (indisponível)</span>
                      </button>
                      <D4Menu
                        label={`Mais ações de ${t.name}`}
                        menuLabel={`Ações de ${t.name}`}
                        icon={IconDots}
                        align="end"
                        items={[
                          {
                            label: "Ver contatos com esta tag",
                            description: pendingTitle("a lista de contatos ainda não abre filtrada por tag"),
                            icon: IconAdjustmentsHorizontal,
                            disabled: true,
                          },
                          {
                            label: "Excluir",
                            description: total ? `Tira a tag de ${plural(total, "registro", "registros")}` : "Sem uso",
                            icon: IconTrash,
                            tone: "danger",
                            onSelect: () => onDelete(t),
                          },
                        ]}
                      />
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
