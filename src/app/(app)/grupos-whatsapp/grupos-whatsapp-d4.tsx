"use client";

/**
 * Grupos WhatsApp na nova interface (D4) — protótipo d4-wg.js / d4-wg.css.
 * Só apresentação: listas, sincronização, envio, respostas, reações, anexos,
 * áudio, assinatura e atalhos de participante vêm da página e de
 * `useGroupThread`/`useOpenGroupMember` (as mesmas chamadas da clássica).
 *
 * O que o protótipo não desenha e o CRM tem fica no lugar mais próximo:
 * prévia da última mensagem e não lidas na linha do grupo; emoji, anexo,
 * áudio e assinatura na barra do composer; "Dados do grupo" (apelido,
 * empresa, mídia/links/docs) num botão de ícone ao lado de Participantes.
 */
import Link from "next/link";
import { useState } from "react";
import {
  IconArrowLeft,
  IconCheck,
  IconChevronDown,
  IconClock,
  IconInbox,
  IconInfoCircle,
  IconLayoutKanban,
  IconPaperclip,
  IconPlug,
  IconRefresh,
  IconSearch,
  IconSend,
  IconUser,
  IconUsers,
  IconUsersGroup,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Avatar, D4Badge, D4Skeleton, D4State, formatPhoneText } from "@/components/crm/d4";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4LoadError, type D4LoadFailure } from "@/components/crm/d4/d4-error-state";
import { useMediaQuery } from "@/hooks/use-media-query";
import { isDeniedError } from "@/lib/load-error";
import { MessageContent } from "@/components/crm/message-bubble/message-content";
import { QuotedPreview, ReactionBadge } from "@/components/crm/message-bubble/bubble-parts";
import { MessageActionsMenu } from "@/components/crm/message-bubble/message-actions-menu";
import { formatWhatsapp } from "@/components/crm/message-bubble/media-helpers";
import { AudioRecorderButton, FilePickerButton } from "@/features/inbox-v2/extras";
import { EmojiButton } from "@/features/inbox-v2/extras/composer/emoji-button";
import { ReplyPreviewBar } from "@/features/inbox-v2/extras/composer/reply-preview-bar";
import { SignatureControl } from "@/features/inbox-v2/extras/composer/signature-control";
import { GroupInfoPanel } from "@/features/whatsapp-groups/group-info-panel";
import { groupDisplayName } from "@/features/whatsapp-groups/group-name";
import { groupListPreview, unreadBadgeLabel } from "@/features/whatsapp-groups/list-preview";
import { isGroupMediaMessage, toBubbleMessage, type GroupThreadMessage } from "@/features/whatsapp-groups/thread";
import type { WhatsAppGroupDetail, WhatsAppGroupListItem, WhatsAppGroupMember } from "@/features/whatsapp-groups/types";
import {
  groupErrorText,
  useGroupThread,
  useOpenGroupMember,
} from "@/features/whatsapp-groups/use-group-thread";

const plural = (n: number) => `${n} participante${n === 1 ? "" : "s"}`;

