"use client";

/**
 * Cotas e descontos do negócio na nova interface (D4). Mesmas chamadas e regras da
 * versão atual (`DealQuotasClassic`, em sidebar.tsx); só muda o desenho.
 * CSS: src/styles/d4-ficha-produtos.css.
 */
import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { IconPlus, IconTag, IconX } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4Badge } from "@/components/crm/d4/d4-deal-pieces";
import { D4FichaBlock, D4FichaButton } from "@/components/crm/d4/d4-ficha";
import { D4ListSkeleton } from "@/components/crm/d4/d4-skeleton";
import { D4State } from "@/components/crm/d4/d4-state";
import { apiUrl } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";

import {
  formatDiscount,
  formatValidity,
  type AvailableQuota,
  type LinkedQuota,
  type QuotasResponse,
} from "./sidebar";

const STATUS: Record<LinkedQuota["status"], { label: string; tone: "info" | "warning" | "success" | "neutral" | "danger" }> = {
  SELECTED: { label: "Selecionada", tone: "info" },
  RESERVED: { label: "Reservada", tone: "warning" },
  CONSUMED: { label: "Consumida", tone: "success" },
  RETURNED: { label: "Devolvida", tone: "neutral" },
  EXPIRED: { label: "Expirada", tone: "danger" },
};

