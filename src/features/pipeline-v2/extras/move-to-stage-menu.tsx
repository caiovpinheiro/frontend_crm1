"use client";

/*
 * MoveToStageMenu — corpo compartilhado do menu "Mover para" que
 * permite trocar de ESTÁGIO (funil atual) e também de PIPELINE (drill-
 * down "Outro funil"). Reusado pelos vários entry points de mudança
 * de fase (kanban sidebar, card move, inbox, sales hub, bulk, etc.),
 * garantindo comportamento idêntico e evitando divergência.
 *
 * Cada caller mantém o próprio trigger/popover (design local) e apenas
 * embute este corpo. As decisões UX (1A do plano):
 *  - Vista inicial: estágios do funil atual + item "Outro funil".
 *  - Vista drill-down: lista de funis (exceto o atual) → estágios.
 *  - Botão "voltar" retorna à vista inicial.
 *
 * O callback `onSelect(stageId, pipelineId)` recebe também o pipeline
 * do estágio destino — o caller pode usar para roteamento de motivo
 * de perda, invalidação de cache, etc.
 */

import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import { IconArrowRight, IconCircleX, IconSearch, IconTrophy } from "@tabler/icons-react";
import * as React from "react";

import { daysSinceD4 } from "@/components/crm/d4/format";
import { usePipelines } from "@/features/pipeline-v2/hooks";
import type { PipelineListStageDto } from "@/features/pipeline-v2/api";
import { cn } from "@/lib/utils";

export interface MoveToStageMenuStage {
  id: string;
  name: string;
  color?: string | null;
  position?: number;
  isWon?: boolean;
  isLost?: boolean;
}

interface MoveToStageMenuProps {
  /** Estágios do funil ATUAL, na ordem em que devem aparecer. */
  stages: MoveToStageMenuStage[];
  currentStageId: string | null;
  /** Pipeline atualmente aberto — omitido do drill-down. */
  currentPipelineId: string | null;
  /**
   * Chamado quando o usuário seleciona um estágio. `pipelineId` é o
   * funil do estágio escolhido (útil para roteamento de motivo de
   * perda por funil e invalidação de cache cross-pipeline).
   */
  onSelect: (stageId: string, pipelineId: string | null) => void;
  isPending?: boolean;
  /** Classes extras para o container raiz do menu. */
  className?: string;
  /**
   * Cabeçalho opcional (título/contador). Quando não fornecido, o
   * corpo é renderizado direto — cada caller pode manter o próprio
   * cabeçalho no popover externo.
   */
  header?: React.ReactNode;
  /** Habilita/desabilita a seção "Outro funil". Default: true. */
  enableCrossPipeline?: boolean;
  /**
   * Nova interface (protótipo, seletor de etapa): nome do funil com "etapa
   * X de N", busca, etapas abertas em linha do tempo e Ganho/Perdido no pé.
   */
  variant?: "d4";
  /** Nova interface: entrada do negócio na etapa atual (ISO). Sem a data, a linha diz só "atual". */
  stageEnteredAt?: string | null;
}

/**
 * Altura máxima da lista rolável (etapas ou funis). É o ÚNICO ponto de
 * rolagem do menu: o container externo dos callers não deve ter
 * `max-h`/`overflow-y-auto` próprio — senão aparecem duas barras e o
 * item "Outro funil…" (fora da lista) fica escondido abaixo da dobra.
 */
const MENU_LIST_MAX_H = "max-h-[min(380px,55vh)]";

/** Altura máxima aproximada do menu inteiro (cabeçalho + lista + "Outro funil…"). */
export const MOVE_TO_STAGE_MENU_MAX_HEIGHT = 460;

/**
 * Etapas do funil para mover negócios: as recebidas do board + as que o
 * board não trouxe, vindas de `GET /api/pipelines` (mesma permissão por
 * etapa, já em cache). Com filtro de etapa o board do servidor devolve só
 * as etapas filtradas — sem isto, menu "Mover" e detecção de Perdido
 * (motivo da perda) ficavam restritos às etapas do filtro.
 */