/** "dd/mm, hh:mm" no fuso do navegador (o mesmo toLocaleString do CRM). */
export function wgWhen(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export interface GruposWhatsAppD4Props {
  loading: boolean;
  /** A lista falhou sem nenhum dado carregado (não é "nenhum WhatsApp conectado"). */
  failure?: D4LoadFailure | null;
  connected: boolean;
  accountPhone: string | null;
  groups: WhatsAppGroupListItem[];
  q: string;
  onQ: (q: string) => void;
  selectedId: string | null;
  openedId: string | null;
  onSelect: (id: string) => void;
  mobileThread: boolean;
  onBack: () => void;
  syncing: boolean;
  onSync: () => void;
  group: WhatsAppGroupDetail | undefined;
  detailLoading: boolean;
  detailError: unknown;
  membersOpen: boolean;
  onToggleMembers: () => void;
}

const ABOUT = "Grupos da conta WhatsApp QR Code.";

export function GruposWhatsAppD4(p: GruposWhatsAppD4Props) {
  // O corte do CSS do cabeçalho.
  const phone = useMediaQuery("(max-width: 760px)");
  const ready = p.connected && !p.loading;
  const head = (
    <D4PageHeader
      className="d4-ix-ph d4-wg-ph"
      sticky={false}
      title="Grupos WhatsApp"
      hint={ABOUT}
      standard={{
        phoneGap: 8,
        phoneSubtitle: ABOUT,
        summary: ready && !p.failure && !p.q.trim()
          ? { items: [<><strong>{p.groups.length.toLocaleString("pt-BR")}</strong> {p.groups.length === 1 ? "grupo" : "grupos"}</>] }
          : undefined,
        refresh: ready && !phone ? { label: "Atualizar", onRefresh: p.onSync, refreshing: p.syncing, status: "Atualizando grupos" } : undefined,
        // no celular o Atualizar segue com o texto, como antes
        primary: ready && phone ? (
          <button
            type="button"
            className="d4-btn d4-wg-sync"
            aria-disabled={p.syncing || undefined}
            aria-busy={p.syncing || undefined}
            onClick={() => {
              if (!p.syncing) p.onSync();
            }}
          >
            {/* Gira com a animação `spin` do Tailwind (a D4 não cria @keyframes). */}
            <IconRefresh aria-hidden className={p.syncing ? "animate-spin" : undefined} />
            <span>Atualizar</span>
          </button>
        ) : null,
      }}
    />
  );

  if (p.loading) {
    return (
      <div className="d4-ix-page d4-wg-page" aria-busy="true">
        {head}
        <div className="d4-wg">
          <section className="d4-wg-list" aria-label="Carregando grupos">
            <D4Skeleton width="100%" height={44} radius={22} />
            <D4Skeleton width={140} height={12} />
            <div className="d4-wg-sk-list">
              {[0, 1, 2, 3, 4].map((i) => (
                <D4Skeleton key={i} width="100%" height={60} radius={16} />
              ))}
            </div>
          </section>
          <ConvSkeleton />
        </div>
        <span className="d4-sr">Carregando…</span>
      </div>
    );
  }

  if (p.failure) {
    return (
      <div className="d4-ix-page d4-wg-page">
        {head}
        <section className="d4-wg-off">
          {isDeniedError(p.failure.error) ? (
            <D4DeniedState to="a Grupos WhatsApp" card={false} />
          ) : (
            <D4LoadError {...p.failure} headingLevel={2} />
          )}
        </section>
      </div>
    );
  }

  if (!p.connected) {
    return (
      <div className="d4-ix-page d4-wg-page">
        {head}
        <section className="d4-wg-off">
          <div role="status">
            <D4State
              icon={IconUsersGroup}
              title="Nenhum WhatsApp QR Code conectado"
              text="Conecte um número em Canais (WhatsApp QR Code) para ver e gerenciar os grupos dessa conta."
              actions={
                <Link href="/settings/channels" className="d4-btn d4-btn-primary d4-wg-go">
                  <IconPlug aria-hidden />
                  <span>Ir para Canais</span>
                </Link>
              }
            />
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="d4-ix-page d4-wg-page">
      {head}
      <div className="d4-wg" data-open={p.mobileThread ? "" : undefined}>
        <GroupList {...p} />
        <section className="d4-wg-conv" aria-label={p.group ? groupDisplayName(p.group) : "Grupo"}>
          {!p.selectedId ? (
            <PaneState title="Selecione um grupo" text="Escolha um grupo à esquerda para ver as mensagens e enviar." />
          ) : p.detailLoading ? (
            <ConvSkeleton onBack={p.onBack} />
          ) : !p.group ? (
            <PaneState
              title="Grupo não encontrado"
              text={
                p.detailError
                  ? groupErrorText(p.detailError, "Não foi possível carregar o grupo.")
                  : "Atualize a lista e tente de novo."
              }
              onBack={p.onBack}
            />
          ) : (
            <GroupConv
              key={p.group.id}
              group={p.group}
              membersOpen={p.membersOpen}
              markReadOnView={p.openedId === p.group.id}
              onBack={p.onBack}
              onToggleMembers={p.onToggleMembers}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function ConvSkeleton({ onBack }: { onBack?: () => void }) {
  return (
    <div className="d4-wg-sk-conv" aria-busy="true" aria-hidden={onBack ? undefined : true}>
      {onBack ? (
        <div className="d4-wg-pane-top">
          <BackButton onBack={onBack} />
        </div>
      ) : null}
      <D4Skeleton width="100%" height={72} radius={24} />
      <D4Skeleton width="100%" height={48} radius={16} />
      <div className="d4-wg-sk-thread">
        <D4Skeleton width="55%" height={56} radius={18} />
        <D4Skeleton width="40%" height={44} radius={18} className="d4-wg-sk-out" />
        <D4Skeleton width="60%" height={56} radius={18} />
      </div>
      <D4Skeleton width="100%" height={48} radius={24} />
      {onBack ? <span className="d4-sr">Carregando…</span> : null}
    </div>
  );
}

function BackButton({ onBack }: { onBack: () => void }) {
  return (
    <button type="button" className="d4-btn d4-wg-back" data-variant="icon" aria-label="Voltar para a lista" onClick={onBack}>
      <IconArrowLeft aria-hidden />
    </button>
  );
}

function PaneState({ title, text, onBack }: { title: string; text: string; onBack?: () => void }) {
  return (
    <>
      {onBack ? (
        <div className="d4-wg-pane-top">
          <BackButton onBack={onBack} />
        </div>
      ) : null}
      <div className="d4-wg-pane-state" role="status">
        <D4State icon={IconUsersGroup} title={title} text={text} />
      </div>
    </>
  );
}

function GroupList(p: GruposWhatsAppD4Props) {
  const focusRow = (from: HTMLElement, dir: 1 | -1) => {
    const rows = Array.from(document.querySelectorAll<HTMLElement>("[data-d4-wg-row]"));
    const i = rows.indexOf(from);
    const next = i < 0 ? (dir === 1 ? rows[0] : null) : rows[i + dir] ?? (dir === -1 ? document.querySelector<HTMLElement>("[data-d4-wg-q]") : null);
    next?.focus();
  };
  return (
    <section className="d4-wg-list" aria-label="Grupos">
      <div className="d4-wg-find">
        <label className="d4-search">
          <IconSearch aria-hidden />
          <input
            type="search"
            data-d4-wg-q=""
            value={p.q}
            onChange={(e) => p.onQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                focusRow(e.currentTarget, 1);
              }
            }}
            placeholder="Buscar grupos..."
            aria-label="Buscar grupos"
            autoComplete="off"
          />
        </label>
        {p.accountPhone ? <p className="d4-wg-acct">Conta {phoneText(p.accountPhone)}</p> : null}
      </div>
      <ul className="d4-wg-items">
        {p.groups.length === 0 ? (
          <li className="d4-wg-none" role="status">
            {p.syncing ? "Sincronizando grupos…" : p.q.trim() ? "Nenhum grupo com esse nome." : "Nenhum grupo nesta conta ainda."}
          </li>
        ) : (
          p.groups.map((g) => {
            const active = p.selectedId === g.id;
            const preview = groupListPreview(g);
            const unread = active && p.openedId === g.id ? null : unreadBadgeLabel(g.unreadCount);
            return (
              <li key={g.id}>
                <button
                  type="button"
                  className="d4-wg-row"
                  data-d4-wg-row=""
                  aria-current={active ? "true" : undefined}
                  onClick={() => p.onSelect(g.id)}
                  onKeyDown={(e) => {
                    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
                      e.preventDefault();
                      focusRow(e.currentTarget, e.key === "ArrowDown" ? 1 : -1);
                    }
                  }}
                >
                  <span className="d4-tile">
                    <IconUsersGroup aria-hidden />
                  </span>
                  <span className="d4-wg-row-t">
                    <strong>{groupDisplayName(g)}</strong>
                    <span className="d4-wg-meta">
                      {preview ? (
                        <>
                          {preview.author ? <span className="d4-wg-meta-by">{preview.author}: </span> : null}
                          {formatWhatsapp(preview.text)}
                        </>
                      ) : (
                        plural(g.participantCount)
                      )}
                    </span>
                  </span>
                  {unread ? (
                    <span className="d4-count" aria-label={`${unread} mensagens não lidas`}>
                      {unread}
                    </span>
                  ) : null}
                </button>
              </li>
            );
          })
        )}
      </ul>
    </section>
  );
}

function GroupConv({
  group,
  membersOpen,
  markReadOnView,
  onBack,
  onToggleMembers,
}: {
  group: WhatsAppGroupDetail;
  membersOpen: boolean;
  markReadOnView: boolean;
  onBack: () => void;
  onToggleMembers: () => void;
}) {
  const {
    thread,
    messages,
    memberCount,
    draft,
    setDraft,
    setRecState,
    recording,
    replyTo,
    setReplyTo,
    emojiOpen,
    setEmojiOpen,
    emojiWrapRef,
    agentName,
    convFeatures,
    signature,
    scrollRef,
    inputRef,
    send,
    insertEmoji,
    sendFile,
    startReply,
    react,
  } = useGroupThread(group, markReadOnView);
  const [infoOpen, setInfoOpen] = useState(false);
  const [activeMember, setActiveMember] = useState<string | null>(null);
  const name = groupDisplayName(group);
  const listId = `d4-wg-mems-${group.id}`;

  return (
    <>
      <header className="d4-ix-head d4-wg-head">
        <BackButton onBack={onBack} />
        <span className="d4-tile d4-wg-head-tile">
          <IconUsersGroup aria-hidden />
        </span>
        <div className="d4-ix-who">
          <h2>{name}</h2>
          {group.description?.trim() ? <p className="d4-wg-desc">{group.description}</p> : null}
        </div>
        <button
          type="button"
          className="d4-btn d4-wg-mems-t"
          aria-expanded={membersOpen}
          aria-controls={listId}
          onClick={() => {
            setActiveMember(null);
            onToggleMembers();
          }}
        >
          <IconUsers aria-hidden />
          <span className="d4-wg-mems-l">Participantes</span>
          <span className="d4-count">{memberCount}</span>
          <IconChevronDown aria-hidden className="d4-wg-chev" />
        </button>
        <D4Tip>
          <button
            type="button"
            className="d4-btn d4-wg-info"
            data-variant="icon"
            aria-label="Dados do grupo"
            title="Dados do grupo"
            aria-pressed={infoOpen}
            onClick={() => setInfoOpen((v) => !v)}
          >
            <IconInfoCircle aria-hidden />
          </button>
        </D4Tip>
      </header>

      <div className="d4-wg-mems" hidden={!membersOpen}>
        <ul id={listId} className="d4-wg-mems-list">
          {group.members.length === 0 ? (
            <li className="d4-wg-none">Participantes ainda não sincronizados.</li>
          ) : (
            group.members.map((m) => (
              <MemberRowD4
                key={m.id}
                groupId={group.id}
                member={m}
                open={activeMember === m.id}
                onToggle={() => setActiveMember((cur) => (cur === m.id ? null : m.id))}
              />
            ))
          )}
        </ul>
      </div>

      <div ref={scrollRef} className="d4-wg-thread" role="log" aria-label={`Mensagens de ${name}`} tabIndex={0}>
        {thread.isLoading ? (
          <div className="d4-wg-sk-thread" aria-busy="true">
            <D4Skeleton width="55%" height={56} radius={18} />
            <D4Skeleton width="40%" height={44} radius={18} className="d4-wg-sk-out" />
            <span className="d4-sr">Carregando…</span>
          </div>
        ) : thread.isError && messages.length === 0 ? (
          <div className="d4-wg-th-empty" role="alert">
            <p>{groupErrorText(thread.error, "Não foi possível carregar as mensagens.")}</p>
            <button type="button" className="d4-btn" onClick={() => void thread.refetch()}>
              Tentar de novo
            </button>
          </div>
        ) : messages.length === 0 ? (
          <p className="d4-wg-th-empty">As mensagens do grupo aparecem aqui a partir de agora.</p>
        ) : (
          messages.map((msg) => <BubbleD4 key={msg.id} msg={msg} onReply={startReply} onReact={react} />)
        )}
      </div>

      <form
        className="d4-cp d4-wg-cp"
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
      >
        {replyTo && !recording ? (
          <ReplyPreviewBar
            replyTo={{
              id: replyTo.id,
              preview: replyTo.text,
              senderName: replyTo.fromMe ? "Você" : replyTo.fromName || phoneText(replyTo.fromPhone),
            }}
            onCancelReply={() => setReplyTo(null)}
          />
        ) : null}
        {convFeatures.agentSignatureEnabled && !recording ? (
          <div className="d4-cp-top">
            <SignatureControl
              signature={signature}
              agentName={agentName}
              signatureEditable={convFeatures.agentSignatureEditable}
            />
          </div>
        ) : null}
        <div className="d4-cp-row">
          <div className="d4-cp-field">
            <label className="d4-sr" htmlFor={`d4-wg-text-${group.id}`}>
              Mensagem para {name}
            </label>
            <textarea
              id={`d4-wg-text-${group.id}`}
              ref={inputRef}
              value={draft}
              hidden={recording}
              data-d4-cp-text=""
              className="resize-none border-none bg-transparent outline-none"
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send();
                }
              }}
              rows={1}
              maxLength={4096}
              placeholder="Mensagem"
            />
            {!recording ? (
              <>
                <EmojiButton
                  emojiWrapRef={emojiWrapRef}
                  emojiOpen={emojiOpen}
                  setEmojiOpen={setEmojiOpen}
                  inputDisabled={false}
                  busy={false}
                  insertEmoji={insertEmoji}
                />
                <FilePickerButton conversationId={null} sendFile={sendFile} tip="Anexar arquivo">
                  <IconPaperclip aria-hidden />
                </FilePickerButton>
              </>
            ) : null}
            {/* Sem texto, o áudio fica disponível (como na clássica). */}
            {!draft.trim() ? (
              <AudioRecorderButton
                conversationId={null}
                sendFile={sendFile}
                onStateChange={setRecState}
                className="h-9 w-9 shrink-0"
              />
            ) : null}
          </div>
          {!recording ? (
            <D4Tip label="Enviar mensagem">
              <button type="submit" className="d4-cp-send" aria-label="Enviar mensagem" disabled={!draft.trim()}>
                <IconSend aria-hidden />
              </button>
            </D4Tip>
          ) : null}
        </div>
      </form>

      {infoOpen ? (
        <GroupInfoPanel
          group={group}
          memberCount={memberCount}
          onClose={() => setInfoOpen(false)}
          members={
            group.members.length === 0 ? (
              <li className="d4-wg-none">Participantes ainda não sincronizados.</li>
            ) : (
              group.members.map((m) => (
                <MemberRowD4
                  key={m.id}
                  groupId={group.id}
                  member={m}
                  open={activeMember === m.id}
                  onToggle={() => setActiveMember((cur) => (cur === m.id ? null : m.id))}
                />
              ))
            )
          }
        />
      ) : null}
    </>
  );
}