export function DealQuotasD4({ dealId }: { dealId: string }) {
  const queryClient = useQueryClient();
  const [showAdd, setShowAdd] = React.useState(false);

  const linkedKey = ["deal-quotas", dealId] as const;
  const availableKey = ["deal-quotas-available", dealId] as const;

  const { data: linkedData, isPending, isError, refetch } = useQuery({
    queryKey: linkedKey,
    queryFn: async (): Promise<QuotasResponse> => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/quotas`));
      if (!res.ok) return { items: [], priceFullSnapshot: null, priceFinalSnapshot: null };
      return (await res.json()) as QuotasResponse;
    },
  });
  const linked = linkedData?.items ?? [];

  const { data: available = [] } = useQuery({
    queryKey: availableKey,
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/cotas-disponiveis`));
      if (!res.ok) return [] as AvailableQuota[];
      const data = (await res.json()) as { quotas: AvailableQuota[] };
      return data.quotas;
    },
    enabled: showAdd,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: linkedKey });
    queryClient.invalidateQueries({ queryKey: availableKey });
    queryClient.invalidateQueries({ queryKey: ["deal", dealId] });
  };

  const selectMutation = useMutation({
    mutationFn: async (quotaId: string) => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/quotas`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quotaId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string; code?: string };
        throw new Error(data.message || "Falha ao vincular cota.");
      }
    },
    onSuccess: () => {
      invalidate();
      setShowAdd(false);
      toast.success("Cota vinculada.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const removeMutation = useMutation({
    mutationFn: async (quotaId: string) => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}/quotas/${quotaId}`), { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || "Falha ao remover cota.");
      }
    },
    onSuccess: () => {
      invalidate();
      toast.success("Cota removida.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const priceFull = linkedData?.priceFullSnapshot ?? null;
  const priceFinal = linkedData?.priceFinalSnapshot ?? null;
  const hasDiscount = priceFull !== null && priceFinal !== null && priceFinal < priceFull;

  return (
    <D4FichaBlock title="Cotas e descontos" icon={<IconTag />} meta={linked.length > 0 ? <span>{linked.length}</span> : undefined}>
      <div className="d4-prod">
        <div className="d4-prod-bar">
          <span className="d4-prod-count" />
          <button
            type="button"
            className="d4-btn d4-prod-add"
            onClick={() => setShowAdd((v) => !v)}
            aria-label={showAdd ? "Fechar busca de cota" : "Adicionar cota"}
            aria-expanded={showAdd}
          >
            {showAdd ? <IconX aria-hidden /> : <IconPlus aria-hidden />}
            <span>{showAdd ? "Fechar" : "Adicionar"}</span>
          </button>
        </div>

        {showAdd ? (
          <div className="d4-prod-add-pane">
            {available.length === 0 ? (
              <p className="d4-ficha-none d4-prod-none">Nenhuma cota disponível.</p>
            ) : (
              <ul className="d4-prod-opts">
                {available.map((q) => (
                  <li key={q.id}>
                    <button
                      type="button"
                      className="d4-prod-opt"
                      disabled={q.linked || selectMutation.isPending}
                      onClick={() => selectMutation.mutate(q.id)}
                    >
                      <span className="d4-prod-opt-t">
                        <b>{q.categoryName ?? q.name}</b>
                        {q.balance !== null && q.balance <= 3 && q.balance > 0 ? (
                          <em>
                            {q.balance} restante{q.balance === 1 ? "" : "s"}
                          </em>
                        ) : null}
                        <small>
                          {q.balance === null ? "Ilimitada" : `Saldo ${q.balance}`}
                          {" • "}
                          {formatValidity(q.validTo)}
                          {q.exclusionGroup ? ` • grupo ${q.exclusionGroup}` : ""}
                          {q.maxStacks > 1 ? ` • combina até ${q.maxStacks}` : ""}
                        </small>
                      </span>
                      <span className="d4-prod-price">− {formatDiscount(q.discountType, q.discountValue)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {isPending ? (
          <D4ListSkeleton rows={1} label="Carregando cotas…" />
        ) : isError ? (
          <div className="d4-prod-state">
            <D4State
              kind="error"
              headingLevel={4}
              title="Não deu para carregar as cotas"
              text="Confira a conexão e tente de novo."
              actions={
                <button type="button" className="d4-btn" onClick={() => void refetch()}>
                  Tentar de novo
                </button>
              }
            />
          </div>
        ) : linked.length === 0 ? (
          <div className="d4-prod-state">
            <D4State kind="empty" icon={IconTag} headingLevel={4} title="Nenhuma cota vinculada." text="Use Adicionar para aplicar uma cota de desconto." />
          </div>
        ) : (
          <>
            <ul className="d4-prod-list">
              {linked.map((dq) => {
                const status = STATUS[dq.status];
                return (
                  <li key={dq.id} className="d4-prod-item">
                    <div className="d4-prod-row" data-quota>
                      <span className="d4-prod-tile" data-static aria-hidden>
                        <IconTag aria-hidden />
                      </span>
                      <div className="d4-prod-info">
                        <p className="d4-prod-name" title={dq.quota.name}>
                          {dq.quota.name}
                        </p>
                        <p className="d4-prod-sub">
                          <span className="d4-prod-disc">− {formatDiscount(dq.typeSnapshot, dq.valueSnapshot)}</span>
                          <D4Badge tone={status.tone}>{status.label}</D4Badge>
                          {dq.expiresAt && dq.status === "RESERVED" ? (
                            <span>Reserva até {new Date(dq.expiresAt).toLocaleString("pt-BR")}</span>
                          ) : null}
                        </p>
                      </div>
                      {dq.status !== "RETURNED" && dq.status !== "EXPIRED" ? (
                        <div className="d4-prod-acts">
                          <D4FichaButton
                            label={`Remover cota ${dq.quota.name}`}
                            disabled={removeMutation.isPending}
                            onClick={() => removeMutation.mutate(dq.quotaId)}
                          >
                            <IconX aria-hidden />
                          </D4FichaButton>
                        </div>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
            {hasDiscount ? (
              <div className="d4-prod-sum">
                <p>
                  <span>Preço cheio</span>
                  <s>{formatCurrency(priceFull!)}</s>
                </p>
                <p data-final>
                  <span>Preço final</span>
                  <b>{formatCurrency(priceFinal!)}</b>
                </p>
              </div>
            ) : null}
          </>
        )}
      </div>
    </D4FichaBlock>
  );
}
