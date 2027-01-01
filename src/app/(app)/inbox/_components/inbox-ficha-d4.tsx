"use client";

/**
 * Partes da ficha do contato na nova interface (D4) que dependem da conversa:
 * etapa do negócio e "No site agora". Mesmos dados e chamadas da interface atual.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  IconChevronDown,
  IconDownload,
  IconFile,
  IconFileTypePdf,
  IconMessageCircle,
  IconMicrophone,
  IconMovie,
  IconPaperclip,
  IconPhoto,
  IconPlayerPauseFilled,
  IconPlayerPlayFilled,
  IconPlus,
  IconUser,
  IconWorld,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Badge, D4Menu } from "@/components/crm/d4";
import { D4Tag } from "@/components/crm/d4/d4-deal-pieces";
import { D4FichaBlock, D4FichaList, D4FichaRow, d4FichaWide } from "@/components/crm/d4/d4-ficha";
import { D4Layer } from "@/components/crm/d4/d4-layer";
import { formatCalendarDateD4 } from "@/components/crm/d4/format";
import { detectMediaKind, resolveMediaUrl } from "@/components/crm/message-bubble/media-helpers";
import type { InboxMessageDto } from "@/features/inbox-v2/api/types";
import { TagsPopover } from "@/features/inbox-v2/extras";
import { ContactTagsPopover } from "@/features/inbox-v2/extras/contact-tags-popover";
import { useMessages } from "@/features/inbox-v2/hooks/use-messages";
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
  openRequest = 0,
}: {
  dealId: string;
  stageId: string;
  pipelineId: string | null;
  stages: PipelineListStageDto[];
  /** Cada incremento abre a escolha ("Mover de etapa" do ⋯). Quem pede já conferiu a permissão. */
  openRequest?: number;
}) {
  const [open, setOpen] = useState(false);
  const [seenRequest, setSeenRequest] = useState(openRequest);
  if (openRequest !== seenRequest) {
    setSeenRequest(openRequest);
    setOpen(true);
  }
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
            title={canMove ? (current?.name ?? undefined) : "Sem permissão para mover entre etapas"}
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

/** Quantos eventos a ficha D4 mostra ao abrir "No site agora". */
export const D4_SITE_EVENTS = 3;

/** Chaves do estado do site que costumam dizer a tela atual (o site escolhe os nomes; sem nenhuma, vale a primeira). */
const SITE_SCREEN_KEYS = ["tela", "pagina", "página", "page", "screen", "titulo", "título", "title", "caminho", "path", "url"];

/** Resumo do cabeçalho recolhido: tela atual + quando ("Meu Semestre · há 2 dias"). */
export function siteSummaryD4(data: WebchatSitePanelData, now: number): string {
  const entries = Object.entries(data.context?.state ?? {});
  const screen =
    entries.find(([k]) => SITE_SCREEN_KEYS.includes(k.toLowerCase())) ?? entries[0] ?? null;
  const at = data.context?.updatedAt ?? data.events[0]?.occurredAt ?? null;
  const when = at ? formatSiteRelativeTime(at, now) : "";
  const what = screen ? formatSiteValue(screen[1]) : (data.events[0]?.name ?? "");
  return [what, when].filter(Boolean).join(" · ");
}

/** "No site agora" no desenho da ficha: recolhido, só o resumo; aberto, o estado e os 3 últimos eventos. `null` quando o site não mandou nada. */
export function WebchatSitePanelViewD4({ data, now }: { data: WebchatSitePanelData | undefined; now: number }) {
  const [open, setOpen] = useState(false);
  if (!data?.available) return null;
  const entries = Object.entries(data.context?.state ?? {});
  if (entries.length === 0 && data.events.length === 0) return null;
  const events = data.events.slice(0, D4_SITE_EVENTS);
  return (
    <D4FichaBlock
      title="No site agora"
      icon={<IconWorld />}
      className="d4-ficha-fold"
      open={open}
      onToggle={() => setOpen((v) => !v)}
      summary={siteSummaryD4(data, now) || undefined}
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
      {events.length > 0 ? (
        <div className="d4-ficha-evs">
          <p>Últimos eventos</p>
          <ol aria-label="Últimos eventos no site">
            {events.map((ev) => {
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

/* ───────── Arquivos da conversa (protótipo `D4C2.filesBlk`, d4-c2.js) ───────── */

type D4FileItem = { id: string; url: string; name: string; kind: "pdf" | "audio" | "image" | "video" | "file"; at: string };
const D4_FILE_LABEL: Record<D4FileItem["kind"], string> = { pdf: "PDF", audio: "Áudio", image: "Imagem", video: "Vídeo", file: "Arquivo" };

/** Anexos das mensagens já carregadas da conversa (a mesma lista do chat), do mais novo para o mais antigo. */
export function d4ConversationFiles(messages: readonly InboxMessageDto[] | undefined): D4FileItem[] {
  const out: D4FileItem[] = [];
  for (const m of messages ?? []) {
    const raw = (m.media?.url ?? m.mediaUrl ?? "").trim();
    if (!raw) continue;
    const url = resolveMediaUrl(raw);
    if (!url) continue;
    const media = detectMediaKind(m.messageType, raw);
    let fromUrl = raw.split("?")[0]?.split("/").pop() ?? "";
    try {
      fromUrl = decodeURIComponent(fromUrl);
    } catch {
      /* nome com % solto: fica como veio */
    }
    const name = m.media?.fileName?.trim() || fromUrl || "Arquivo";
    const pdf = /pdf/i.test(m.media?.mimeType ?? "") || /\.pdf$/i.test(name);
    const kind: D4FileItem["kind"] =
      media === "audio" ? "audio" : media === "image" ? "image" : media === "video" ? "video" : pdf ? "pdf" : "file";
    out.push({ id: m.id, url, name, kind, at: m.createdAt });
  }
  return out.reverse();
}

function d4FileWhen(iso: string, now: Date): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const day = (x: Date) => `${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`;
  const y = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (day(d) === day(now)) return `hoje, ${hm}`;
  if (day(d) === day(y)) return `ontem, ${hm}`;
  return formatCalendarDateD4(d, now);
}

function D4FileIcon({ kind }: { kind: D4FileItem["kind"] }) {
  if (kind === "pdf") return <IconFileTypePdf aria-hidden />;
  if (kind === "image") return <IconPhoto aria-hidden />;
  if (kind === "video") return <IconMovie aria-hidden />;
  if (kind === "audio") return <IconMicrophone aria-hidden />;
  return <IconFile aria-hidden />;
}

/** Bloco "Arquivos (N)": ícone do tipo (áudio com play), nome, tipo · data e Baixar. O tamanho não vem na API (ponto de backend). */
export function InboxFilesViewD4({ files, now }: { files: readonly D4FileItem[]; now: Date }) {
  const [playing, setPlaying] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  useEffect(() => () => audio.current?.pause(), []);
  if (files.length === 0) return null;
  const toggle = (f: D4FileItem) => {
    if (playing === f.id) {
      audio.current?.pause();
      setPlaying(null);
      return;
    }
    audio.current?.pause();
    const a = new Audio(f.url);
    audio.current = a;
    a.onended = () => setPlaying(null);
    void a.play().then(
      () => setPlaying(f.id),
      () => setPlaying(null),
    );
  };
  return (
    <D4FichaBlock
      title="Arquivos"
      icon={<IconPaperclip />}
      className="d4-ficha-files"
      actions={<span className="d4-ficha-num">{files.length}</span>}
    >
      <ul className="d4-ficha-flist">
        {files.map((f) => (
          <li key={f.id} className="d4-ficha-frow">
            {f.kind === "audio" ? (
              <D4Tip label={playing === f.id ? "Pausar áudio" : `Reproduzir ${f.name}`}>
                <button
                  type="button"
                  className="d4-ficha-fplay"
                  aria-label={playing === f.id ? "Pausar áudio" : `Reproduzir ${f.name}`}
                  onClick={() => toggle(f)}
                >
                  {playing === f.id ? <IconPlayerPauseFilled aria-hidden /> : <IconPlayerPlayFilled aria-hidden />}
                </button>
              </D4Tip>
            ) : (
              <span className="d4-ficha-ftile" aria-hidden>
                <D4FileIcon kind={f.kind} />
              </span>
            )}
            <a className="d4-ficha-fmain" href={f.url} target="_blank" rel="noopener noreferrer" title={f.name}>
              <strong>{f.name}</strong>
              <span>{[D4_FILE_LABEL[f.kind], d4FileWhen(f.at, now)].filter(Boolean).join(" · ")}</span>
              <span className="d4-sr"> (abre em nova aba)</span>
            </a>
            <D4Tip>
              <a className="d4-btn d4-ficha-btn" data-variant="icon" href={f.url} download={f.name} aria-label={`Baixar ${f.name}`} title="Baixar">
                <IconDownload aria-hidden />
              </a>
            </D4Tip>
          </li>
        ))}
      </ul>
    </D4FichaBlock>
  );
}

/** Conversa aberta: os anexos das mensagens já carregadas (mesma consulta do chat). */
export function InboxFilesD4({ conversationId }: { conversationId: string }) {
  const { data } = useMessages(conversationId);
  const files = useMemo(() => d4ConversationFiles(data?.messages), [data?.messages]);
  const [now] = useState(() => new Date());
  return <InboxFilesViewD4 files={files} now={now} />;
}

/* ───────── Tags (protótipo `.blk` "Tags": chips numa linha + "+") ───────── */

type D4TagRef = { id: string; name: string; color: string | null };

/** Tags do contato e da conversa juntas, sem repetir; a origem vai na dica de cada chip. */
export function d4MergedTags(
  contactTags: readonly D4TagRef[],
  conversationTags: readonly D4TagRef[],
): Array<D4TagRef & { title: string }> {
  const out = new Map<string, D4TagRef & { title: string }>();
  for (const t of contactTags) out.set(t.id, { ...t, title: `${t.name} · tag do contato` });
  for (const t of conversationTags) {
    const prev = out.get(t.id);
    out.set(t.id, prev ? { ...prev, title: `${t.name} · tag do contato e da conversa` } : { ...t, title: `${t.name} · tag da conversa` });
  }
  return [...out.values()];
}

/** Linha de chips da ficha. Um "+" só (como o protótipo) abre um menu curto: Tags do contato ou Tags da conversa;
 *  cada item abre o popover de hoje (mesmas chamadas de adicionar/remover), ancorado no "+". */
export function InboxTagsD4({
  contactId,
  contactTags,
  conversationId,
  conversationTags,
}: {
  contactId: string | null;
  contactTags: readonly D4TagRef[];
  conversationId: string | null;
  conversationTags: readonly D4TagRef[];
}) {
  const tags = d4MergedTags(contactTags, conversationTags);
  const contactPop = useRef<{ open: () => void }>(null);
  const convPop = useRef<{ open: () => void }>(null);
  return (
    <div className="d4-ficha-tags">
      {tags.length === 0 ? <span className="d4-ficha-tags-empty">Sem tags</span> : null}
      {tags.map((t) => (
        <D4Tag key={t.id} tag={t} title={t.title} />
      ))}
      <span className="d4-ficha-tags-add">
        <D4Menu
          label="Adicionar tag"
          tip
          menuLabel="Adicionar tag"
          icon={IconPlus}
          align="end"
          className="d4-ficha-tags-plus"
          items={[
            { label: "Tags do contato", icon: IconUser, disabled: !contactId, onSelect: () => contactPop.current?.open() },
            { label: "Tags da conversa", icon: IconMessageCircle, disabled: !conversationId, onSelect: () => convPop.current?.open() },
          ]}
        />
        {contactId ? (
          <ContactTagsPopover contactId={contactId} currentTags={[...contactTags]} triggerVariant="anchor" openRef={contactPop} />
        ) : null}
        {conversationId ? (
          <TagsPopover conversationId={conversationId} currentTags={[...conversationTags]} triggerVariant="anchor" openRef={convPop} />
        ) : null}
      </span>
    </div>
  );
}