/** Número com a mesma máscara de Canais; o que não é telefone fica como veio. */
const phoneText = (raw: string | null) => (raw ? (formatPhoneText(raw) ?? raw) : raw);

function BubbleD4({
  msg,
  onReply,
  onReact,
}: {
  msg: GroupThreadMessage;
  onReply: (m: GroupThreadMessage) => void;
  onReact: (m: GroupThreadMessage, emoji: string) => void;
}) {
  const mine = msg.fromMe;
  const author = msg.fromName || phoneText(msg.fromPhone) || "Participante";
  const [menuOpen, setMenuOpen] = useState(false);
  const actionable = msg.canReact && !msg.pending;
  const bubble = toBubbleMessage(msg);
  const hasReactions = msg.reactions.length > 0;
  const dir = mine ? "out" : "in";
  return (
    <div className="d4-bub-row d4-wg-bub-row" data-dir={dir} data-react={hasReactions ? "" : undefined}>
      <div className="d4-bub d4-wg-bub" data-dir={dir} data-pending={msg.pending ? "" : undefined}>
        {mine ? <span className="d4-sr">Você: </span> : <p className="d4-wg-from">{author}</p>}
        {msg.replyTo ? (
          <QuotedPreview
            snippet={msg.replyTo.text || "Mensagem"}
            direction={mine ? "out" : "in"}
            senderName={msg.replyTo.author}
            onLightBg={!mine}
          />
        ) : null}
        {isGroupMediaMessage(msg) && !msg.pending ? (
          <div className="d4-wg-text">
            <MessageContent message={bubble} isOutgoing={mine} />
          </div>
        ) : (
          <p className="d4-wg-text">{formatWhatsapp(msg.text)}</p>
        )}
        <div className="d4-wg-meta-row">
          <time dateTime={msg.createdAt}>{wgWhen(msg.createdAt)}</time>
          {mine ? msg.pending ? <IconClock aria-label="Enviando" /> : <IconCheck aria-label="Enviada" /> : null}
        </div>
        {hasReactions ? (
          <ReactionBadge
            reactions={msg.reactions}
            anchor={mine ? "left" : "right"}
            onClick={actionable ? () => setMenuOpen(true) : undefined}
          />
        ) : null}
      </div>
      {actionable ? (
        <MessageActionsMenu
          message={bubble}
          isOutgoing={mine}
          open={menuOpen}
          onOpenChange={setMenuOpen}
          onReply={() => onReply(msg)}
          onReact={(_m, emoji) => onReact(msg, emoji ?? "")}
          hideUnavailableActions
        />
      ) : null}
    </div>
  );
}

