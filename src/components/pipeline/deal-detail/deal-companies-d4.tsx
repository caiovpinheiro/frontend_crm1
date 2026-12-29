"use client";

/**
 * Empresas do negócio na nova interface (D4). Mesmas chamadas e regras da versão
 * atual (`DealCompaniesClassic`): vincular, tornar principal, editar, remover e enviar
 * os dados para o chat. Só muda o desenho. CSS: src/styles/d4-ficha.css.
 */
import * as React from "react";
import {
  IconBuildingSkyscraper,
  IconPencil,
  IconPlus,
  IconSend,
  IconStar,
  IconStarFilled,
  IconX,
} from "@tabler/icons-react";
import { toast } from "sonner";

import { EditCompanyDialog } from "@/components/companies/edit-company-dialog";
import { D4Field, D4Input } from "@/components/crm/d4/d4-field";
import { D4FichaBlock, D4FichaButton, D4FichaList, D4FichaRow } from "@/components/crm/d4/d4-ficha";
import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { useCompanies } from "@/features/directory-v2/hooks";
import { insertComposerText } from "@/lib/composer-insert";
import { formatPhoneDisplay } from "@/lib/phone";

import { cityState, companyMessage, useDealCompanies } from "./deal-companies-section";

function CompanySearchD4({
  linkedIds,
  busy,
  onPick,
}: {
  linkedIds: Set<string>;
  busy: boolean;
  onPick: (companyId: string) => void;
}) {
  const [q, setQ] = React.useState("");
  const search = q.trim();
  const list = useCompanies({ search: search || undefined, perPage: 8 });
  const results = list.data?.items ?? [];
  return (
    <div className="d4-co-add">
      <D4Field label="Buscar empresa">
        <D4Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar empresa pelo nome"
        />
      </D4Field>
      {list.isLoading ? (
        <p className="d4-ficha-none">Carregando…</p>
      ) : results.length === 0 ? (
        <p className="d4-ficha-none">{search ? "Nenhuma empresa com esse nome." : "Nenhuma empresa cadastrada."}</p>
      ) : (
        <ul className="d4-co-opts" aria-label="Empresas encontradas">
          {results.map((c) => {
            const linked = linkedIds.has(c.id);
            const where = cityState(c);
            return (
              <li key={c.id}>
                <button type="button" className="d4-co-opt" disabled={linked || busy} onClick={() => onPick(c.id)}>
                  <span className="d4-co-opt-n">{c.name}</span>
                  <span className="d4-co-opt-d">
                    {linked ? "Já vinculada" : [where, c.size ? `CNPJ ${c.size}` : null].filter(Boolean).join(" · ") || "—"}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export function DealCompaniesD4({ dealId }: { dealId: string }) {
  const [open, setOpen] = React.useState(true);
  const { queryClient, key, items, showAdd, setShowAdd, editingId, setEditingId, link, makePrimary, unlink, editing, linkedIds } =
    useDealCompanies(dealId);

  return (
    <D4FichaBlock
      title="Empresas do negócio"
      icon={<IconBuildingSkyscraper />}
      meta={items.length > 0 ? <span>{items.length}</span> : undefined}
      open={open}
      onToggle={() => setOpen((v) => !v)}
      actions={
        <D4FichaButton
          label={showAdd ? "Fechar busca de empresa" : "Adicionar empresa"}
          data-active={showAdd || undefined}
          onClick={() => {
            setOpen(true);
            setShowAdd((v) => !v);
          }}
        >
          {showAdd ? <IconX aria-hidden /> : <IconPlus aria-hidden />}
        </D4FichaButton>
      }
    >
      {showAdd ? (
        <CompanySearchD4 linkedIds={linkedIds} busy={link.isPending} onPick={(id) => link.mutate(id)} />
      ) : null}

      {items.length === 0 ? (
        showAdd ? null : <p className="d4-ficha-none">Nenhuma empresa vinculada.</p>
      ) : (
        <ul className="d4-co-list" aria-label="Empresas vinculadas">
          {items.map((item) => {
            const c = item.company;
            const place = [c.address?.trim(), cityState(c)].filter(Boolean).join(" — ");
            return (
              <li key={item.companyId} className="d4-co">
                <div className="d4-co-head">
                  <strong className="d4-co-name" title={c.name}>
                    {c.name}
                  </strong>
                  {item.isPrimary ? (
                    <D4Badge tone="warning" icon={<IconStarFilled aria-hidden />}>
                      Principal
                    </D4Badge>
                  ) : null}
                </div>
                {c.cnpj || c.phone || c.email || place ? (
                  <D4FichaList>
                    {c.cnpj ? <D4FichaRow label="CNPJ" wide>{c.cnpj}</D4FichaRow> : null}
                    {c.phone ? <D4FichaRow label="Telefone" wide>{formatPhoneDisplay(c.phone) || c.phone}</D4FichaRow> : null}
                    {c.email ? (
                      <D4FichaRow label="E-mail" wide>
                        {c.email}
                      </D4FichaRow>
                    ) : null}
                    {place ? (
                      <D4FichaRow label="Endereço" wide>
                        {place}
                        {c.cep ? ` · CEP ${c.cep}` : ""}
                      </D4FichaRow>
                    ) : null}
                  </D4FichaList>
                ) : null}
                <div className="d4-co-acts">
                  <button
                    type="button"
                    className="d4-btn"
                    data-variant="ghost"
                    title="Coloca os dados da empresa no chat para revisar e enviar"
                    onClick={() => {
                      insertComposerText(companyMessage(c));
                      toast.success("Dados da empresa no chat — confira e envie.");
                    }}
                  >
                    <IconSend aria-hidden /> Enviar dados
                  </button>
                  {!item.isPrimary ? (
                    <button
                      type="button"
                      className="d4-btn"
                      data-variant="ghost"
                      disabled={makePrimary.isPending}
                      onClick={() => makePrimary.mutate(item.companyId)}
                    >
                      <IconStar aria-hidden /> Tornar principal
                    </button>
                  ) : null}
                  <button type="button" className="d4-btn" data-variant="ghost" onClick={() => setEditingId(item.companyId)}>
                    <IconPencil aria-hidden /> Editar
                  </button>
                  <button
                    type="button"
                    className="d4-btn"
                    data-variant="ghost"
                    disabled={unlink.isPending}
                    onClick={() => unlink.mutate(item.companyId)}
                  >
                    <IconX aria-hidden /> Remover
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <EditCompanyDialog
        company={editingId ? (editing.data ?? null) : null}
        onClose={() => setEditingId(null)}
        onSaved={() => void queryClient.invalidateQueries({ queryKey: key })}
      />
    </D4FichaBlock>
  );
}
