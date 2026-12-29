"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  IconArrowLeft,
  IconBrandWhatsapp,
  IconBriefcase,
  IconArchive,
  IconBuilding,
  IconCalendar,
  IconCalendarEvent,
  IconCalendarPlus,
  IconChecklist,
  IconChevronRight,
  IconClock,
  IconCopy,
  IconDots,
  IconFlag,
  IconHistory,
  IconId,
  IconMail,
  IconMessageCircle,
  IconMessages,
  IconNote,
  IconPencil,
  IconPhone,
  IconPoint,
  IconTarget,
  IconTrash,
  IconTrophy,
  IconUser,
  IconUserX,
  IconWorld,
  type Icon as TablerIcon,
  IconUsersGroup,
} from "@tabler/icons-react";

import { NavRailSpacer } from "@/components/crm/nav-rail-spacer";
import {
  D4Avatar,
  D4Badge,
  D4ChannelIcon,
  D4State,
  D4StagePill,
  D4Tag,
  D4_CHANNEL_LABEL,
  formatBrlD4,
  formatCalendarDateD4,
  formatMessageTimeD4,
  type D4Channel,
  type D4StageTone,
} from "@/components/crm/d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import {
  useAddContactNote,
  useContact,
  useContactTags,
  useContactTimeline,
  useDeleteContact,
} from "@/features/directory-v2/hooks";
import type {
  ContactConversationDto,
  ContactDealDto,
  ContactDetailDto,
  ContactTimelineItemDto,
} from "@/features/directory-v2/api";
import { ContactTagsPopover } from "@/features/inbox-v2/extras/contact-tags-popover";
import { TaskDialog } from "@/features/inbox-v2/extras/task-dialog";
import { usePipelines } from "@/features/pipeline-v2/hooks/use-board";
import { useConfirm } from "@/hooks/use-confirm";
import { rewriteNumericPath } from "@/lib/public-path";
import type { ActivityKind } from "@/lib/activities-data";

import { ContactFormDialog, DuplicatesSheet } from "../client-page";
import { useCan } from "@/hooks/use-my-permissions";
import { lifecycleLabel } from "./lifecycle";

/**
 * Ficha do contato na nova interface (D4) — protótipo `contactPage`
 * (d4-b.js) com os botões do d4-c1.js: cabeçalho com avatar, canal, estágio e
 * tags; ações Mensagem, Ligar, Nova tarefa, Agendar reunião e "⋯"; cards
 * Dados, Negócios, Conversas e Linha do tempo.
 *
 * Só usa o que `GET /api/contacts/:id` e `/timeline` devolvem: cargo, última
 * interação, prévia da última mensagem e não lidas não vêm da API.
 */
export function ContactDetailD4({ id }: { id: string }) {
  const query = useContact(id);
  const c = query.data;

  useEffect(() => {
    if (c) rewriteNumericPath("/contacts", id, c.number);
  }, [c, id]);

  return (
    <div className="v2-screen grid grid-cols-[var(--nav-rail-w,72px)_1fr] gap-4 overflow-hidden p-4">
      <NavRailSpacer />
      <main className="d4-ct-page min-w-0 overflow-auto">
        {c ? (
          <ContactBody contact={c} />
        ) : (
          <>
            <header className="d4-ct-head">
              <BackLink />
              <div className="d4-ct-idt">
                <h1 className="d4-ct-title">Contato</h1>
              </div>
            </header>
            {query.isError ? (
              <D4State
                kind="error"
                icon={IconUserX}
                title="Contato não encontrado"
                text={query.error?.message ?? "Volte à lista para escolher outro contato."}
                actions={
                  <Link href="/contacts" className="d4-btn">
                    Voltar a Contatos
                  </Link>
                }
              />
            ) : (
              <D4State kind="loading" icon={IconUser} title="Carregando contato…" />
            )}
          </>
        )}
      </main>
    </div>
  );
}

