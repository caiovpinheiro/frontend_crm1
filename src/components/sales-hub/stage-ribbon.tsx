"use client";

/**
 * StageRibbon — controle segmentado das etapas do funil no Flow.
 * Trilha única, segmentos de largura igual; a faixa rola na horizontal quando não cabe.
 */

import { type RefObject } from "react";

import { IconCircleX, IconLayoutKanban, IconTrophy } from "@tabler/icons-react";

import type { D4StageTone } from "@/components/crm/d4";
import { formatCount } from "@/lib/dashboard-tokens";
import { cn, getContrastColor } from "@/lib/utils";

type StageRibbonStage = {
  id: string;
  name: string;
  color: string;
  count: number;
  /** D4: posição da etapa (1–N) ou ganho/perdido — número e cor do chip. */
  d4Tone?: D4StageTone;
};

/** Cor D4 da etapa: as abertas giram nas 4 cores; ganho e perdido à parte. */
function d4ToneAttr(tone: D4StageTone | undefined): string {
  if (tone === "won" || tone === "lost") return tone;
  return String((((tone ?? 1) - 1) % 4 + 4) % 4 + 1);
}

type StageRibbonProps = {
  stages: StageRibbonStage[];
  totalDeals: number;
  selectedStageId: string | null;
  onSelectStage: (stageId: string | null) => void;
  /** Menos altura — com deal ativo no hub, libera espaço para o chat. */
  compact?: boolean;
  /** Faixa rolável do ribbon. */
  scrollerRef?: RefObject<HTMLDivElement | null>;
  /** Nova interface (D4): chips do protótipo (`b-fl-rib`). */
  d4?: boolean;
  /** D4, só no celular: valor total da etapa marcada, dentro da pílula dela. */
  selectedValue?: string;
};

function stageTone(color: string): { bg: string; fg: string } {
  const hex = /#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/.exec(color)?.[0] ?? color;
  return { bg: color, fg: getContrastColor(hex) };
}

export function StageRibbon({
  stages,
  totalDeals,
  selectedStageId,
  onSelectStage,
  compact = false,
  scrollerRef,
  d4 = false,
  selectedValue,
}: StageRibbonProps) {
  if (d4) {
    // Protótipo `flRibbon`: "Todos" e um chip por etapa, com o número da
    // coluna do Kanban (ou troféu/x em ganho e perdido) e a contagem.
    const select = (id: string | null) =>
      onSelectStage(id === null ? null : id === selectedStageId ? null : id);
    return (
      <div ref={scrollerRef} className="d4-flr" role="tablist" aria-label="Filtrar por etapa">
        <button
          type="button"
          role="tab"
          className="d4-flr-i"
          aria-selected={selectedStageId === null}
          onClick={() => select(null)}
        >
          <IconLayoutKanban aria-hidden className="d4-flr-all" />
          <span className="d4-flr-n">Todos</span>
          <span className="d4-count">{formatCount(totalDeals)}</span>
          {selectedStageId === null && selectedValue ? <span className="d4-flr-v">· {selectedValue}</span> : null}
        </button>
        {stages.map((stage) => {
          const tone = d4ToneAttr(stage.d4Tone);
          return (
            <button
              key={stage.id}
              type="button"
              role="tab"
              className="d4-flr-i d4-stage"
              data-si={tone}
              aria-selected={stage.id === selectedStageId}
              onClick={() => select(stage.id)}
            >
              <span className="d4-col-ic" aria-hidden>
                {tone === "won" ? <IconTrophy /> : tone === "lost" ? <IconCircleX /> : stage.d4Tone}
              </span>
              <span className="d4-flr-n">{stage.name}</span>
              <span className="d4-count">{formatCount(stage.count)}</span>
              {stage.id === selectedStageId && selectedValue ? <span className="d4-flr-v">· {selectedValue}</span> : null}
            </button>
          );
        })}
      </div>
    );
  }
  const items = [
    {
      id: null as string | null,
      label: "Todos",
      count: totalDeals,
      color: "var(--brand-primary, #5b6ff5)",
    },
    ...stages.map((stage) => ({
      id: stage.id as string | null,
      label: stage.name,
      count: stage.count,
      color: stage.color || "#64748b",
    })),
  ];

  return (
    <div
      className={cn(
        "relative w-full min-w-0 shrink-0",
        compact ? "mb-2" : "mb-3",
      )}
    >
      <div
        ref={scrollerRef}
        className="w-full min-w-0 overflow-x-auto scrollbar-none"
        role="tablist"
        aria-label="Filtrar por etapa"
      >
        <div className="flex w-full min-w-max items-stretch gap-0.5 rounded-md bg-muted p-1">
          {items.map((item) => {
            const active =
              item.id === null
                ? selectedStageId === null
                : item.id === selectedStageId;
            const tone = stageTone(item.color);
            return (
              <button
                key={item.id ?? "all"}
                type="button"
                role="tab"
                aria-selected={active}
                aria-pressed={active}
                title={item.label}
                onClick={() =>
                  onSelectStage(item.id === null ? null : active ? null : item.id)
                }
                className={cn(
                  "flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:ring-offset-1",
                  !active && "text-muted-foreground hover:text-foreground",
                )}
                style={
                  active
                    ? { backgroundColor: tone.bg, color: tone.fg }
                    : undefined
                }
              >
                {item.label}
                <span
                  className={cn(
                    "text-xs font-semibold tabular-nums",
                    active ? "opacity-80" : "text-muted-foreground/70",
                  )}
                >
                  {formatCount(item.count)}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
