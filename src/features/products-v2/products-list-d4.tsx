"use client";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4CfgRefresh, D4CfgSearch, D4CfgSeg, D4CfgToolbar, pendingTitle } from "@/components/crm/d4/d4-config-j2";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4S2Menu } from "@/components/crm/d4/d4-config-s2";
import { D4SelectHint, useD4SelectMode } from "@/app/(app)/settings/_components/d4-select-mode";
import { type ReactNode } from "react";
import {
  IconAlertTriangle,
  IconArchive,
  IconBriefcase,
  IconCopy,
  IconPackage,
  IconPencil,
  IconPlayerPause,
  IconPlayerPlay,
  IconPlus,
  IconSchool,
  IconSearch,
  IconTool,
} from "@tabler/icons-react";

import { D4Badge, D4SettingsCard, D4SortTh, D4State, type D4MenuItem } from "@/components/crm/d4";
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

const PENDING_BILLING = pendingTitle("o cadastro de produto ainda não informa o tipo de cobrança");

/**
 * Produtos na nova interface (protótipo d4-s2.js `productsHtml`): cartão com
 * Atualizar e "Novo produto", os segmentos de cobrança e a busca, a tabela
 * Produto · Cobrança · Tipo · Preço · À venda · Ações e a nota do rodapé. A cobrança
 * não vem da API: fica no lugar, desligada. O Tipo ordena, como na interface atual.
 * O que é só do CRM (filtro por tipo, seleção em
 * massa, Catálogos, Cotas, Mensagens, CSV, envio no WhatsApp) vai no ⋯.
 * "Arquivar" chama o DELETE da API, que só desativa o produto.
 */