function BackLink() {
  return (
    <Link href="/contacts" className="d4-btn d4-ct-back" data-variant="icon" aria-label="Voltar para Contatos" title="Voltar para Contatos">
      <IconArrowLeft aria-hidden="true" />
    </Link>
  );
}

const CHANNELS = new Set<string>(["whatsapp", "instagram", "email", "webchat"]);

function channelOf(raw: string | null | undefined): D4Channel | null {
  const v = (raw ?? "").toLowerCase();
  return CHANNELS.has(v) ? (v as D4Channel) : null;
}

function ContactBody({ contact: c }: { contact: ContactDetailDto }) {
  const tags = useMemo(() => c.tags.map(({ tag }) => tag), [c.tags]);
  // Canal do contato: o da conversa mais recente (a API manda as conversas da mais nova à mais antiga).
  const channel = channelOf(c.conversations?.[0]?.channel);
  const stage = lifecycleLabel(c.lifecycleStage);
  const [taskKind, setTaskKind] = useState<ActivityKind | null>(null);
  const [editing, setEditing] = useState(false);
  const [merging, setMerging] = useState(false);
  const qc = useQueryClient();
  const tagsQuery = useContactTags(editing);

  return (
    <>
      <header className="d4-ct-head">
        <BackLink />
        <div className="d4-ct-id">
          <D4Avatar size="lg" name={c.name} seed={c.id} imageUrl={c.avatarUrl} channel={channel} srLabel={false} className="d4-ct-av" />
          <div className="d4-ct-idt">
            <h1 className="d4-ct-title">{c.name}</h1>
            <p className="d4-ct-sub">{c.company?.name ?? "Sem empresa"}</p>
            <div className="d4-ct-st">
              {channel ? (
                <span className="d4-ct-chan">
                  <D4ChannelIcon channel={channel} label={false} />
                  <span>{D4_CHANNEL_LABEL[channel]}</span>
                </span>
              ) : null}
              {stage ? <D4Badge>{stage}</D4Badge> : null}
              {tags.map((t) => (
                <D4Tag key={t.id} tag={t} />
              ))}
              <ContactTagsPopover contactId={c.id} currentTags={tags} triggerVariant="d4" />
            </div>
          </div>
        </div>
        <div className="d4-ct-acts">
          <Link
            href={c.conversations?.[0] ? `/inbox?c=${encodeURIComponent(c.conversations[0].id)}` : "/inbox"}
            className="d4-btn d4-ct-act"
            data-d4-cta=""
          >
            <IconMessageCircle aria-hidden="true" />
            <span>Mensagem</span>
          </Link>
          {c.phone ? (
            <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className="d4-btn d4-ct-act" title="Ligar">
              <IconPhone aria-hidden="true" />
              <span>Ligar</span>
            </a>
          ) : (
            <button type="button" className="d4-btn d4-ct-act" disabled title="Sem telefone">
              <IconPhone aria-hidden="true" />
              <span>Ligar</span>
            </button>
          )}
          <button type="button" className="d4-btn d4-ct-act" onClick={() => setTaskKind("tarefa")} title="Nova tarefa">
            <IconCalendarPlus aria-hidden="true" />
            <span>Nova tarefa</span>
          </button>
          <button type="button" className="d4-btn d4-ct-act" onClick={() => setTaskKind("reuniao")} title="Agendar reunião">
            <IconCalendarEvent aria-hidden="true" />
            <span>Agendar reunião</span>
          </button>
          <ContactMoreMenu contact={c} onEdit={() => setEditing(true)} onMerge={() => setMerging(true)} />
        </div>
      </header>

      <div className="d4-ct-grid">
        <div className="d4-ct-col">
          <DataCard contact={c} stage={stage} />
          <DealsCard deals={c.deals} />
        </div>
        <div className="d4-ct-col">
          <ConversationsCard contact={c} />
          <TimelineCard contactId={c.id} />
        </div>
      </div>

      <TaskDialog
        open={taskKind !== null}
        onClose={() => setTaskKind(null)}
        contactId={c.id}
        contactName={c.name}
        deals={c.deals.map((d) => ({ id: d.id, title: d.title }))}
        presetKind={taskKind ?? undefined}
      />
      <DuplicatesSheet
        open={merging}
        onOpenChange={(next) => {
          setMerging(next);
          // A mescla pode ter trazido dados de outro contato (ou removido este).
          if (!next) void qc.invalidateQueries({ queryKey: ["v2-contact", c.id] });
        }}
      />
      <ContactFormDialog
        open={editing}
        contact={
          editing
            ? {
                id: c.id,
                number: c.number,
                name: c.name,
                email: c.email,
                phone: c.phone,
                avatarUrl: c.avatarUrl,
                leadScore: c.leadScore,
                lifecycleStage: c.lifecycleStage,
                source: c.source,
                createdAt: c.createdAt,
                updatedAt: c.updatedAt,
                assignedTo: c.assignedTo ? { id: c.assignedTo.id, name: c.assignedTo.name, avatarUrl: null } : null,
                company: c.company,
                tags,
                customFields: {},
              }
            : null
        }
        availableTags={tagsQuery.data ?? []}
        onOpenChange={(next) => {
          if (next) return;
          setEditing(false);
          // As tags são gravadas depois do PUT: recarrega a ficha ao fechar.
          void qc.invalidateQueries({ queryKey: ["v2-contact", c.id] });
        }}
      />
    </>
  );
}

