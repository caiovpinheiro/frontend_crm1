"use client";

/**
 * Bwipo Chat na nova interface (D4) — protótipo d4.html `vChat` (#/chat): cabeçalho da página,
 * lista Canais / Mensagens diretas em `.ch-row`, conversa com `.ix-head`, mensagens e composer.
 * Só apresentação: salas, pessoas, favoritos, arquivadas, silenciar, criar conversa/grupo,
 * pendências, busca e detalhes vêm de `TeamChatApp` (as mesmas chamadas da clássica).
 *
 * O que o CRM tem e o protótipo não desenha fica no lugar mais próximo do padrão D4:
 * busca da lista e o ⋯ (Novo grupo, Mostrar, Minhas pendências) no topo da lista (Nova conversa: no cabeçalho; no celular, no mesmo ⋯);
 * Fixar, Arquivar e Silenciar no ⋯ de cada linha (e no botão direito); Detalhes e Favoritar no
 * cabeçalho da conversa. Cargo do colega ("Gerente comercial") e Thread com respostas: dado pendente.
 */
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  IconArchive,
  IconArrowLeft,
  IconBell,
  IconBellOff,
  IconChecklist,
  IconChevronDown,
  IconHash,
  IconLayoutSidebarRight,
  IconMessage,
  IconPhone,
  IconVideo,
  IconMessagePlus,
  IconPin,
  IconPinnedOff,
  IconSearch,
  IconStar,
  IconStarOff,
  IconUsersPlus,
  IconUsersGroup,
  IconX,
} from "@tabler/icons-react";

import { D4Tip } from "@/components/crm/d4/d4-tip";
import { D4Avatar, D4ContextMenu, D4ListSkeleton, D4Menu, D4Skeleton, D4State, type D4MenuItem } from "@/components/crm/d4";
import { D4LoadError } from "@/components/crm/d4/d4-error-state";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";

import {
  DEFAULT_TEAM_CHAT_LIST_TAB,
  emptyListLabel,
  isTeamChatListTab,
  TEAM_CHAT_LIST_TABS,
  type TeamChatListTab,
} from "./filter-catalog";
import { favoriteKey, isGroupRoom, presenceOf } from "./helpers";
import { useMyWorkItems, type TeamChatTypingMap } from "./hooks";
import type { DirectRow, TeamChatPerson, TeamChatRoom, WorkItem } from "./types";

const TAB_STORAGE_KEY = "bwipo-chat-list-tab";

/** Rótulos de presença do protótipo (`PRESENCE`). */
export const D4_PRESENCE_LABEL = { online: "Online", away: "Ausente", offline: "Offline" } as const;

export function unreadSubtitle(total: number): string {
  if (total <= 0) return "Chat interno do time · nenhuma mensagem não lida";
  return `Chat interno do time · ${total} ${total === 1 ? "mensagem não lida" : "mensagens não lidas"}`;
}

const membersText = (n: number) => `${n} ${n === 1 ? "membro" : "membros"}`;

type Row =
  | { key: string; kind: "group"; room: TeamChatRoom; favId: string; at: number; unread: number; name: string; muted: boolean; roomId: string }
  | { key: string; kind: "dm"; row: DirectRow; favId: string; at: number; unread: number; name: string; muted: boolean; roomId: string | null };

function readStoredTab(): TeamChatListTab {
  if (typeof window === "undefined") return DEFAULT_TEAM_CHAT_LIST_TAB;
  try {
    const raw = localStorage.getItem(TAB_STORAGE_KEY);
    if (isTeamChatListTab(raw)) return raw;
  } catch {
    /* ignore */
  }
  return DEFAULT_TEAM_CHAT_LIST_TAB;
}

export interface TeamChatD4Props {
  meId: string;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  directs: DirectRow[];
  groups: TeamChatRoom[];
  activeId: string | null;
  favorites: string[];
  archived: string[];
  typing: TeamChatTypingMap;
  onToggleFavorite: (id: string) => void;
  onToggleArchived: (id: string) => void;
  onToggleMute: (roomId: string, muted: boolean) => void;
  onSelectRoom: (id: string) => void;
  onSelectPerson: (personId: string) => void;
  onNew: () => void;
  onNewGroup: () => void;
  /** Há conversa aberta (no celular a lista some e a conversa ocupa a tela). */
  open: boolean;
  /** Conversa aberta (`Thread` com `d4`), ou nada para o painel "Selecione uma conversa". */
  conv: ReactNode;
  /** Painel Detalhes, quando aberto. */
  aside: ReactNode;
}