export function ProductsListD4({
  total,
  catalogTotal,
  search,
  onSearch,
  onRefresh,
  refreshing,
  cardItems,
  rows,
  kindCounts,
  kindFilter,
  onKindFilter,
  loading,
  denied,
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
  /** Produtos carregados agora: com busca, só o que ela achou. */
  total: number;
  /** Tamanho do catálogo sem a busca; `undefined` se a tela não o tem mais. */
  catalogTotal: number | undefined;
  search: string;
  onSearch: (v: string) => void;
  onRefresh: () => void;
  refreshing: boolean;
  /** Itens do ⋯ do cartão que só o CRM tem (Catálogos, Cotas, Mensagens, WhatsApp, CSV). */
  cardItems: D4MenuItem[];
  rows: ProductRowD4[];
  kindCounts: Record<string, number>;
  kindFilter: ProductKindD4 | "";
  onKindFilter: (k: ProductKindD4 | "") => void;
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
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
  const { selecting, stop: stopSelecting, menuItem: selectItem, allRef } = useD4SelectMode(onClearSelection);
  const canSelect = canEdit || canDelete;
  const showBoxes = selecting && canSelect && rows.length > 0;
  const menuItems: D4MenuItem[] = [
    ...(canSelect && total > 0 ? [selectItem] : []),
    ...(total > 0
      ? [
          {
            label: kindFilter ? `Tipo: ${KIND_BY_ID.get(kindFilter)?.label}` : "Filtrar por tipo",
            icon: IconPackage,
            children: [
              { label: `Todos (${total.toLocaleString("pt-BR")})`, radio: true, checked: kindFilter === "", onSelect: () => onKindFilter("") },
              ...KINDS.filter((k) => (kindCounts[k.id] ?? 0) > 0 || kindFilter === k.id).map((k) => ({
                label: `${k.label} (${(kindCounts[k.id] ?? 0).toLocaleString("pt-BR")})`,
                radio: true,
                checked: kindFilter === k.id,
                onSelect: () => onKindFilter(k.id),
              })),
            ],
          },
        ]
      : []),
    ...cardItems,
  ];

  const createBtn = canCreate ? (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
      <IconPlus aria-hidden />
      Novo produto
    </button>
  ) : null;

  // "Nenhum produto ainda" só com o catálogo de fato vazio: nem na busca, nem enquanto carrega.
  const onlyKind = kindFilter ? ` · mostrando só ${KIND_BY_ID.get(kindFilter)?.label.toLowerCase()}` : "";
  let meta: string | undefined;
  if (loading) meta = "Carregando…";
  else if (error) meta = undefined;
  else if (search) meta = total ? `${plural(total, "produto encontrado", "produtos encontrados")}${onlyKind}` : "Nenhum produto encontrado";
  else meta = total ? `${plural(total, "produto", "produtos")}${onlyKind}` : "Nenhum produto ainda";

  return (
    <D4SettingsCard
      icon={IconPackage}
      title="Produtos"
      meta={meta}
      actions={
        <>
          <D4CfgRefresh label="Produtos" onClick={onRefresh} busy={refreshing} />
          <D4S2Menu name="Produtos" items={menuItems} />
          {createBtn}
        </>
      }
      foot="Os preços entram como sugestão no negócio. Quem vende pode ajustar o valor na hora de fechar."
    >
      {total > 0 || search ? (
        <D4CfgToolbar>
          <D4CfgSeg
            label="Filtrar por cobrança"
            value="todos"
            onChange={() => {}}
            items={[
              { value: "todos", label: "Todos", count: catalogTotal },
              { value: "recorrentes", label: "Recorrentes", disabled: true, title: PENDING_BILLING },
              { value: "unica", label: "Cobrança única", disabled: true, title: PENDING_BILLING },
            ]}
          />
          <D4PendingBadge title={PENDING_BILLING} text="Cobrança: dado pendente" className="d4-o2-pend" mobileOnly />
          <span className="d4-j2-spacer" />
          <D4CfgSearch value={search} onChange={onSearch} placeholder="Buscar produto" />
        </D4CfgToolbar>
      ) : null}

      {showBoxes ? <D4SelectHint text="Marque os produtos para agir em massa." onCancel={stopSelecting} /> : null}

      {loading ? (
        <D4State kind="loading" icon={IconPackage} title="Carregando produtos" headingLevel={3} />
      ) : denied ? (
        <D4DeniedState to="a Produtos" card={false} headingLevel={3} />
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
        search ? (
          <D4State
            icon={IconSearch}
            title={`Nada encontrado para “${search}”`}
            text="Confira a grafia ou limpe a busca para ver todo o catálogo."
            headingLevel={3}
            actions={
              <button type="button" className="d4-btn d4-btn-card" onClick={() => onSearch("")}>
                Limpar busca
              </button>
            }
          />
        ) : (
          <D4State
            icon={IconPackage}
            title={total ? "Nenhum produto neste filtro" : "Nenhum produto no catálogo"}
            text={
              total
                ? "Troque o filtro para ver o restante do catálogo."
                : "Cadastre planos e serviços para somar o valor dos negócios sem digitar preço a cada vez."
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
        )
      ) : (
        <div className="d4-stbl-wrap d4-o2-tbl">
          <table className="d4-stbl d4-s2-tbl" aria-label="Produtos">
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
                <D4SortTh label="Produto" dir={dirFor("name")} onSort={() => onSort("name")} />
                <th scope="col">
                  Cobrança <D4PendingBadge title={PENDING_BILLING} className="d4-o2-pend" />
                </th>
                <D4SortTh label="Tipo" dir={dirFor("kind")} onSort={() => onSort("kind")} />
                <D4SortTh label="Preço" dir={dirFor("price")} onSort={() => onSort("price")} align="right" />
                <D4SortTh label="À venda" dir={dirFor("status")} onSort={() => onSort("status")} />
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
                  <tr key={p.id} aria-selected={showBoxes ? isSel : undefined} data-d4-off={p.isActive ? undefined : ""}>
                    {showBoxes ? (
                      <td className="d4-stbl-ck" data-l="Selecionar">
                        <input
                          type="checkbox"
                          className="d4-check"
                          checked={isSel}
                          onChange={() => onToggleOne(p.id)}
                          aria-label={`Selecionar ${p.name}`}
                        />
                      </td>
                    ) : null}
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
                    <td className="d4-o2-void" />
                    <td data-l="Tipo" className="d4-o2-full">
                      <D4Badge>{kind?.one ?? p.kind}</D4Badge>
                    </td>
                    <td data-l="Preço" data-d4-align="right" className="d4-num">
                      <strong>{formatCurrency(Number(p.price))}</strong>
                    </td>
                    <td data-l="À venda">
                      <span className="d4-swl">
                        <button
                          type="button"
                          role="switch"
                          className="d4-sw"
                          data-size="lg"
                          aria-checked={p.isActive}
                          aria-label={`${p.name}: à venda`}
                          disabled={!canEdit || toggling}
                          onClick={() => onToggleActive(p)}
                        />
                        <span className="d4-meta" aria-hidden>
                          {p.isActive ? "Sim" : "Pausado"}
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
                      <D4S2Menu
                        name={p.name}
                        items={[
                          ...(canCreate
                            ? [
                                {
                                  label: "Duplicar",
                                  description: pendingTitle("o CRM ainda não duplica produtos"),
                                  icon: IconCopy,
                                  disabled: true,
                                },
                              ]
                            : []),
                          ...(canDelete
                            ? [
                                {
                                  label: "Arquivar",
                                  description: "Sai do catálogo. Negócios antigos não mudam",
                                  icon: IconArchive,
                                  tone: "danger" as const,
                                  onSelect: () => onDelete(p),
                                },
                              ]
                            : []),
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

      <D4SelectionBar
        count={showBoxes ? selected.size : 0}
        onClear={stopSelecting}
        label="Ações em massa nos produtos"
        actions={[
          ...(canEdit
            ? [
                { key: "on", label: "Ativar", icon: IconPlayerPlay, disabled: bulkPending, onSelect: () => onBulkActive(true) },
                { key: "off", label: "Desativar", icon: IconPlayerPause, disabled: bulkPending, onSelect: () => onBulkActive(false) },
              ]
            : []),
          ...(canDelete
            ? [{ key: "archive", label: "Arquivar", icon: IconArchive, tone: "danger" as const, onSelect: onBulkDelete }]
            : []),
        ]}
      />
    </D4SettingsCard>
  );
}