/* ── "⋯ Mais ações do contato" (d4-c1.js `ct-more`) ── */

function ContactMoreMenu({
  contact,
  onEdit,
  onMerge,
}: {
  contact: ContactDetailDto;
  onEdit: () => void;
  onMerge: () => void;
}) {
  // Mesmas permissões da lista de Contatos.
  const canEdit = useCan("contact:edit");
  const canDelete = useCan("contact:delete");
  const router = useRouter();
  const confirm = useConfirm();
  const deleteMutation = useDeleteContact();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const rect = wrapRef.current?.getBoundingClientRect();
    if (rect) setPos({ top: rect.bottom + 6, right: window.innerWidth - rect.right });
    function onDown(e: MouseEvent) {
      const t = e.target as Node;
      if (!wrapRef.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    }
    // Esc fecha e devolve o foco ao botão.
    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // O menu só existe depois de medir a posição: o foco vai ao 1º item nesse momento.
  useEffect(() => {
    if (open && pos) menuRef.current?.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus();
  }, [open, pos]);

  // Setas ↑/↓ andam pelos itens, como no protótipo.
  function onMenuKey(e: React.KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)") ?? [])];
    const i = items.indexOf(document.activeElement as HTMLButtonElement);
    const next = e.key === "ArrowDown" ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[next]?.focus();
  }

  async function askDelete() {
    setOpen(false);
    const ok = await confirm({
      title: "Excluir contato?",
      description: contact.name ? (
        <>
          Você está prestes a excluir <strong>{contact.name}</strong>. Não dá para desfazer.
        </>
      ) : (
        "Você está prestes a excluir o contato. Não dá para desfazer."
      ),
      confirmLabel: "Excluir contato",
      variant: "destructive",
      // O que o servidor faz hoje ao excluir (deleteContact): apaga conversas, notas e tarefas; o negócio fica.
      consequences: [
        "As conversas deste contato são apagadas, com todas as mensagens.",
        "As notas e as tarefas do contato também são apagadas.",
      ],
      extra: <p className="d4-ct-kept">Os negócios ficam no funil, sem contato.</p>,
    });
    if (!ok) return;
    try {
      await deleteMutation.mutateAsync(contact.id);
      toast.success("Contato excluído");
      router.push("/contacts");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir");
    }
  }

  return (
    <div ref={wrapRef} className="d4-ct-more">
      <button
        ref={triggerRef}
        type="button"
        className="d4-btn d4-ct-act"
        data-variant="icon"
        onClick={() => setOpen((v) => !v)}
        aria-label="Mais ações do contato"
        aria-haspopup="menu"
        aria-expanded={open}
        title="Mais ações"
      >
        <IconDots aria-hidden="true" />
      </button>
      {open && pos && typeof document !== "undefined"
        ? createPortal(
            <div
              ref={menuRef}
              className="d4-menu"
              role="menu"
              aria-label="Mais ações do contato"
              onKeyDown={onMenuKey}
              style={{ position: "fixed", top: pos.top, right: pos.right, zIndex: "var(--z-popover)" }}
            >
              {canEdit ? (
                <button
                  type="button"
                  role="menuitem"
                  className="d4-menu-item"
                  onClick={() => {
                    setOpen(false);
                    onEdit();
                  }}
                >
                  <IconPencil aria-hidden />
                  <span>Editar contato</span>
                </button>
              ) : null}
              <button
                type="button"
                role="menuitem"
                className="d4-menu-item"
                onClick={() => {
                  setOpen(false);
                  onMerge();
                }}
              >
                <IconUsersGroup aria-hidden />
                <span className="d4-menu-t">
                  <span>Mesclar com duplicata…</span>
                  <span className="d4-menu-d">Comparar campo a campo com um registro repetido</span>
                </span>
              </button>
              <D4Tip label="Dado pendente: ainda não dá para arquivar contatos." side="left">
                <button type="button" role="menuitem" className="d4-menu-item d4-ct-off" aria-disabled="true">
                  <IconArchive aria-hidden />
                  <span className="d4-menu-t">
                    <span className="d4-ct-offt">Arquivar <D4PendingBadge title="Ainda não dá para arquivar contatos." /></span>
                    <span className="d4-menu-d">Sai da lista; dá para desfazer</span>
                  </span>
                </button>
              </D4Tip>
              {canDelete ? (
                <>
                  <div className="d4-menu-sep" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    className="d4-menu-item"
                    data-tone="danger"
                    disabled={deleteMutation.isPending}
                    onClick={askDelete}
                  >
                    <IconTrash aria-hidden />
                    <span>Excluir contato</span>
                  </button>
                </>
              ) : null}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/* ── Cards ── */

function Card({
  icon: Icon,
  title,
  count,
  children,
}: {
  icon: TablerIcon;
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className="d4-scard d4-ct-card" aria-label={title}>
      <div className="d4-scard-head">
        <span className="d4-scard-ic" aria-hidden="true">
          <Icon />
        </span>
        <h2 className="d4-scard-title d4-ct-card-title">{title}</h2>
        {count != null ? (
          <span className="d4-count">
            {count}
            <span className="d4-sr"> no total</span>
          </span>
        ) : null}
      </div>
      {children}
    </section>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  return (
    <button
      type="button"
      className="d4-btn d4-ct-copy"
      data-variant="icon"
      aria-label={`Copiar ${label.toLowerCase()}`}
      title={`Copiar ${label.toLowerCase()}`}
      onClick={() => {
        void navigator.clipboard?.writeText(value).then(
          () => toast.success(`${label} copiado`),
          () => toast.error("Não foi possível copiar"),
        );
      }}
    >
      <IconCopy aria-hidden="true" />
    </button>
  );
}

function Field({ icon: Icon, label, children }: { icon: TablerIcon; label: string; children: ReactNode }) {
  return (
    <div className="d4-ct-fld">
      <span className="d4-ct-tile" aria-hidden="true">
        <Icon />
      </span>
      <dl>
        <dt>{label}</dt>
        <dd>{children}</dd>
      </dl>
    </div>
  );
}

function Missing({ children = "Não informado" }: { children?: ReactNode }) {
  return <span className="d4-ct-missing">{children}</span>;
}

function DataCard({ contact: c, stage }: { contact: ContactDetailDto; stage: string | null }) {
  // A API não manda "última interação": usa a conversa mais recente, quando existe.
  const lastTouch = (c.conversations ?? []).map((v) => v.updatedAt).filter((x): x is string => !!x).sort().pop() ?? null;
  return (
    <Card icon={IconId} title="Dados">
      <div className="d4-ct-fields">
        <Field icon={IconPhone} label="Telefone">
          {c.phone ? (
            <span className="d4-ct-val">
              <span className="d4-ct-num">{c.phone}</span>
              <CopyButton value={c.phone} label="Telefone" />
            </span>
          ) : (
            <Missing />
          )}
        </Field>
        <Field icon={IconMail} label="E-mail">
          {c.email ? (
            <span className="d4-ct-val">
              <span>{c.email}</span>
              <CopyButton value={c.email} label="E-mail" />
            </span>
          ) : (
            <Missing />
          )}
        </Field>
        <Field icon={IconBuilding} label="Empresa">
          {c.company ? c.company.name : <Missing>Sem empresa</Missing>}
        </Field>
        <Field icon={IconBriefcase} label="Cargo">
          <D4PendingBadge title="O cargo do contato ainda não é guardado." />
        </Field>
        <Field icon={IconUser} label="Responsável">
          {c.assignedTo ? c.assignedTo.name : <Missing>Sem responsável</Missing>}
        </Field>
        <Field icon={IconTarget} label="Score">
          {c.leadScore != null ? (
            <span>
              <span className="d4-ct-num">{c.leadScore}</span> de 100
            </span>
          ) : (
            <Missing />
          )}
        </Field>
        <Field icon={IconFlag} label="Estágio">
          {stage ?? <Missing />}
        </Field>
        <Field icon={IconWorld} label="Origem">
          {c.source ? c.source : <Missing />}
        </Field>
        <Field icon={IconClock} label="Última interação">
          {lastTouch ? <span className="d4-ct-num">{formatCalendarDateD4(lastTouch)}</span> : <Missing>Sem interação</Missing>}
        </Field>
        <Field icon={IconCalendar} label="Criado em">
          <span className="d4-ct-num">{formatCalendarDateD4(c.createdAt)}</span>
        </Field>
      </div>
    </Card>
  );
}

function dealTone(d: ContactDealDto, positions: Map<string, number>): D4StageTone {
  const status = (d.status ?? "").toUpperCase();
  if (status === "WON") return "won";
  if (status === "LOST") return "lost";
  // Cor da etapa pela posição no funil (lista de funis); sem ela, a 1ª cor.
  return (positions.get(d.stage?.id ?? "") ?? 0) + 1;
}

function DealsCard({ deals }: { deals: ContactDealDto[] }) {
  const pipelines = usePipelines(deals.length > 0);
  const positions = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of pipelines.data ?? []) {
      [...(p.stages ?? [])].sort((a, b) => a.position - b.position).forEach((s, i) => m.set(s.id, i));
    }
    return m;
  }, [pipelines.data]);

  return (
    <Card icon={IconBriefcase} title="Negócios" count={deals.length}>
      {deals.length ? (
        <ul className="d4-ct-rows">
          {deals.map((d) => {
            const value = typeof d.value === "number" ? d.value : d.value != null ? Number(d.value) : NaN;
            return (
              <li key={d.id}>
                <Link href={`/pipeline/${d.id}`} className="d4-ct-row">
                  <span className="d4-ct-row-main">
                    <span className="d4-ct-row-title">{d.title}</span>
                    <span className="d4-ct-row-meta">
                      <D4StagePill name={d.stage?.name ?? "Sem etapa"} tone={dealTone(d, positions)} />
                    </span>
                  </span>
                  <span className="d4-ct-row-end">
                    {Number.isFinite(value) ? <strong className="d4-ct-num">{formatBrlD4(value)}</strong> : null}
                    <IconChevronRight aria-hidden="true" />
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <D4State
          icon={IconBriefcase}
          headingLevel={3}
          title="Nenhum negócio"
          text="Este contato ainda não tem negócio no funil."
        />
      )}
    </Card>
  );
}

const CONV_STATUS: Record<string, string> = {
  OPEN: "Em aberto",
  PENDING: "Pendente",
  SNOOZED: "Adiada",
  RESOLVED: "Encerrada",
};

function conversationMeta(cv: ContactConversationDto): string {
  const parts = [CONV_STATUS[(cv.status ?? "").toUpperCase()] ?? null, cv.inboxName ?? null];
  return parts.filter(Boolean).join(" · ");
}

function ConversationsCard({ contact: c }: { contact: ContactDetailDto }) {
  const convs = c.conversations ?? [];
  return (
    <Card icon={IconMessageCircle} title="Conversas" count={convs.length}>
      {convs.length ? (
        <ul className="d4-ct-rows">
          {convs.map((cv) => {
            const ch = channelOf(cv.channel);
            return (
              <li key={cv.id}>
                <Link href={`/inbox?c=${encodeURIComponent(cv.id)}`} className="d4-ct-row">
                  <D4Avatar name={c.name} seed={c.id} imageUrl={c.avatarUrl} channel={ch} srLabel={false} />
                  <span className="d4-ct-row-main">
                    <span className="d4-ct-row-title">
                      {c.name} {ch ? <D4ChannelIcon channel={ch} /> : null}
                    </span>
                    <span className="d4-ct-row-meta">{conversationMeta(cv) || "Conversa"}</span>
                  </span>
                  {cv.updatedAt ? (
                    <span className="d4-ct-row-end">
                      <span className="d4-meta">{formatMessageTimeD4(cv.updatedAt)}</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : (
        <D4State
          icon={IconMessageCircle}
          headingLevel={3}
          title="Nenhuma conversa"
          text="Quando houver troca de mensagens, ela aparece aqui."
        />
      )}
    </Card>
  );
}

/* ── Linha do tempo (protótipo `timelineHtml`) ── */

type TlEntry = {
  key: string;
  at: Date;
  icon: TablerIcon;
  /** Marco (criou o negócio, ganho, perdido): fica fora do "em detalhe". */
  mile: boolean;
  tone?: "note" | "success";
  text: string;
  by?: string | null;
};

const ACTIVITY_ICON: Record<string, TablerIcon> = {
  CALL: IconPhone,
  EMAIL: IconMail,
  MEETING: IconCalendarEvent,
  TASK: IconChecklist,
  NOTE: IconNote,
  WHATSAPP: IconBrandWhatsapp,
};

function toEntry(it: ContactTimelineItemDto, i: number): TlEntry {
  const at = new Date(it.at);
  switch (it.kind) {
    case "activity":
      return {
        key: `a-${it.activity.id}-${i}`,
        at,
        icon: ACTIVITY_ICON[it.activity.type] ?? IconPoint,
        mile: false,
        tone: it.activity.completed ? "success" : undefined,
        text: it.activity.title,
        by: it.activity.user?.name,
      };
    case "note":
      return { key: `n-${it.note.id}-${i}`, at, icon: IconNote, mile: false, tone: "note", text: it.note.content, by: it.note.user?.name };
    case "deal": {
      const status = (it.deal.status ?? "").toUpperCase();
      const text =
        it.event === "created"
          ? `Criou o negócio ${it.deal.title}`
          : it.event === "closed"
            ? `${status === "WON" ? "Ganhou" : status === "LOST" ? "Perdeu" : "Encerrou"} o negócio ${it.deal.title}`
            : `Atualizou o negócio ${it.deal.title}`;
      return {
        key: `d-${it.deal.id}-${it.event}-${i}`,
        at,
        icon: it.event === "closed" && status === "WON" ? IconTrophy : it.event === "updated" ? IconPencil : IconBriefcase,
        mile: it.event !== "updated",
        tone: it.event === "closed" && status === "WON" ? "success" : undefined,
        text,
        by: it.deal.owner?.name,
      };
    }
    case "chat":
      return { key: `c-${i}`, at, icon: IconMessages, mile: false, text: it.title, by: it.authorName };
  }
}

function dayLabel(d: Date, now: Date): string {
  const day = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (day === today) return "Hoje";
  if (day === today - 86_400_000) return "Ontem";
  return d.toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
}

function groupByDay(items: ContactTimelineItemDto[], now: Date) {
  const groups: { day: string; items: TlEntry[] }[] = [];
  items
    .map(toEntry)
    .filter((e) => !Number.isNaN(e.at.getTime()))
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .forEach((e) => {
      const day = dayLabel(e.at, now);
      const last = groups[groups.length - 1];
      if (last && last.day === day) last.items.push(e);
      else groups.push({ day, items: [e] });
    });
  return groups;
}

function hhmm(d: Date): string {
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function TlItem({ e }: { e: TlEntry }) {
  const Icon = e.icon;
  return (
    <li className="d4-tl-item" data-mile={e.mile ? "" : undefined} data-tone={e.tone}>
      <span className="d4-tl-icon" aria-hidden="true">
        <Icon />
      </span>
      <div className="d4-tl-body">
        {e.text}
        {e.by ? <span className="d4-tl-by">{e.by}</span> : null}
      </div>
      <time className="d4-tl-time" dateTime={e.at.toISOString()}>
        {hhmm(e.at)}
      </time>
    </li>
  );
}

function TimelineCard({ contactId }: { contactId: string }) {
  const timeline = useContactTimeline(contactId);
  const addNote = useAddContactNote();
  const [note, setNote] = useState("");
  const groups = useMemo(() => groupByDay(timeline.data ?? [], new Date()), [timeline.data]);

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    const content = note.trim();
    if (!content) return;
    try {
      await addNote.mutateAsync({ id: contactId, content });
      setNote("");
      toast.success("Nota adicionada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao adicionar nota");
    }
  }

  return (
    <Card icon={IconHistory} title="Linha do tempo">
      <form className="d4-ct-note" onSubmit={submitNote}>
        <label htmlFor="d4-ct-note-input" className="d4-sr">
          Nova nota
        </label>
        <input
          id="d4-ct-note-input"
          className="d4-ct-note-input"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Escreva uma nota…"
          autoComplete="off"
        />
        <button type="submit" className="d4-btn" disabled={!note.trim() || addNote.isPending}>
          <IconNote aria-hidden="true" />
          <span>{addNote.isPending ? "Salvando…" : "Adicionar nota"}</span>
        </button>
      </form>
      {timeline.isLoading ? (
        <D4State kind="loading" icon={IconClock} headingLevel={3} title="Carregando a linha do tempo…" />
      ) : timeline.isError ? (
        <D4State kind="error" icon={IconHistory} headingLevel={3} title="Não foi possível carregar a linha do tempo" text={timeline.error?.message} />
      ) : groups.length ? (
        <div className="d4-tl">
          {groups.map((g, gi) => {
            const miles = g.items.filter((e) => e.mile);
            const rest = g.items.filter((e) => !e.mile);
            return (
              <section key={g.day} className="d4-tl-group" aria-label={g.day}>
                <h3 className="d4-tl-day">{g.day}</h3>
                {miles.length ? (
                  <ol className="d4-tl-list">
                    {miles.map((e) => (
                      <TlItem key={e.key} e={e} />
                    ))}
                  </ol>
                ) : null}
                {rest.length ? (
                  <details className="d4-tl-more" open={gi === 0 ? true : undefined}>
                    <summary>
                      <IconChevronRight aria-hidden="true" />
                      <span>
                        {rest.length} {rest.length === 1 ? "atividade" : "atividades"} em detalhe
                      </span>
                    </summary>
                    <ol className="d4-tl-list">
                      {rest.map((e) => (
                        <TlItem key={e.key} e={e} />
                      ))}
                    </ol>
                  </details>
                ) : null}
              </section>
            );
          })}
        </div>
      ) : (
        <D4State icon={IconHistory} headingLevel={3} title="Sem histórico ainda" text="As atividades deste contato aparecem aqui." />
      )}
    </Card>
  );
}
