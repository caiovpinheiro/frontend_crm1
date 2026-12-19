"use client";

import { useState } from "react";
import { Copy } from "lucide-react";

import { ButtonGlass } from "@/components/crm/button-glass";
import {
  FormDialog,
  FormDialogIcon,
  formControlClass,
  formDialogCancelClass,
  formDialogPrimaryClass,
  formLabelClass,
} from "@/components/ui/form-dialog";
import { useDuplicateDeal, usePipelines } from "@/features/pipeline-v2/hooks";
import { SelectSwitch } from "@/components/crm/d4/d4-select-switch";

export function DuplicateDealDialog({
  open,
  onOpenChange,
  dealId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dealId: string | null;
}) {
  const { data: pipelines = [] } = usePipelines(open);
  const duplicate = useDuplicateDeal();
  const [pipelineId, setPipelineId] = useState("");
  const [stageId, setStageId] = useState("");

  const stages = (pipelines.find((p) => p.id === pipelineId)?.stages ?? []).filter(
    (stage) => !stage.isWon && !stage.isLost,
  );

  function close() {
    setPipelineId("");
    setStageId("");
    onOpenChange(false);
  }

  return (
    <FormDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) close();
        else onOpenChange(true);
      }}
      title="Duplicar negócio"
      description="O novo negócio nasce em aberto, com o mesmo contato e sem os dados comerciais do original."
      size="md"
      icon={
        <FormDialogIcon>
          <Copy className="size-4" />
        </FormDialogIcon>
      }
      footer={
        <>
          <ButtonGlass variant="glass" className={formDialogCancelClass} onClick={close}>
            Cancelar
          </ButtonGlass>
          <ButtonGlass
            variant="primary"
            className={formDialogPrimaryClass}
            disabled={!dealId || !pipelineId || !stageId || duplicate.isPending}
            onClick={() => {
              if (!dealId || !pipelineId || !stageId) return;
              duplicate.mutate(
                { dealId, pipelineId, stageId },
                { onSuccess: () => close() },
              );
            }}
          >
            Duplicar
          </ButtonGlass>
        </>
      }
    >
      <span className={formLabelClass}>Funil</span>
      <SelectSwitch
        className={formControlClass}
        d4Label="Funil"
        d4ClassName="w-full"
        value={pipelineId}
        onValueChange={(v) => {
          setPipelineId(v);
          setStageId("");
        }}
        options={[{ value: "", label: "Selecione" }, ...pipelines.map((pipeline) => ({ value: pipeline.id, label: pipeline.name }))]}
      />
      <span className={`${formLabelClass} mt-4`}>Etapa</span>
      <SelectSwitch
        className={formControlClass}
        d4Label="Etapa"
        d4ClassName="w-full"
        value={stageId}
        disabled={!pipelineId}
        onValueChange={setStageId}
        options={[{ value: "", label: "Selecione" }, ...stages.map((stage) => ({ value: stage.id, label: stage.name }))]}
      />
    </FormDialog>
  );
}
