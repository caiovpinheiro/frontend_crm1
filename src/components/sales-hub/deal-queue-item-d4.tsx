"use client";

import { useState } from "react";
import { IconDots, IconSend } from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import type { BoardDeal } from "@/components/pipeline/kanban-types";
import type { BoardStage } from "@/components/pipeline/kanban-board";
import {
  D4Avatar,
  D4ChannelIcon,
  D4DealBadges,
  D4OwnerPill,
  D4ProductValue,
  D4Tag,
  D4UnreadCount,
  formatCalendarDateD4,
  formatMessageTimeD4,
  splitTagsD4,
  type D4StageTone,
} from "@/components/crm/d4";
import { formatBrlD4 } from "@/components/crm/d4/format";
import { DealCardD4TagsTrigger } from "@/components/crm/deal-card-d4";
import { DealMoveStageButton } from "@/components/sales-hub/deal-actions";
import { toDealCard } from "@/features/pipeline-v2/adapters";
import type { BoardDealDto } from "@/features/pipeline-v2/api";
import { DealActionsMenu } from "@/features/pipeline-v2/extras/actions-menu";
import { AssigneePopover } from "@/features/pipeline-v2/extras";
import { DealTagsDraftD4 } from "@/features/pipeline-v2/extras/deal-tags-draft-d4";
import { useCan } from "@/hooks/use-my-permissions";

type StatusFilter = "OPEN" | "WON" | "LOST" | "ALL";

/** Cor da etapa na D4: 1–4 pela ordem das etapas abertas; ganho e perdido à parte. */
export function flowStageToneD4(stages: BoardStage[], stageId: string | null | undefined): D4StageTone {
  const st = stages.find((s) => s.id === stageId);
  if (st?.isWon) return "won";
  if (st?.isLost) return "lost";
  const open = stages.filter((s) => !s.isWon && !s.isLost);
  const i = open.findIndex((s) => s.id === stageId);
  return i >= 0 ? i + 1 : 1;
}

/**
 * Item da fila do Flow na nova interface (D4). Protótipo `flCard`
 * (d4-b.js): o item de conversa da Inbox (`.cvi`) com os dados do negócio —
 * avatar com o canal, contato e "#N", título do negócio e data, selos,
 * prévia da última mensagem com as não lidas, produto · valor. Aberto (o
 * negócio em foco), mostra tags, responsável, etapa (mover) e "⋯" na largura
 * do card; a prévia é sempre de uma linha.
 *
 * Mesmos dados e ações do `DealQueueItem` atual; o cartão inteiro alterna o
 * negócio por um botão que o cobre, e os controles ficam por cima dele.
 */
