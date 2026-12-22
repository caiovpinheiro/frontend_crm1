"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { D4Select } from "@/components/crm/d4/d4-select";
import { useUiD4Active } from "@/hooks/use-ui-d4-active";
import { apiUrl } from "@/lib/api";

/**
 * Seletor da Unidade (filial) do negócio. Alterar a unidade dispara:
 *   - relist de cotas disponíveis (`cotas-disponiveis`)
 *   - relist de produtos do deal (o preço aplicado ao ADICIONAR produtos
 *     passa a considerar a ProductOffer da nova unidade — itens já
 *     adicionados mantêm o preço original)
 *
 * Compacto: 1 linha, exibe unidade atual + dropdown. Sem unidade, o
 * matching de cotas cai em "somente cotas globais" (categoria sem unidade).
 */
export function DealOrgUnitSection({
  dealId,
  currentUnitId,
}: {
  dealId: string;
  currentUnitId: string | null;
}) {
  const queryClient = useQueryClient();
  const d4 = useUiD4Active();
  type UnitOption = { id: string; name: string };

  const { data: units = [] } = useQuery({
    queryKey: ["quotas-org-units"],
    queryFn: async () => {
      const res = await fetch(apiUrl(`/api/org-units`));
      if (!res.ok) return [] as UnitOption[];
      const data = (await res.json()) as {
        items?: UnitOption[];
        orgUnits?: UnitOption[];
      };
      return data.items ?? data.orgUnits ?? [];
    },
  });

  const updateMut = useMutation({
    mutationFn: async (orgUnitId: string | null) => {
      const res = await fetch(apiUrl(`/api/deals/${dealId}`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orgUnitId }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { message?: string };
        throw new Error(data.message || "Falha ao atualizar unidade.");
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["deal", dealId] });
      queryClient.invalidateQueries({ queryKey: ["deal-quotas-available", dealId] });
      queryClient.invalidateQueries({ queryKey: ["deal-quotas", dealId] });
      queryClient.invalidateQueries({ queryKey: ["deal-products", dealId] });
      toast.success("Unidade atualizada.");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="flex items-center gap-3 px-4 py-3">
        <span className="text-sm font-bold text-foreground">Unidade</span>
        <div className="flex-1" />
        {d4 ? (
          <D4Select
            aria-label="Unidade"
            className="max-w-[220px]"
            disabled={updateMut.isPending}
            value={currentUnitId ?? ""}
            onValueChange={(v) => updateMut.mutate(v || null)}
            options={[
              { value: "", label: "— Sem unidade —" },
              ...units.map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
        ) : (
          <select
            value={currentUnitId ?? ""}
            disabled={updateMut.isPending}
            onChange={(e) => updateMut.mutate(e.target.value || null)}
            className="h-8 max-w-[220px] rounded-lg border border-border bg-[var(--color-bg-subtle)] px-2 text-[13px] font-medium text-foreground"
          >
            <option value="">— Sem unidade —</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {!currentUnitId && (
        <div className="border-t border-border px-4 py-2 text-[11px] text-muted-foreground">
          Defina a unidade para aplicar o preço da oferta e ver as cotas
          alocadas para essa filial.
        </div>
      )}
    </div>
  );
}
