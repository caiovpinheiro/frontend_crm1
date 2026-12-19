"use client";

/*
 * Aba "Departamentos" do menu do responsável na nova interface (D4).
 *
 * Transferir para departamento solta o responsável atual e aciona a
 * distribuição do destino; por isso escolhe primeiro e confirma no botão
 * (diferente da aba Pessoas, que atribui no clique).
 */

import { useMemo, useState } from "react";
import { IconCheck } from "@tabler/icons-react";

import { useDepartments } from "@/features/conversations-settings/hooks/use-departments";
import { useTransferConversation } from "@/features/inbox-v2/hooks";

import { DealOwnerScopeChoice } from "./deal-owner-scope-choice";

interface AssigneeDepartmentsD4Props {
  conversationId: string;
  currentDepartmentId: string | null;
  filter: string;
  onDone: () => void;
}

export function AssigneeDepartmentsD4({
  conversationId,
  currentDepartmentId,
  filter,
  onDone,
}: AssigneeDepartmentsD4Props) {
  const { data: departments = [], isLoading, isError } = useDepartments();
  const transfer = useTransferConversation();
  const [picked, setPicked] = useState<string | null>(null);
  // null = regra do departamento de destino.
  const [keepOwner, setKeepOwner] = useState<boolean | null>(null);

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return departments.filter((d) => d.name.toLowerCase().includes(q));
  }, [departments, filter]);

  const target = departments.find((d) => d.id === picked) ?? null;
  const keepDealOwner = keepOwner ?? target?.keepDealOwner === true;

  return (
    <>
      <div role="radiogroup" aria-label="Departamentos" className="d4-own-list">
        {isLoading ? <p className="d4-own-empty">Carregando…</p> : null}
        {isError ? (
          <p className="d4-own-empty">Não foi possível carregar os departamentos.</p>
        ) : null}
        {!isLoading && !isError && filtered.length === 0 ? (
          <p className="d4-own-empty">
            {departments.length === 0 ? "Nenhum departamento cadastrado." : "Nenhum departamento encontrado."}
          </p>
        ) : null}
        {filtered.map((d) => (
          <button
            key={d.id}
            type="button"
            role="radio"
            aria-checked={picked === d.id}
            className="d4-menu-item d4-own-item"
            disabled={transfer.isPending}
            onClick={() => {
              setPicked(d.id);
              // Novo destino: a pergunta do negócio volta ao padrão dele.
              setKeepOwner(null);
            }}
          >
            <span
              aria-hidden
              className="d4-own-dot"
              style={{ backgroundColor: d.color || "var(--muted-foreground)" }}
            />
            <span className="d4-menu-t">
              <span>
                {d.name}
                {d.id === currentDepartmentId ? " (atual)" : ""}
              </span>
            </span>
            {picked === d.id ? <IconCheck className="d4-own-ck" aria-hidden /> : null}
          </button>
        ))}
      </div>
      {target ? (
        <div className="d4-own-go">
          <DealOwnerScopeChoice
            keepDealOwner={keepDealOwner}
            onChange={setKeepOwner}
            disabled={transfer.isPending}
          />
          <p className="d4-xfer-sub">Quem estiver disponível no departamento assume a conversa.</p>
          <button
            type="button"
            className="d4-btn d4-btn-primary"
            disabled={transfer.isPending}
            onClick={() =>
              transfer.mutate(
                { conversationId, departmentId: target.id, keepDealOwner },
                { onSuccess: onDone },
              )
            }
          >
            {transfer.isPending ? "Transferindo…" : `Transferir para ${target.name}`}
          </button>
        </div>
      ) : null}
    </>
  );
}
