"use client";

/**
 * Gaveta de detalhe da demanda na nova interface (D4) — protótipo d4-m3.js (`dmDrawerHtml`):
 * número e tipo, título, quem abriu, Coluna/Prioridade/Responsável, descrição, checklist,
 * comentários e histórico; rodapé com voto, Excluir e Arquivar. Só apresentação: a busca e a
 * gravação ficam em `item-drawer.tsx`. Checklist, cliente e Arquivar não existem na API e
 * ficam desligados ("dado pendente"). O Tipo, que o CRM edita e o protótipo não mostra, entra
 * na mesma grade dos campos.
 */
import * as React from "react";
import { format, isToday, isYesterday } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  IconArchive,
  IconArrowsSplit,
  IconCircleCheck,
  IconFolders,
  IconMessage,
  IconPencil,
  IconPlus,
  IconSend,
  IconThumbUp,
  IconTrash,
  IconUserPlus,
  type Icon as TablerIcon,
} from "@tabler/icons-react";

import { D4Avatar, D4Field, D4Input, D4Select, D4State, D4Textarea } from "@/components/crm/d4";
import { D4Panel } from "@/components/crm/d4/d4-panel";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { DEMAND_ARCHIVE_PENDING, DEMAND_PENDING, DemandTypeBadge, DemandVoteChip, demandRef } from "@/app/(app)/demands/demands-d4";
import { D4FormSkeleton } from "@/components/crm/d4/d4-skeleton";
import { EVENT_LABEL, KIND_LABEL, PRIORITY_LABEL, type DemandItemDetail, type DemandItemKind, type DemandPriority } from "./types";

const EVENT_ICON: Record<string, TablerIcon> = {
  CREATED: IconPlus,
  MOVED: IconArrowsSplit,
  UPDATED: IconPencil,
  COMMENTED: IconMessage,
  ASSIGNED: IconUserPlus,
  VOTED: IconThumbUp,
  COMPLETED: IconCircleCheck,
};

const KINDS: DemandItemKind[] = ["BUG", "IMPROVEMENT", "REQUEST", "FEATURE", "TASK"];
const PRIOS: DemandPriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW", "NONE"];

/** "hoje, 16:20", "ontem, 17:05" ou "2 de dez., 09:10". */
export function demandWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hm = format(d, "HH:mm");
  if (isToday(d)) return `hoje, ${hm}`;
  if (isYesterday(d)) return `ontem, ${hm}`;
  return `${format(d, "d 'de' MMM", { locale: ptBR })}, ${hm}`;
}

export interface DemandDrawerD4Props {
  open: boolean;
  onClose: () => void;
  item: DemandItemDetail | undefined;
  loading: boolean;
  /** A demanda não existe (404) ou falhou ao carregar. */
  missing: boolean;
  stageId: string | null;
  stages: { id: string; name: string }[];
  users: { id: string; name: string }[];
  can: { edit: boolean; comment: boolean; vote: boolean; delete: boolean; move: boolean };
  draft: string;
  onDraft: (v: string) => void;
  commenting: boolean;
  onComment: () => void;
  onVote: () => void;
  onMove: (stageId: string) => void;
  onPatch: (patch: { kind?: DemandItemKind; priority?: DemandPriority; assigneeId?: string | null }) => void;
  onDelete: () => void;
}