function MemberRowD4({
  groupId,
  member,
  open,
  onToggle,
}: {
  groupId: string;
  member: WhatsAppGroupMember;
  open: boolean;
  onToggle: () => void;
}) {
  const { openIn, pending } = useOpenGroupMember(groupId, member);
  const label = member.name || phoneText(member.phone) || member.jid;
  const actsId = `d4-wg-ma-${member.id}`;
  const role = member.isSuperAdmin ? "Super admin" : member.isAdmin ? "Admin" : "";
  return (
    <li>
      <button type="button" className="d4-wg-mem" aria-expanded={open} aria-controls={actsId} onClick={onToggle}>
        {member.name ? (
          <D4Avatar name={label} seed={member.jid} size="sm" srLabel={false} />
        ) : (
          <span className="d4-avatar d4-wg-mem-anon" data-size="sm" aria-hidden="true">
            <IconUser />
          </span>
        )}
        <span className="d4-wg-mem-t">
          <span className="d4-wg-mem-n">{label}</span>
          {member.phone && member.name ? <span className="d4-wg-meta">{phoneText(member.phone)}</span> : null}
        </span>
        {role ? <D4Badge>{role}</D4Badge> : null}
      </button>
      <div className="d4-wg-mem-acts" id={actsId} hidden={!open}>
        <button type="button" className="d4-btn" disabled={pending} aria-label={`Abrir ${label} no Inbox`} onClick={() => openIn("inbox")}>
          <IconInbox aria-hidden />
          <span>Inbox</span>
        </button>
        <button type="button" className="d4-btn" disabled={pending} aria-label={`Abrir ${label} no Pipeline`} onClick={() => openIn("pipeline")}>
          <IconLayoutKanban aria-hidden />
          <span>Pipeline</span>
        </button>
      </div>
    </li>
  );
}