export function DealQueueItemD4({
  deal,
  stages,
  isActive,
  isExpanded,
  onToggle,
  wasRecentlyMoved,
  pipelineId,
  statusFilter = "OPEN",
  onMoved,
  onOpenFullDeal,
}: {
  deal: BoardDeal & { stageId: string };
  stages: BoardStage[];
  isActive: boolean;
  isExpanded: boolean;
  onToggle: (dealId: string) => void;
  wasRecentlyMoved: boolean;
  pipelineId: string;
  statusFilter?: StatusFilter;
  onMoved?: (dealId: string) => void;
  onOpenFullDeal?: (dealId: string) => void;
}) {
  const vm = toDealCard(deal as unknown as BoardDealDto);
  const tags = deal.tags ?? [];
  const { visible, hidden } = splitTagsD4(tags);
  const open = isActive && isExpanded;
  const unread = vm.unreadCount ?? 0;
  const status = (vm.status ?? "OPEN").toUpperCase();
  const title = vm.title?.trim() || vm.subtitle;
  // Negócio com o nome do contato: a 2ª linha repetia o nome; no lugar dela vai produto · valor.
  const sameTitle = !title || title.trim().toLowerCase() === vm.name.trim().toLowerCase();
  const created = vm.createdAt ? formatCalendarDateD4(vm.createdAt) : "";
  const msg = vm.message;
  const msgTime = msg ? (msg.at ? formatMessageTimeD4(msg.at) : msg.time) : "";
  const outbound = msg?.direction === "out";
  const stage = stages.find((s) => s.id === deal.stageId);
  // "Mover de etapa" e "Trocar responsável" no "⋯" abrem os mesmos menus dos botões do card,
  // com a mesma permissão deles.
  const [moveRequest, setMoveRequest] = useState(0);
  const [ownerRequest, setOwnerRequest] = useState(0);
  const canMove = useCan("deal:change_stage");
  const canTransferOwner = useCan("deal:transfer_owner");
  const canEditDeal = useCan("deal:edit");
  const canChangeOwner = canTransferOwner || (canEditDeal && !deal.owner?.id);
  const tagsAdd = (
    <DealTagsDraftD4
      dealId={deal.id}
      currentTags={tags}
      pipelineId={pipelineId}
      statusFilter={statusFilter}
      trigger={<DealCardD4TagsTrigger hasTags={tags.length > 0} />}
    />
  );
  const xId = `d4-flq-x-${deal.id}`;
  const label = [
    vm.name,
    title,
    unread > 0 ? `${unread} ${unread === 1 ? "mensagem aguardando resposta" : "mensagens aguardando resposta"}` : "",
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <article
      className="d4-cvi d4-flq"
      data-current={isActive ? "" : undefined}
      data-unread={unread > 0 ? "" : undefined}
      data-moved={wasRecentlyMoved && !isActive ? "" : undefined}
    >
      <button
        type="button"
        className="d4-cvi-open"
        aria-current={isActive ? "true" : undefined}
        aria-expanded={open}
        aria-controls={open ? xId : undefined}
        aria-label={label}
        onClick={() => onToggle(deal.id)}
      />
      <span className="d4-cvi-av">
        <D4Avatar
          size="md"
          name={vm.name}
          seed={vm.contactId ?? vm.name}
          imageUrl={vm.avatarUrl ?? null}
          channel={vm.channel ?? null}
          srLabel={false}
        />
      </span>
      <div className="d4-cvi-main d4-flq-main">
        <span className="d4-cvi-top">
          <span className="d4-cvi-name" title={vm.name}>
            {vm.name}
          </span>
          <span className="d4-meta d4-cvi-time">{vm.dealNumber}</span>
        </span>
        <span className="d4-cvi-top">
          <span className="d4-cvi-last" data-info={sameTitle ? "" : undefined}>
            {sameTitle ? (
              <span>
                {vm.productName || "Sem produto"} · {vm.value ? <strong>{formatBrlD4(vm.value)}</strong> : "Sem valor"}
              </span>
            ) : (
              <span title={title}>{title}</span>
            )}
          </span>
          {created ? <span className="d4-meta d4-cvi-time">{created}</span> : null}
        </span>

        {status !== "OPEN" || vm.hasOverdueActivity ? (
          <D4DealBadges
            status={{
              stale: false,
              overdue: status === "OPEN" && !!vm.hasOverdueActivity,
              won: status === "WON",
              lostReason: status === "LOST" ? (vm.lostReason ?? null) : undefined,
            }}
          />
        ) : null}

        {msg ? (
          <p className="d4-prev d4-flq-msg" data-ours={msg.ours ? "" : undefined}>
            {vm.channel ? <D4ChannelIcon channel={vm.channel} /> : null}
            <span className="d4-prev-t">
              {outbound ? (
                <>
                  <span className="d4-sr">Você: </span>
                  <IconSend aria-hidden className="d4-flq-out" />
                </>
              ) : null}
              {msg.text}
            </span>
            {msgTime || unread ? (
              <span className="d4-prev-m">
                {msgTime ? <span className="d4-meta">{msgTime}</span> : null}
                <D4UnreadCount count={unread} />
              </span>
            ) : null}
          </p>
        ) : null}

        {sameTitle ? null : <D4ProductValue product={vm.productName} value={vm.value ?? null} />}
      </div>

      {open ? (
        <div className="d4-flq-x" id={xId}>
          {tags.length > 0 ? (
            <div className="d4-tags">
              {visible.map((t) => (
                <D4Tag key={t.id} tag={t} />
              ))}
              {hidden ? (
                <span className="d4-meta">
                  +{hidden}
                  <span className="d4-sr"> tags</span>
                </span>
              ) : null}
              {tagsAdd}
            </div>
          ) : null}
          <div className="d4-flq-foot">
            <AssigneePopover
              dealId={deal.id}
              currentOwnerId={deal.owner?.id ?? null}
              currentOwnerName={deal.owner?.name ?? null}
              pipelineId={pipelineId}
              statusFilter={statusFilter}
              openRequest={ownerRequest}
              trigger={
                deal.owner?.name ? (
                  <D4OwnerPill
                    trigger
                    name={deal.owner.name}
                    imageUrl={deal.owner.avatarUrl ?? null}
                  />
                ) : (
                  <span className="d4-btn" data-variant="ghost">
                    + Responsável
                  </span>
                )
              }
            />
            <span className="d4-flq-foot-r">
              {/* Sem tags, o "+" fica nesta linha: uma linha só para ele sobrava vazia. */}
              {tags.length === 0 ? tagsAdd : null}
              <DealMoveStageButton
                deal={deal}
                stages={stages}
                pipelineId={pipelineId}
                statusFilter={statusFilter}
                onMoved={onMoved}
                openRequest={moveRequest}
                d4={{ name: stage?.name ?? "Etapa", tone: flowStageToneD4(stages, deal.stageId) }}
              />
              <DealActionsMenu
                variant="d4"
                dealId={deal.id}
                currentStatus={vm.status ?? "OPEN"}
                pipelineId={pipelineId}
                statusFilter={statusFilter}
                onOpen={onOpenFullDeal ? () => onOpenFullDeal(deal.id) : undefined}
                onMoveStage={canMove ? () => setMoveRequest((n) => n + 1) : undefined}
                onChangeOwner={canChangeOwner ? () => setOwnerRequest((n) => n + 1) : undefined}
                ariaLabel={`Mais ações de ${title || vm.name}`}
                trigger={
                  <D4Tip>
                    <span className="d4-btn" data-variant="icon" title="Mais ações">
                      <IconDots aria-hidden />
                    </span>
                  </D4Tip>
                }
              />
            </span>
          </div>
        </div>
      ) : null}
    </article>
  );
}