export function usePipelineMoveStages<T extends MoveToStageMenuStage>(
  pipelineId: string | null,
  stages: readonly T[],
): (T | MoveToStageMenuStage)[] {
  const { data: pipelines } = usePipelines(!!pipelineId);
  return React.useMemo(() => {
    const pipe = pipelineId ? pipelines?.find((p) => p.id === pipelineId) : undefined;
    const extra: MoveToStageMenuStage[] = [];
    if (pipe?.stages?.length) {
      const known = new Set(stages.map((s) => s.id));
      for (const s of pipe.stages) {
        if (known.has(s.id)) continue;
        extra.push({
          id: s.id,
          name: s.name,
          color: s.color,
          position: s.position,
          isWon: s.isWon,
          isLost: s.isLost,
        });
      }
    }
    if (extra.length === 0) return [...stages];
    return [...stages, ...extra].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  }, [pipelineId, pipelines, stages]);
}

export function MoveToStageMenu({
  stages,
  currentStageId,
  currentPipelineId,
  onSelect,
  isPending,
  className,
  header,
  enableCrossPipeline = true,
  variant,
  stageEnteredAt,
}: MoveToStageMenuProps) {
  const d4 = variant === "d4";
  const [q, setQ] = React.useState("");
  const [view, setView] = React.useState<
    | { kind: "root" }
    | { kind: "pipelines" }
    | { kind: "stages"; pipelineId: string; pipelineName: string }
  >({ kind: "root" });

  const { data: pipelines = [], isLoading: pipelinesLoading } = usePipelines(
    (view.kind !== "root" && enableCrossPipeline) || d4,
  );

  const otherPipelines = React.useMemo(
    () => pipelines.filter((p) => p.id !== currentPipelineId),
    [pipelines, currentPipelineId],
  );

  // Todas as etapas do funil atual, mesmo as fora do filtro do board.
  const rootStages = usePipelineMoveStages(currentPipelineId, stages);

  if (d4 && view.kind === "root") {
    const pipe = pipelines.find((p) => p.id === currentPipelineId);
    // Em massa, a tela manda só id, nome e cor: ordem e Ganho/Perdido vêm da lista de funis.
    const full = rootStages.map((st) => {
      const known = pipe?.stages?.find((x) => x.id === st.id);
      return known
        ? { ...st, position: st.position ?? known.position, isWon: st.isWon ?? known.isWon, isLost: st.isLost || known.isLost }
        : st;
    });
    const open = full
      .filter((st) => !st.isWon && !st.isLost)
      .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const won = full.find((st) => st.isWon);
    const lost = full.find((st) => st.isLost);
    const cur = open.findIndex((st) => st.id === currentStageId);
    const needle = q.trim().toLowerCase();
    const rows = needle ? open.filter((st) => st.name.toLowerCase().includes(needle)) : open;
    const pipeName = pipe?.name;
    // Quantos campos a etapa exige (GET /api/pipelines); quem barra a entrada segue sendo o servidor.
    const requires = (id: string) => {
      const n = pipe?.stages?.find((st) => st.id === id)?.requiredDealFieldIds?.length ?? 0;
      return n > 0 ? (
        <span className="d4-mv-m" data-tone="warning">
          pede {n} {n === 1 ? "campo" : "campos"}
        </span>
      ) : null;
    };
    const days = daysSinceD4(stageEnteredAt);
    const following = cur >= 0 && !needle ? open[cur + 1] : undefined;
    const isClosed = currentStageId != null && (won?.id === currentStageId || lost?.id === currentStageId);
    return (
      <div className={cn("d4-mv", className)}>
        <p className="d4-mv-h">
          {pipeName ?? "Mover de etapa"}
          {cur >= 0 ? ` · etapa ${cur + 1} de ${open.length}` : ""}
        </p>
        <label className="d4-mv-q">
          <IconSearch aria-hidden="true" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar etapa"
            aria-label="Buscar etapa"
            autoComplete="off"
          />
        </label>
        {following ? (
          <button
            type="button"
            className="d4-mv-o d4-mv-next"
            disabled={isPending}
            onClick={() => onSelect(following.id, currentPipelineId)}
          >
            <IconArrowRight aria-hidden="true" />
            <span className="d4-mv-n">
              <span className="d4-mv-k">Próxima etapa</span>
              <span>{following.name}</span>
            </span>
            {requires(following.id)}
          </button>
        ) : null}
        {rows.length === 0 ? (
          <p className="d4-mv-empty" role="status">Nenhuma etapa com “{q.trim()}”</p>
        ) : (
          <ul className="d4-mv-l" role="listbox" aria-label={pipeName ? `Etapas de ${pipeName}` : "Etapas"}>
            {rows.map((st) => {
              const i = open.indexOf(st);
              const state = cur < 0 ? "none" : i < cur ? "past" : i === cur ? "cur" : "next";
              const isCurrent = state === "cur";
              return (
                <li key={st.id} role="presentation">
                  <button
                    type="button"
                    role="option"
                    aria-selected={isCurrent}
                    className="d4-mv-o"
                    data-st={state}
                    disabled={isPending || isCurrent}
                    onClick={() => onSelect(st.id, currentPipelineId)}
                  >
                    <span className="d4-mv-dot" aria-hidden="true" />
                    <span className="d4-mv-n">{st.name}</span>
                    {isCurrent ? (
                      <span className="d4-mv-m">atual{days != null ? ` · ${days} d` : ""}</span>
                    ) : (
                      requires(st.id)
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        {!isClosed && (won || lost) ? (
          <div className="d4-mv-f">
            {won ? (
              <button type="button" className="d4-mv-won" disabled={isPending} onClick={() => onSelect(won.id, currentPipelineId)}>
                <IconTrophy aria-hidden="true" />
                <span>{won.name}</span>
              </button>
            ) : null}
            {lost ? (
              <button type="button" className="d4-mv-lost" disabled={isPending} onClick={() => onSelect(lost.id, currentPipelineId)}>
                <IconCircleX aria-hidden="true" />
                <span>{lost.name}…</span>
              </button>
            ) : null}
          </div>
        ) : null}
        {enableCrossPipeline ? (
          <>
            <div className="d4-menu-sep" role="separator" />
            <button type="button" className="d4-menu-item" onClick={() => setView({ kind: "pipelines" })}>
              <span className="min-w-0 flex-1 truncate">Outro funil…</span>
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        ) : null}
      </div>
    );
  }

  if (view.kind === "root") {
    return (
      <div className={cn("min-w-[220px]", className)}>
        {header}
        <StageList
          stages={rootStages}
          currentStageId={currentStageId}
          isPending={isPending}
          onSelect={(sid) => onSelect(sid, currentPipelineId)}
        />
        {enableCrossPipeline ? (
          <>
            <div className="my-1 h-px bg-[var(--glass-border-subtle,rgba(15,23,42,0.08))]" />
            <button
              type="button"
              onClick={() => setView({ kind: "pipelines" })}
              className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-semibold text-foreground transition-colors hover:bg-[var(--color-bg-subtle)]"
            >
              <span className="min-w-0 flex-1 truncate">Outro funil…</span>
              <ChevronRight className="size-3.5 text-[var(--color-ink-muted)]" strokeWidth={2.5} />
            </button>
          </>
        ) : null}
      </div>
    );
  }

  if (d4 && view.kind === "pipelines") {
    return (
      <div className={cn("d4-mv", className)}>
        <button type="button" className="d4-menu-item d4-mv-back" onClick={() => setView({ kind: "root" })}>
          <ChevronLeft aria-hidden="true" />
          <span>Outro funil</span>
        </button>
        <div className="d4-mv-l">
          {pipelinesLoading ? (
            <p className="d4-mv-empty">Carregando funis…</p>
          ) : otherPipelines.length === 0 ? (
            <p className="d4-mv-empty">Nenhum outro funil disponível.</p>
          ) : (
            otherPipelines.map((p) => (
              <button
                key={p.id}
                type="button"
                className="d4-menu-item"
                onClick={() => setView({ kind: "stages", pipelineId: p.id, pipelineName: p.name })}
              >
                <span className="min-w-0 flex-1 truncate">{p.name}</span>
                <ChevronRight aria-hidden="true" />
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  if (view.kind === "pipelines") {
    return (
      <div className={cn("min-w-[220px]", className)}>
        <BackHeader label="Outro funil" onBack={() => setView({ kind: "root" })} />
        <ul role="listbox" className={cn("scrollbar-thin overflow-y-auto py-1", MENU_LIST_MAX_H)}>
          {pipelinesLoading ? (
            <li className="px-3 py-2 text-[11px] italic text-[var(--color-ink-muted)]">
              Carregando funis…
            </li>
          ) : otherPipelines.length === 0 ? (
            <li className="px-3 py-2 text-[11px] italic text-[var(--color-ink-muted)]">
              Nenhum outro funil disponível.
            </li>
          ) : (
            otherPipelines.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() =>
                    setView({ kind: "stages", pipelineId: p.id, pipelineName: p.name })
                  }
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-semibold text-foreground transition-colors hover:bg-[var(--color-bg-subtle)]"
                >
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  <ChevronRight className="size-3.5 text-[var(--color-ink-muted)]" strokeWidth={2.5} />
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    );
  }

  const activePipe = pipelines.find((p) => p.id === view.pipelineId);
  const targetStages: MoveToStageMenuStage[] = (activePipe?.stages ?? []).map(
    (s: PipelineListStageDto) => ({
      id: s.id,
      name: s.name,
      color: s.color,
      position: s.position,
      isWon: s.isWon,
      isLost: s.isLost,
    }),
  );

  if (d4) {
    const sorted = [...targetStages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    return (
      <div className={cn("d4-mv", className)}>
        <button type="button" className="d4-menu-item d4-mv-back" onClick={() => setView({ kind: "pipelines" })}>
          <ChevronLeft aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate">{view.pipelineName}</span>
        </button>
        <ul className="d4-mv-l" role="listbox" aria-label={`Etapas de ${view.pipelineName}`}>
          {sorted.map((st) => (
            <li key={st.id} role="presentation">
              <button
                type="button"
                role="option"
                aria-selected={false}
                className="d4-mv-o"
                data-st="none"
                disabled={isPending}
                onClick={() => onSelect(st.id, view.pipelineId)}
              >
                <span className="d4-mv-dot" aria-hidden="true" />
                <span className="d4-mv-n">{st.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className={cn("min-w-[220px]", className)}>
      <BackHeader label={view.pipelineName} onBack={() => setView({ kind: "pipelines" })} />
      <StageList
        stages={targetStages}
        currentStageId={null}
        isPending={isPending}
        onSelect={(sid) => onSelect(sid, view.pipelineId)}
      />
    </div>
  );
}

function BackHeader({ label, onBack }: { label: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-1 border-b border-[var(--glass-border-subtle,rgba(15,23,42,0.08))] px-2 py-1.5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex size-6 items-center justify-center rounded-md text-[var(--color-ink-muted)] hover:bg-[var(--color-bg-subtle)] hover:text-foreground"
        aria-label="Voltar"
      >
        <ChevronLeft className="size-3.5" strokeWidth={2.5} />
      </button>
      <span className="min-w-0 flex-1 truncate text-[11px] font-semibold uppercase tracking-widest text-[var(--color-ink-muted)]">
        {label}
      </span>
    </div>
  );
}

function StageList({
  stages,
  currentStageId,
  isPending,
  onSelect,
}: {
  stages: MoveToStageMenuStage[];
  currentStageId: string | null;
  isPending?: boolean;
  onSelect: (stageId: string) => void;
}) {
  const sorted = React.useMemo(
    () => [...stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)),
    [stages],
  );
  return (
    <ul role="listbox" className={cn("scrollbar-thin overflow-y-auto py-1", MENU_LIST_MAX_H)}>
      {sorted.length === 0 ? (
        <li className="px-3 py-2 text-[11px] italic text-[var(--color-ink-muted)]">
          Nenhum estágio.
        </li>
      ) : (
        sorted.map((stage) => {
          const isCurrent = stage.id === currentStageId;
          return (
            <li key={stage.id}>
              <button
                type="button"
                role="option"
                aria-selected={isCurrent}
                disabled={isPending || isCurrent}
                onClick={() => {
                  if (!isCurrent) onSelect(stage.id);
                }}
                className={cn(
                  "flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] font-semibold tracking-tight text-foreground transition-colors hover:bg-[var(--color-bg-subtle)]",
                  isCurrent &&
                    "cursor-default bg-[var(--color-primary-soft)]/60 text-[var(--color-primary-dark)]",
                )}
              >
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: stage.color ?? "#94a3b8" }}
                  aria-hidden
                />
                <span className="min-w-0 flex-1 truncate">{stage.name}</span>
                {isCurrent ? (
                  <Check className="size-3.5 text-[var(--color-info)]" strokeWidth={2.5} />
                ) : null}
              </button>
            </li>
          );
        })
      )}
    </ul>
  );
}