export function TeamChatD4(p: TeamChatD4Props) {
  // O corte do CSS do cabeçalho: no celular "Nova conversa" continua no ⋯ da lista.
  const phone = useMediaQuery("(max-width: 760px)");
  const unreadTotal = useMemo(
    () => [...p.groups, ...p.directs.map((d) => d.room).filter((r): r is TeamChatRoom => !!r)].reduce((n, r) => n + (r.unread || 0), 0),
    [p.groups, p.directs],
  );
  const head = (
    <D4PageHeader
      className="d4-ix-ph d4-chat-ph"
      sticky={false}
      title="Bwipo Chat"
      hint="Chat interno do time"
      standard={{
        phoneGap: 8,
        phoneSubtitle: unreadSubtitle(unreadTotal),
        summary: p.loading || p.error
          ? undefined
          : {
              items: [
                unreadTotal > 0 ? (
                  <><strong>{unreadTotal.toLocaleString("pt-BR")}</strong> {unreadTotal === 1 ? "não lida" : "não lidas"}</>
                ) : (
                  "tudo lido"
                ),
              ],
            },
        primary: phone ? null : (
          <button type="button" className="d4-btn d4-btn-primary" onClick={p.onNew}>
            <IconMessagePlus aria-hidden />
            <span>Nova conversa</span>
          </button>
        ),
      }}
    />
  );

  if (p.loading) {
    return (
      <div className="d4-ix-page d4-chat-page" aria-busy="true">
        {head}
        <div className="d4-chat">
          <section className="d4-chat-list" aria-label="Carregando conversas">
            <D4Skeleton width="100%" height={40} radius={20} />
            <div className="d4-chat-sk-list">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <D4Skeleton key={i} width="100%" height={60} radius={16} />
              ))}
            </div>
          </section>
          <div className="d4-chat-conv d4-chat-sk-conv" aria-hidden="true">
            <D4Skeleton width="100%" height={64} radius={20} />
            <div className="d4-chat-sk-thread">
              <D4Skeleton width="55%" height={56} radius={18} />
              <D4Skeleton width="40%" height={44} radius={18} className="d4-chat-sk-out" />
              <D4Skeleton width="60%" height={56} radius={18} />
            </div>
            <D4Skeleton width="100%" height={120} radius={24} />
          </div>
        </div>
        <span className="d4-sr">Carregando…</span>
      </div>
    );
  }

  return (
    <div className="d4-ix-page d4-chat-page">
      {head}
      <div className="d4-chat" data-open={p.open ? "" : undefined} data-aside={p.aside ? "" : undefined}>
        <ChatListD4 {...p} phone={phone} />
        {p.conv ?? (
          <section className="d4-chat-conv d4-chat-pane" aria-label="Conversa">
            {p.error ? (
              <div className="d4-chat-pane-state" role="alert">
                <D4State
                  kind="error"
                  title="Não foi possível carregar o chat"
                  text={p.error}
                  actions={
                    <button type="button" className="d4-btn" onClick={p.onRetry}>
                      Tentar de novo
                    </button>
                  }
                />
              </div>
            ) : (
              <div className="d4-chat-pane-state" role="status">
                <D4State icon={IconMessage} title="Selecione uma conversa" text="Escolha um canal ou uma pessoa à esquerda para ver as mensagens." />
              </div>
            )}
          </section>
        )}
        {p.aside}
      </div>
    </div>
  );
}

