"use client";

/**
 * "Motivo da perda" na nova interface (D4): funil → motivo, na lista padrão.
 * Mesmas chamadas e mesmo cache de `DealLostReasonField`; grava só o texto.
 */
import { useId, useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { IconChevronLeft, IconChevronRight, IconX } from "@tabler/icons-react";
import { toast } from "sonner";

import { D4ChoiceLayer, D4OptionList, useD4Choice } from "@/components/crm/d4";
import { D4FichaButton, D4FichaList, D4FichaRow, type D4FichaView } from "@/components/crm/d4/d4-ficha";
import { D4EditError } from "@/components/crm/fields/inline-editor-d4";
import { updateDeal } from "@/features/pipeline-v2/api/deals";
import { usePipelines } from "@/features/pipeline-v2/hooks";
import { dealDetailKey } from "@/features/pipeline-v2/hooks/use-deal-detail";
import { usePipelineLossReasons } from "@/features/pipeline-v2/hooks/use-pipeline-loss-reasons";

export function DealLostReasonD4({ dealId, value, view }: { dealId: string; value?: string | null; view?: D4FichaView }) {
  const qc = useQueryClient();
  const errId = useId();
  const anchor = useRef<HTMLButtonElement>(null);
  const choice = useD4Choice(anchor);
  const [pipeline, setPipeline] = useState<{ id: string; name: string } | null>(null);

  const funis = usePipelines(choice.open);
  const motivos = usePipelineLossReasons(pipeline?.id ?? null, { enabled: choice.open && pipeline !== null });

  const close = () => {
    choice.close();
    setPipeline(null);
  };
  const save = useMutation({
    mutationFn: (lostReason: string | null) => updateDeal(dealId, { lostReason }),
    onSuccess: (_data, lostReason) => {
      void qc.invalidateQueries({ queryKey: dealDetailKey(dealId) });
      void qc.invalidateQueries({ queryKey: ["pipeline-board"] });
      toast.success(lostReason?.trim() ? "Motivo da perda atualizado" : "Motivo da perda removido");
    },
  });
  const display = value?.trim() || "";

  return (
    <>
      <D4FichaList view={view}>
        <D4FichaRow label="Motivo da perda" wide empty={!display}>
          <span className="d4-ficha-lost">
            <button
              ref={anchor}
              type="button"
              aria-label={display ? `Motivo da perda: ${display}. Trocar` : "Adicionar motivo da perda"}
              aria-haspopup="dialog"
              aria-expanded={choice.open}
              aria-describedby={save.isError ? errId : undefined}
              disabled={save.isPending}
              onClick={() => (choice.open ? close() : choice.show())}
            >
              {display || "Adicionar motivo"}
            </button>
            {display ? (
              <D4FichaButton label="Limpar motivo" disabled={save.isPending} onClick={() => save.mutate(null)}>
                <IconX aria-hidden />
              </D4FichaButton>
            ) : null}
          </span>
          {save.isError ? (
            <D4EditError id={errId} message={save.error instanceof Error ? save.error.message : "Falha ao salvar motivo"} />
          ) : null}
        </D4FichaRow>
      </D4FichaList>
      <D4ChoiceLayer
        {...choice.layer}
        onClose={close}
        anchor={anchor}
        label="Motivo da perda"
        title={
          pipeline ? (
            <button type="button" className="d4-ficha-back" onClick={() => setPipeline(null)}>
              <IconChevronLeft aria-hidden />
              {pipeline.name}
            </button>
          ) : (
            "Selecione o funil"
          )
        }
      >
        {pipeline ? (
          <D4OptionList
            key={pipeline.id}
            label="Motivo da perda"
            wrapLabels
            options={(motivos.data?.reasons ?? []).map((r) => ({ value: r.label, label: r.label }))}
            value={display || null}
            loading={motivos.isLoading}
            error={motivos.isError ? "Não foi possível carregar os motivos." : undefined}
            onRetry={() => void motivos.refetch()}
            emptyText="Este funil não tem motivos cadastrados em Configurações → Pipeline."
            onValueChange={(label) => {
              close();
              save.mutate(label);
            }}
          />
        ) : (
          <D4OptionList
            key="funis"
            label="Funis"
            options={(funis.data ?? []).map((p) => ({
              value: p.id,
              label: p.name,
              trailing: <IconChevronRight aria-hidden size={14} />,
            }))}
            value={null}
            loading={funis.isLoading}
            error={funis.isError ? "Não foi possível carregar os funis." : undefined}
            onRetry={() => void funis.refetch()}
            emptyText="Nenhum funil disponível para o seu usuário."
            onValueChange={(id) => {
              const p = funis.data?.find((x) => x.id === id);
              if (p) setPipeline({ id: p.id, name: p.name });
            }}
          />
        )}
      </D4ChoiceLayer>
    </>
  );
}
