"use client";

import { IconBuilding, IconPencil, IconPlus, IconSearch, IconTrash } from "@tabler/icons-react";

import { D4Badge, D4SettingsCard, D4State } from "@/components/crm/d4";
import { D4CfgRefresh, D4CfgSearch, D4CfgToolbar } from "@/components/crm/d4/d4-config-j2";
import { D4S2Menu } from "@/components/crm/d4/d4-config-s2";
import { D4_GENERIC_ERROR_TEXT } from "@/lib/d4-error-text";

export type OrgUnitRowD4 = {
  id: string;
  name: string;
  legalName: string | null;
  taxId: string | null;
  address: string | null;
  active: boolean;
};

function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/**
 * Unidades na nova interface. Sem par no protótipo: segue a tela irmã Produtos
 * (d4-s2.js `productsHtml`): cartão com contagem e "Nova unidade", busca dentro
 * do cartão, tabela (cartões no celular), "Editar" e ⋯ na linha.
 */
export function OrgUnitsListD4({
  total,
  activeCount,
  rows,
  search,
  onSearch,
  loading,
  error,
  denied = false,
  onRetry,
  refreshing,
  onCreate,
  onEdit,
  onDeactivate,
}: {
  total: number;
  activeCount: number;
  rows: OrgUnitRowD4[];
  search: string;
  onSearch: (v: string) => void;
  loading: boolean;
  error: boolean;
  denied?: boolean;
  onRetry: () => void;
  refreshing: boolean;
  onCreate: () => void;
  onEdit: (id: string) => void;
  onDeactivate: (id: string) => void;
}) {
  const createBtn = (
    <button type="button" className="d4-btn d4-btn-primary" onClick={onCreate}>
      <IconPlus aria-hidden />
      Nova unidade
    </button>
  );

  return (
    <D4SettingsCard
      icon={IconBuilding}
      title="Unidades"
      meta={
        total
          ? `${plural(total, "unidade", "unidades")} · ${plural(activeCount, "ativa", "ativas")}`
          : "Filiais e CNPJs da organização"
      }
      actions={
        denied ? undefined : (
          <>
            <D4CfgRefresh label="Unidades" onClick={onRetry} busy={refreshing} />
            {createBtn}
          </>
        )
      }
      foot="As unidades servem de base para o preço por unidade dos produtos e para a divisão das cotas."
    >
      {total > 0 ? (
        <D4CfgToolbar>
          <D4CfgSearch value={search} onChange={onSearch} placeholder="Buscar unidade" />
        </D4CfgToolbar>
      ) : null}

      {loading ? (
        <D4State kind="loading" icon={IconBuilding} title="Carregando unidades" headingLevel={3} />
      ) : denied ? (
        <D4State
          kind="denied"
          title="Sem acesso às unidades"
          text="Você não tem permissão para ver as unidades. Peça a um administrador."
          headingLevel={3}
        />
      ) : error ? (
        <D4State
          kind="error"
          title="Não deu para carregar as unidades"
          text={D4_GENERIC_ERROR_TEXT}
          headingLevel={3}
          actions={
            <button type="button" className="d4-btn d4-s2-soft" onClick={onRetry}>
              Tentar de novo
            </button>
          }
        />
      ) : total === 0 ? (
        <D4State
          icon={IconBuilding}
          title="Nenhuma unidade cadastrada"
          text="Cadastre filiais ou CNPJs para ter preço e volume próprios por unidade."
          headingLevel={3}
          actions={createBtn}
        />
      ) : rows.length === 0 ? (
        <D4State
          icon={IconSearch}
          title={`Nada encontrado para “${search.trim()}”`}
          text="Confira a grafia ou limpe a busca para ver todas as unidades."
          headingLevel={3}
          actions={
            <button type="button" className="d4-btn d4-s2-soft" onClick={() => onSearch("")}>
              Limpar busca
            </button>
          }
        />
      ) : (
        <div className="d4-stbl-wrap">
          <table className="d4-stbl d4-s2-tbl" data-d4-wide aria-label="Unidades">
            <thead>
              <tr>
                <th scope="col">Unidade</th>
                <th scope="col">Razão social</th>
                <th scope="col">CNPJ</th>
                <th scope="col">Situação</th>
                <th scope="col">
                  <span className="d4-sr">Ações</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id} data-d4-off={u.active ? undefined : ""}>
                  <td className="d4-stbl-main">
                    <span className="d4-scell">
                      <span className="d4-scard-ic" aria-hidden>
                        <IconBuilding />
                      </span>
                      <span className="d4-scell-t">
                        <strong className="d4-scell-name">{u.name}</strong>
                        <span className="d4-meta">{u.address || "Sem endereço"}</span>
                      </span>
                    </span>
                  </td>
                  <td data-l="Razão social" data-d4-void={u.legalName ? undefined : ""}>{u.legalName || "—"}</td>
                  <td data-l="CNPJ" className="d4-num" data-d4-void={u.taxId ? undefined : ""}>
                    {u.taxId || "—"}
                  </td>
                  <td data-l="Situação">
                    <D4Badge tone={u.active ? "success" : "neutral"}>{u.active ? "Ativa" : "Inativa"}</D4Badge>
                  </td>
                  <td className="d4-stbl-act">
                    <button type="button" className="d4-btn d4-s2-soft" onClick={() => onEdit(u.id)}>
                      <IconPencil aria-hidden />
                      Editar<span className="d4-sr"> {u.name}</span>
                    </button>
                    <D4S2Menu
                      name={u.name}
                      items={
                        u.active
                          ? [
                              {
                                label: "Desativar",
                                description: "A unidade fica como inativa",
                                icon: IconTrash,
                                tone: "danger",
                                onSelect: () => onDeactivate(u.id),
                              },
                            ]
                          : []
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </D4SettingsCard>
  );
}