function ChatListD4(p: TeamChatD4Props & { phone: boolean }) {
  const [query, setQuery] = useState("");
  // Mesma preferência da clássica. A D4 só monta no navegador (useUiD4Active vale false no SSR).
  const [tab, setTab] = useState<TeamChatListTab>(readStoredTab);
  const [archivedOpen, setArchivedOpen] = useState(false);
  const [pendencies, setPendencies] = useState(false);
  const q = query.trim().toLowerCase();

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const row of p.directs) {
      out.push({
        key: row.room?.id ?? `person-${row.person.id}`,
        kind: "dm",
        row,
        favId: favoriteKey({ roomId: row.room?.id, personId: row.person.id }),
        at: row.room?.lastMessageAt ? new Date(row.room.lastMessageAt).getTime() : 0,
        unread: row.room?.unread ?? 0,
        name: row.person.name,
        muted: Boolean(row.room?.muted),
        roomId: row.room?.id ?? null,
      });
    }
    for (const room of p.groups) {
      out.push({
        key: room.id,
        kind: "group",
        room,
        favId: room.id,
        at: room.lastMessageAt ? new Date(room.lastMessageAt).getTime() : 0,
        unread: room.unread,
        name: room.name,
        muted: Boolean(room.muted),
        roomId: room.id,
      });
    }
    return out.sort((a, b) => b.at - a.at || a.name.localeCompare(b.name, "pt-BR"));
  }, [p.directs, p.groups]);

  const matches = (r: Row) => {
    if (q && !r.name.toLowerCase().includes(q)) {
      const preview = (r.kind === "group" ? r.room.lastPreview : r.row.room?.lastPreview) ?? "";
      if (!preview.toLowerCase().includes(q)) return false;
    }
    if (tab === "unread") return r.unread > 0;
    if (tab === "favorites") return p.favorites.includes(r.favId);
    if (tab === "groups") return r.kind === "group";
    return true;
  };
  const live = rows.filter((r) => !p.archived.includes(r.key) && matches(r));
  const pinned = live.filter((r) => p.favorites.includes(r.favId));
  const rest = live.filter((r) => !p.favorites.includes(r.favId));
  const channels = rest.filter((r) => r.kind === "group");
  const dms = rest.filter((r) => r.kind === "dm");
  const archivedRows = rows.filter((r) => p.archived.includes(r.key) && (!q || r.name.toLowerCase().includes(q)));

  const pickTab = (next: TeamChatListTab) => {
    setTab(next);
    try {
      localStorage.setItem(TAB_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  };

  const menu: D4MenuItem[] = [
    ...(p.phone ? [{ label: "Nova conversa", icon: IconMessagePlus, onSelect: p.onNew }] : []),
    { label: "Novo grupo", icon: IconUsersPlus, onSelect: p.onNewGroup },
    ...TEAM_CHAT_LIST_TABS.map((t, i) => ({
      label: t.label,
      group: "Mostrar",
      checked: tab === t.id,
      radio: true,
      separated: i === 0,
      onSelect: () => pickTab(t.id),
    })),
    { label: pendencies ? "Voltar às conversas" : "Minhas pendências", icon: IconChecklist, separated: true, onSelect: () => setPendencies((v) => !v) },
  ];

  const section = (title: string, list: Row[]) =>
    list.length === 0 ? null : (
      <>
        <li className="d4-chat-label">
          {title}
        </li>
        {list.map((r) => (
          <ChRow key={r.key} r={r} {...p} />
        ))}
      </>
    );

  return (
    <section className="d4-chat-list" aria-label="Canais e mensagens diretas">
      <div className="d4-chat-find">
        <label className="d4-search">
          <IconSearch aria-hidden />
          <span className="d4-sr">Buscar conversas</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar conversas" autoComplete="off" />
        </label>
        <D4Menu label="Mais opções da lista" tip menuLabel="Conversas" items={menu} align="end" className="d4-chat-find-more" />
      </div>
      {pendencies ? (
        <PendenciesD4
          meId={p.meId}
          onOpenRoom={(id) => {
            setPendencies(false);
            p.onSelectRoom(id);
          }}
          onClose={() => setPendencies(false)}
        />
      ) : p.error && rows.length === 0 ? (
        <div className="d4-chat-none" role="alert">
          {p.error}
        </div>
      ) : live.length === 0 && archivedRows.length === 0 ? (
        <p className="d4-chat-none" role="status">
          {emptyListLabel(tab, Boolean(q))}
        </p>
      ) : (
        <ul className="d4-chat-items">
          {section("Fixadas", pinned)}
          {section("Canais", channels)}
          {section("Mensagens diretas", dms)}
          {archivedRows.length > 0 ? (
            <>
              <li className="d4-chat-label">
                <button type="button" className="d4-chat-arch" aria-expanded={archivedOpen} onClick={() => setArchivedOpen((v) => !v)}>
                  <IconArchive aria-hidden />
                  <span>Arquivadas</span>
                  <span className="d4-count">{archivedRows.length}</span>
                  <IconChevronDown aria-hidden className="d4-chat-arch-chev" />
                </button>
              </li>
              {archivedOpen ? archivedRows.map((r) => <ChRow key={r.key} r={r} {...p} />) : null}
            </>
          ) : null}
        </ul>
      )}
    </section>
  );
}

function ChRow({ r, ...p }: { r: Row } & TeamChatD4Props) {
  const [ctx, setCtx] = useState<{ x: number; y: number } | null>(null);
  const rowRef = useRef<HTMLButtonElement>(null);
  const active = r.roomId != null && r.roomId === p.activeId;
  const fav = p.favorites.includes(r.favId);
  const arch = p.archived.includes(r.key);
  const typing = r.roomId ? p.typing[r.roomId] : undefined;
  const person: TeamChatPerson | null = r.kind === "dm" ? r.row.person : null;
  const presence = person ? presenceOf(person) : null;
  const meta = typing
    ? r.kind === "dm"
      ? "Digitando…"
      : `${typing.name} está digitando…`
    : r.kind === "group"
      ? membersText(r.room.memberCount)
      : D4_PRESENCE_LABEL[presence ?? "offline"];
  // Última mensagem, com os mesmos textos da interface atual quando a conversa está vazia (`sidebar.tsx`).
  const preview =
    r.kind === "group" ? r.room.lastPreview || "Comece a conversa" : r.row.room?.lastPreview || "Enviar mensagem";
  const items: D4MenuItem[] = [
    { label: fav ? "Desafixar conversa" : "Fixar conversa", icon: fav ? IconPinnedOff : IconPin, onSelect: () => p.onToggleFavorite(r.favId) },
    { label: arch ? "Desarquivar conversa" : "Arquivar conversa", icon: IconArchive, onSelect: () => p.onToggleArchived(r.key) },
  ];
  if (r.roomId) {
    const roomId = r.roomId;
    items.push({
      label: r.muted ? "Ativar som" : "Silenciar",
      icon: r.muted ? IconBell : IconBellOff,
      onSelect: () => p.onToggleMute(roomId, r.muted),
    });
  }
  const open = () => {
    if (r.kind === "group") p.onSelectRoom(r.room.id);
    else if (r.row.room) p.onSelectRoom(r.row.room.id);
    else p.onSelectPerson(r.row.person.id);
  };
  const showCount = r.unread > 0 && !active;
  return (
    <li className="d4-chat-li">
      <button
        ref={rowRef}
        type="button"
        className="d4-ch-row"
        aria-current={active ? "true" : undefined}
        onClick={open}
        onContextMenu={(e) => {
          e.preventDefault();
          setCtx({ x: e.clientX, y: e.clientY });
        }}
      >
        {r.kind === "group" ? (
          <span className="d4-tile" aria-hidden="true">
            <IconHash />
          </span>
        ) : (
          <D4Avatar name={r.row.person.name} imageUrl={r.row.person.avatarUrl} size="md" presence={presence ?? undefined} srLabel={false} />
        )}
        <span className="d4-ch-row-t">
          <strong>{r.name}</strong>
          <span className="d4-ch-meta" data-typing={typing ? "" : undefined}>
            {r.muted ? <IconBellOff aria-label="Silenciada" role="img" /> : null}
            {meta}
          </span>
          <span className="d4-ch-meta d4-ch-prev" data-unread={showCount ? "" : undefined}>
            <span>{preview}</span>
          </span>
        </span>
        {showCount ? (
          <>
            <span className="d4-count" aria-hidden="true">
              {r.unread > 99 ? "99+" : r.unread}
            </span>
            <span className="d4-sr">, {r.unread} não lidas</span>
          </>
        ) : null}
      </button>
      <span className="d4-ch-more">
        <D4Menu label={`Mais ações de ${r.name}`} menuLabel={r.name} items={items} align="end" />
      </span>
      {ctx ? (
        <D4ContextMenu
          x={ctx.x}
          y={ctx.y}
          label={r.name}
          items={items}
          onClose={(refocus) => {
            setCtx(null);
            if (refocus) rowRef.current?.focus();
          }}
        />
      ) : null}
    </li>
  );
}

function mineOpenCount(item: WorkItem, meId: string) {
  if (!meId) return 0;
  return item.entries.filter((e) => e.status === "open" && e.assigneeId === meId).length;
}

/** "Minhas pendências" (clássica: MyPendenciesPanel) no lugar da lista, com as peças D4. */
function PendenciesD4({ meId, onOpenRoom, onClose }: { meId: string; onOpenRoom: (roomId: string) => void; onClose: () => void }) {
  const { data, isLoading, isLoadingError, error, refetch } = useMyWorkItems(true);
  const items = (data?.items ?? [])
    .filter((item) => item.entries.some((e) => e.status === "open"))
    .slice()
    .sort((a, b) => mineOpenCount(b, meId) - mineOpenCount(a, meId));
  return (
    <div className="d4-chat-pend">
      <div className="d4-chat-pend-h">
        <h2>Minhas pendências</h2>
        <button type="button" className="d4-btn" data-variant="icon" aria-label="Fechar pendências" onClick={onClose}>
          <IconX aria-hidden />
        </button>
      </div>
      {isLoading ? (
        <D4ListSkeleton rows={4} />
      ) : isLoadingError ? (
        <D4LoadError error={error} onRetry={() => void refetch()} />
      ) : items.length === 0 ? (
        <p className="d4-chat-none" role="status">
          Nada pendente.
        </p>
      ) : (
        <ul className="d4-chat-items">
          {items.map((item) => {
            const open = item.entries.filter((e) => e.status === "open");
            const mine = open.filter((e) => e.assigneeId === meId);
            return (
              <li key={item.id} className="d4-chat-li">
                <button type="button" className="d4-ch-row" data-mine={mine.length > 0 ? "" : undefined} disabled={!item.roomId} onClick={() => item.roomId && onOpenRoom(item.roomId)}>
                  <span className="d4-tile" aria-hidden="true">
                    <IconChecklist />
                  </span>
                  <span className="d4-ch-row-t">
                    <strong>{item.title}</strong>
                    <span className="d4-ch-meta">
                      {mine.length > 0
                        ? `${mine.length} com você${open.length > mine.length ? ` · ${open.length - mine.length} outros` : ""}`
                        : `${open.length} aberto${open.length === 1 ? "" : "s"}`}
                      {item.originLabel ? ` · ${item.originLabel}` : ""}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ═══ Conversa aberta: cabeçalho (protótipo header.ix-head) ═══ */

export function ChatHeadD4({
  room,
  detailsOpen,
  detailsBadge,
  favorited,
  typing,
  searchQuery,
  onSearchChange,
  onBack,
  onToggleDetails,
  onToggleFavorite,
  onAddMembers,
}: {
  room: TeamChatRoom;
  detailsOpen: boolean;
  detailsBadge: number;
  favorited: boolean;
  typing?: { userId: string; name: string } | null;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onBack: () => void;
  onToggleDetails: () => void;
  onToggleFavorite: () => void;
  onAddMembers: () => void;
}) {
  const [searchOpen, setSearchOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const searchBtn = useRef<HTMLButtonElement>(null);
  const isDirect = room.kind === "DM";
  const presence = isDirect && room.peer ? presenceOf(room.peer) : null;
  const sub = typing
    ? isDirect
      ? "Digitando…"
      : `${typing.name} está digitando…`
    : isDirect
      ? D4_PRESENCE_LABEL[presence ?? "offline"]
      : membersText(room.memberCount);
  const closeSearch = () => {
    setSearchOpen(false);
    onSearchChange("");
    searchBtn.current?.focus();
  };
  const phone = useMediaQuery("(max-width: 760px)");
  const items: D4MenuItem[] = [
    { label: favorited ? "Remover dos favoritos" : "Favoritar", icon: favorited ? IconStarOff : IconStar, onSelect: onToggleFavorite },
  ];
  if (isGroupRoom(room)) items.push({ label: "Editar grupo", icon: IconUsersGroup, onSelect: onAddMembers });
  // No celular o cabeçalho não comporta tudo: Ligar e Vídeo (desligados, dado pendente) vão para o ⋯.
  if (phone) {
    items.push(
      { label: "Ligar · dado pendente", icon: IconPhone, disabled: true, separated: true, onSelect: () => {} },
      { label: "Chamada de vídeo · dado pendente", icon: IconVideo, disabled: true, onSelect: () => {} },
    );
  }
  const where = isDirect ? "Buscar na conversa" : "Buscar no canal";

  return (
    <>
      <header className="d4-ix-head d4-chat-head">
        <button type="button" className="d4-btn d4-ix-back" data-variant="icon" aria-label="Voltar para a lista" onClick={onBack}>
          <IconArrowLeft aria-hidden />
        </button>
        {isDirect && room.peer ? (
          <D4Avatar name={room.peer.name} imageUrl={room.peer.avatarUrl} size="md" presence={presence ?? undefined} srLabel={false} />
        ) : (
          <span className="d4-tile" aria-hidden="true">
            <IconHash />
          </span>
        )}
        <div className="d4-ix-who">
          <h2>{room.name}</h2>
          <div>
            <span className={typing ? "d4-chat-typing" : undefined}>{sub}</span>
          </div>
        </div>
        <div className="d4-ix-acts">
          {/* Chamadas internas: o CRM ainda não tem; ficam à vista, desligadas (sem toast). */}
          {phone ? null : (
            <>
              <D4Tip>
                <button type="button" className="d4-btn d4-ix-tool" data-variant="icon" disabled aria-label="Ligar" title="Ligar: dado pendente">
                  <IconPhone aria-hidden />
                </button>
              </D4Tip>
              <D4Tip>
                <button type="button" className="d4-btn d4-ix-tool" data-variant="icon" disabled aria-label="Chamada de vídeo" title="Chamada de vídeo: dado pendente">
                  <IconVideo aria-hidden />
                </button>
              </D4Tip>
            </>
          )}
          <D4Tip>
            <button
              ref={searchBtn}
              type="button"
              className="d4-btn d4-ix-tool"
              data-variant="icon"
              aria-label={where}
              title={where}
              aria-pressed={searchOpen}
              onClick={() => {
                if (searchOpen) closeSearch();
                else {
                  setSearchOpen(true);
                  requestAnimationFrame(() => inputRef.current?.focus());
                }
              }}
            >
              <IconSearch aria-hidden />
            </button>
          </D4Tip>
          <D4Tip>
            <button
              type="button"
              className="d4-btn d4-ix-tool d4-chat-det"
              data-variant="icon"
              aria-label={detailsBadge > 0 && !detailsOpen ? `Detalhes da conversa, ${detailsBadge} itens` : "Detalhes da conversa"}
              title="Detalhes"
              aria-pressed={detailsOpen}
              onClick={onToggleDetails}
            >
              <IconLayoutSidebarRight aria-hidden />
              {detailsBadge > 0 && !detailsOpen ? (
                <span className="d4-count" aria-hidden="true">
                  {detailsBadge > 99 ? "99+" : detailsBadge}
                </span>
              ) : null}
            </button>
          </D4Tip>
          <D4Menu label="Mais ações da conversa" tip menuLabel="Conversa" items={items} align="end" className="d4-ix-tool" />
        </div>
      </header>
      {searchOpen ? (
        <div className="d4-ix-find d4-chat-findbar">
          <label className="d4-search">
            <IconSearch aria-hidden />
            <span className="d4-sr">{where}</span>
            <input
              ref={inputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  closeSearch();
                }
              }}
              placeholder={isDirect ? "Buscar nesta conversa" : `Buscar em #${room.name}`}
              autoComplete="off"
            />
          </label>
          <button type="button" className="d4-btn" data-variant="icon" aria-label="Fechar busca" onClick={closeSearch}>
            <IconX aria-hidden />
          </button>
        </div>
      ) : null}
    </>
  );
}

/** Painel Detalhes (clássica: coluna de 320px) no lugar do `.aside` do protótipo. Esc fecha. */
export function ChatAsideD4({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <aside
      className="d4-chat-aside"
      aria-label="Detalhes da conversa"
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      {children}
    </aside>
  );
}
