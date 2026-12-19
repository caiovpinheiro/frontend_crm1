"use client";

/**
 * Partes da ficha do contato na nova interface (D4) que dependem da conversa:
 * etapa do negócio e "No site agora". Mesmos dados e chamadas da interface atual.
 */
import { useEffect, useRef, useState } from "react";
import { IconChevronDown, IconWorld } from "@tabler/icons-react";

import { D4Badge } from "@/components/crm/d4";
import { D4FichaBlock, D4FichaList, D4FichaRow, d4FichaWide } from "@/components/crm/d4/d4-ficha";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import {
  formatSiteRelativeTime,
  formatSiteValue,
  siteKeyLabel,
  type WebchatSitePanelData,
} from "@/features/inbox-v2/webchat-site-panel/model";
import { useWebchatSitePanel } from "@/features/inbox-v2/webchat-site-panel/use-webchat-site-panel";
import type { PipelineListStageDto } from "@/features/pipeline-v2/api";
import { MoveToStageMenu } from "@/features/pipeline-v2/extras/move-to-stage-menu";
import { StagePicker } from "@/features/pipeline-v2/extras/stage-picker";

/** Etapa do negócio: o nome abre o menu de mover (etapas, Ganho, Perdido e outro funil). */
export function InboxDealStageD4({
  dealId,
  stageId,
  pipelineId,
  stages,
}: {
  dealId: string;
  stageId: string;
  pipelineId: string | null;
  stages: PipelineListStageDto[];
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const current = stages.find((s) => s.id === stageId);
  return (
    <StagePicker dealId={dealId} currentStageId={stageId} pipelineId={pipelineId}>
      {({ onSelectStage, isPending, canMove }) => (
        <>
          <button
            ref={anchor}
            type="button"
            disabled={isPending || !canMove}
            title={canMove ? undefined : "Sem permissão para mover entre etapas"}
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-busy={isPending || undefined}
            onClick={() => setOpen((v) => !v)}
          >
            <span className="d4-sdot" aria-hidden="true" />
            <span>{current?.name ?? "Sem etapa"}</span>
            <IconChevronDown aria-hidden />
          </button>
          <D4Layer
            open={open}
            onClose={() => setOpen(false)}
            anchor={anchor}
            align="start"
            role="dialog"
            aria-label="Mover de etapa"
            className="d4-mv-pop"
          >
            <MoveToStageMenu
              variant="d4"
              stages={stages}
              currentStageId={stageId}
              currentPipelineId={pipelineId}
              isPending={isPending}
              onSelect={(id, toPipelineId) => {
                onSelectStage(id, toPipelineId);
                setOpen(false);
              }}
            />
          </D4Layer>
        </>
      )}
    </StagePicker>
  );
}

/** "No site agora" no desenho da ficha. `null` quando o site não mandou nada. */
export function WebchatSitePanelViewD4({ data, now }: { data: WebchatSitePanelData | undefined; now: number }) {
  const [open, setOpen] = useState(true);
  if (!data?.available) return null;
  const entries = Object.entries(data.context?.state ?? {});
  if (entries.length === 0 && data.events.length === 0) return null;
  return (
    <D4FichaBlock
      title="No site agora"
      icon={<IconWorld />}
      open={open}
      onToggle={() => setOpen((v) => !v)}
      actions={
        data.context ? <span className="d4-ficha-when">{formatSiteRelativeTime(data.context.updatedAt, now)}</span> : undefined
      }
    >
      {entries.length > 0 ? (
        <D4FichaList>
          {entries.map(([key, value]) => {
            const text = formatSiteValue(value);
            return (
              <D4FichaRow key={key} label={siteKeyLabel(key, data.labels)} wide={d4FichaWide(text)}>
                {text}
              </D4FichaRow>
            );
          })}
        </D4FichaList>
      ) : null}
      {data.events.length > 0 ? (
        <div className="d4-ficha-evs">
          <p>Últimos eventos</p>
          <ol aria-label="Últimos eventos no site">
            {data.events.map((ev) => {
              const details = Object.entries(ev.data ?? {});
              return (
                <li key={ev.id}>
                  <div>
                    <span>{ev.name}</span>
                    {ev.important ? <D4Badge tone="warning">importante</D4Badge> : null}
                    <time dateTime={ev.occurredAt}>{formatSiteRelativeTime(ev.occurredAt, now)}</time>
                  </div>
                  {details.length > 0 ? (
                    <p>{details.map(([k, v]) => `${siteKeyLabel(k, data.labels)}: ${formatSiteValue(v)}`).join(" · ")}</p>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </D4FichaBlock>
  );
}

/** Conversa aberta: busca + sinais do site, como o painel da interface atual. */
export function WebchatSitePanelD4({ conversationId }: { conversationId: string }) {
  const { data } = useWebchatSitePanel(conversationId);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return <WebchatSitePanelViewD4 data={data} now={now} />;
}
