"use client";

import * as React from "react";
import { IconLayoutKanban } from "@tabler/icons-react";

import { D4Dot } from "./d4-tag-select";
import { D4MultiSelect, D4Select, type D4SelectProps } from "./d4-select";
import type { D4Option } from "./d4-option-list";

export interface D4StageChoice {
  id: string;
  name: string;
  /** Cor da etapa: paleta D4 ou `#rrggbb`. */
  color?: string | null;
}
export interface D4PipelineChoice {
  id: string;
  name: string;
  stages: readonly D4StageChoice[];
}

type Shared = Omit<D4SelectProps, "options" | "value" | "onValueChange" | "searchable"> & {
  pipelines: readonly D4PipelineChoice[];
  /** `pipeline`: escolhe só o funil ("N etapas"). Padrão: etapa. */
  mode?: "stage" | "pipeline";
  /** Padrão: busca quando houver mais de 6 opções. */
  searchable?: boolean;
};
export type D4StageSelectProps = Shared &
  (
    | { multiple?: false; value?: string | null; onValueChange?: (value: string) => void }
    | { multiple: true; value: readonly string[]; onValueChange?: (value: string[]) => void }
  );

export function d4StageOptions(pipelines: readonly D4PipelineChoice[], mode: "stage" | "pipeline" = "stage"): D4Option[] {
  if (mode === "pipeline")
    return pipelines.map((p) => ({
      value: p.id,
      label: p.name,
      icon: <IconLayoutKanban />,
      description: p.stages.length === 1 ? "1 etapa" : `${p.stages.length} etapas`,
    }));
  // Com um funil só, o título do grupo não informa nada.
  const grouped = pipelines.length > 1;
  return pipelines.flatMap((p) =>
    p.stages.map((s) => ({ value: s.id, label: s.name, icon: <D4Dot color={s.color} />, group: grouped ? p.name : undefined })),
  );
}

/** Escolha de funil ou de etapa (etapas agrupadas por funil, com a cor da etapa). */
export function D4StageSelect(props: D4StageSelectProps) {
  const { pipelines, mode = "stage", searchable, multiple, value, onValueChange, ...rest } = props;
  const options = d4StageOptions(pipelines, mode);
  const search = searchable ?? options.length > 6;
  const title = rest.title ?? (mode === "pipeline" ? "Funil" : "Etapa");
  const common = {
    ...rest,
    options,
    searchable: search,
    title,
    searchPlaceholder: mode === "pipeline" ? "Buscar funil…" : "Buscar etapa…",
    placeholder: rest.placeholder ?? (mode === "pipeline" ? "Escolher funil" : "Escolher etapa"),
  };
  return multiple ? (
    <D4MultiSelect {...common} value={value as readonly string[]} onValueChange={onValueChange as (v: string[]) => void} />
  ) : (
    <D4Select {...common} value={value as string | null | undefined} onValueChange={onValueChange as (v: string) => void} />
  );
}