export function DemandDrawerD4(p: DemandDrawerD4Props) {
  const { item } = p;
  const [cmtErr, setCmtErr] = React.useState(false);

  if (p.missing && !item) {
    return (
      <D4Panel open={p.open} onOpenChange={(o) => !o && p.onClose()} size="lg" title="Demanda não encontrada" className="d4-dm-sheet">
        <D4State
          icon={IconFolders}
          title="Esta demanda não existe mais"
          text="Ela pode ter sido excluída ou o link está incompleto."
          actions={
            <button type="button" className="d4-btn" data-variant="primary" onClick={p.onClose}>
              Voltar ao quadro
            </button>
          }
        />
      </D4Panel>
    );
  }

  const title = item ? (
    <>
      <span className="d4-dm-kicker">
        <span className="d4-dm-meta d4-dm-num">{demandRef(item.number)}</span>
        <DemandTypeBadge kind={item.kind} />
      </span>
      {item.title}
    </>
  ) : (
    "Demanda"
  );

  const footer = item ? (
    <div className="d4-dm-foot">
      <DemandVoteChip item={item} big disabled={!p.can.vote} onVote={p.onVote} />
      <span className="d4-dm-grow" />
      {p.can.delete ? (
        <button type="button" className="d4-btn d4-dm-tbtn" data-variant="ghost" onClick={p.onDelete}>
          <IconTrash aria-hidden />
          Excluir
        </button>
      ) : null}
      <button type="button" className="d4-btn d4-dm-tbtn" disabled title={DEMAND_ARCHIVE_PENDING}>
        <IconArchive aria-hidden />
        Arquivar
      </button>
    </div>
  ) : undefined;

  return (
    <D4Panel
      open={p.open}
      onOpenChange={(o) => !o && p.onClose()}
      size="lg"
      className="d4-dm-sheet"
      title={title}
      description={item ? `Aberta por ${item.requester.name} em ${format(new Date(item.createdAt), "d 'de' MMMM", { locale: ptBR })}` : "Carregando…"}
      footer={footer}
      bodyClassName="d4-dm-dbody"
    >
      {p.loading || !item ? (
        <D4FormSkeleton fields={5} />
      ) : (
        <div className="d4-dm-detail">
          <div className="d4-dm-props">
            <D4Field label="Coluna">
              <D4Select
                value={p.stageId}
                disabled={!p.can.move}
                onValueChange={(v) => v !== p.stageId && p.onMove(v)}
                options={p.stages.map((s) => ({ value: s.id, label: s.name }))}
              />
            </D4Field>
            <D4Field label="Prioridade">
              <D4Select
                value={item.priority}
                disabled={!p.can.edit}
                onValueChange={(v) => p.onPatch({ priority: v as DemandPriority })}
                options={PRIOS.map((k) => ({ value: k, label: k === "NONE" ? "Sem prioridade" : PRIORITY_LABEL[k] }))}
              />
            </D4Field>
            <D4Field label="Responsável">
              <D4Select
                value={item.assigneeId ?? ""}
                disabled={!p.can.edit}
                onValueChange={(v) => p.onPatch({ assigneeId: v || null })}
                options={[{ value: "", label: "Sem responsável" }, ...p.users.map((u) => ({ value: u.id, label: u.name }))]}
              />
            </D4Field>
            <D4Field label="Tipo">
              <D4Select
                value={item.kind}
                disabled={!p.can.edit}
                onValueChange={(v) => p.onPatch({ kind: v as DemandItemKind })}
                options={KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))}
              />
            </D4Field>
          </div>

          <section className="d4-dm-sec" aria-labelledby="d4-dm-h1">
            <h3 className="d4-dm-sectitle" id="d4-dm-h1">
              Descrição
            </h3>
            <p className="d4-dm-text">{item.description || "Sem descrição."}</p>
          </section>

          <section className="d4-dm-sec" aria-labelledby="d4-dm-h2">
            <h3 className="d4-dm-sectitle" id="d4-dm-h2">
              Checklist <D4PendingBadge title="Dado pendente: o CRM ainda não guarda itens de checklist." />
            </h3>
            <div className="d4-dm-addline" title={DEMAND_PENDING}>
              <D4Input type="text" placeholder="Adicionar item e pressionar Enter" aria-label="Novo item do checklist" disabled />
              <button type="button" className="d4-btn d4-dm-sqbtn" aria-label="Adicionar item" disabled>
                <IconPlus aria-hidden />
              </button>
            </div>
          </section>

          <section className="d4-dm-sec" aria-labelledby="d4-dm-h3">
            <h3 className="d4-dm-sectitle" id="d4-dm-h3">
              Comentários <span className="d4-dm-meta d4-dm-num">{item.comments.length}</span>
            </h3>
            {item.comments.length ? (
              <ul className="d4-dm-cmts">
                {item.comments.map((c) => (
                  <li key={c.id}>
                    <D4Avatar size="sm" name={c.author.name} imageUrl={c.author.avatarUrl} srLabel={false} />
                    <div>
                      <p>
                        <strong>{c.author.name}</strong> <span className="d4-dm-meta">{demandWhen(c.createdAt)}</span>
                      </p>
                      <p>{c.content}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="d4-dm-meta">Ninguém comentou ainda. Conte o contexto ou marque quem pode ajudar.</p>
            )}
            {p.can.comment ? (
              <D4Field label={<span className="d4-sr">Novo comentário</span>} error={cmtErr ? "Escreva algo antes de comentar." : undefined}>
                <D4Textarea
                  rows={2}
                  value={p.draft}
                  placeholder="Escreva um comentário"
                  onChange={(e) => {
                    p.onDraft(e.target.value);
                    if (cmtErr && e.target.value.trim()) setCmtErr(false);
                  }}
                />
              </D4Field>
            ) : null}
            {p.can.comment ? (
              <div className="d4-dm-crow">
                <span className="d4-dm-grow" />
                <button
                  type="button"
                  className="d4-btn d4-dm-tbtn"
                  disabled={p.commenting}
                  onClick={() => {
                    if (!p.draft.trim()) {
                      setCmtErr(true);
                      return;
                    }
                    p.onComment();
                  }}
                >
                  <IconSend aria-hidden />
                  {p.commenting ? "Enviando…" : "Comentar"}
                </button>
              </div>
            ) : null}
          </section>

          {item.events.length ? (
            <section className="d4-dm-sec" aria-labelledby="d4-dm-h4">
              <h3 className="d4-dm-sectitle" id="d4-dm-h4">
                Histórico
              </h3>
              <ol className="d4-dm-hist">
                {item.events.map((ev) => {
                  const Icon = EVENT_ICON[ev.type] ?? IconPencil;
                  const to = typeof ev.payload?.toStageName === "string" ? ` → ${ev.payload.toStageName}` : "";
                  return (
                    <li key={ev.id}>
                      <span className="d4-dm-htile">
                        <Icon aria-hidden />
                      </span>
                      <span>
                        {ev.actor?.name ?? "Sistema"} {EVENT_LABEL[ev.type] ?? ev.type}
                        {to}
                      </span>
                      <span className="d4-dm-meta">{demandWhen(ev.createdAt)}</span>
                    </li>
                  );
                })}
              </ol>
            </section>
          ) : null}
        </div>
      )}
    </D4Panel>
  );
}
