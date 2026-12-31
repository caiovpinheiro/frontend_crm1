"use client";

/**
 * Janela "Respostas rápidas" da nova interface (D4) — protótipo d4-c2.js `qrView()`: raio do
 * campo de mensagem. O item "Modelos internos" do + abre a mesma janela com o nome dele (`models`).
 * Mostra os modelos internos (`GET /api/templates`): o CRM não tem campo de
 * atalho, então o chip "/atalho" é a 1ª palavra do nome — o que se digita
 * depois de "/" no campo de mensagem para achar o modelo no menu "/".
 * Setas movem o item ativo (e rolam a lista), Enter insere.
 */
import * as React from "react";
import Link from "next/link";
import { D4Tip } from "@/components/crm/d4/d4-tip";
import { IconBolt, IconPencil, IconPlus, IconSearch, IconStar, IconStarFilled, IconTemplate } from "@tabler/icons-react";

import { D4State } from "@/components/crm/d4/d4-state";
import { D4VarText, internalVariableName } from "@/components/crm/d4/d4-template";
import { InboxPickerDialogD4, InboxPickerSearchD4, InboxPickerStateD4 } from "./inbox-picker-d4";

const NEW_HREF = "/settings/message-models?tab=internal&new=1";
const editHref = (id: string) => `/settings/message-models?tab=internal&edit=${encodeURIComponent(id)}`;
const WA_HREF = "/settings/message-models?tab=whatsapp";
const LIST_ID = "d4-qr-list";

/**
 * `category`: agrupa a lista (sem o campo, como no raio, a lista sai corrida; vazia, "Geral").
 * `keywords`: o que a busca também acha (ex.: o grupo da resposta).
 */
type Item = { id: string; name: string; content: string | null; category?: string | null; keywords?: string };

function norm(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/** "/" + 1ª palavra do nome, sem acento — casa com o filtro do menu "/". */
export function templateShortcut(name: string): string {
  const first = norm(name).trim().split(/\s+/)[0] ?? "";
  return `/${first.replace(/[^a-z0-9_-]/g, "")}`;
}

/** Primeiro nome, sem "Dr./Dra./Sr./Sra." (protótipo `first()`). */
export function firstName(name: string): string {
  return name.trim().replace(/^(Dra?\.|Sra?\.)\s+/, "").split(/\s+/)[0] ?? "";
}

/**
 * Linha de Respostas rápidas do protótipo (d4-c2.js `qrView`): chip "/atalho" e título na mesma
 * linha (título com "…"), texto em até 2 linhas e lápis à direita. Usada também pelo menu "/",
 * para as duas listas não divergirem. É linha de grade (não opção de lista) porque tem dois
 * alvos: inserir e editar.
 */
export function D4QrItem({
  id,
  selected,
  shortcut,
  title,
  body,
  nameOf,
  onPick,
  onMouseEnter,
  keepFocus,
  disabled,
  busy,
  favorite,
  onToggleFavorite,
  editHref,
  editHint,
  onEditNavigate,
}: {
  id: string;
  selected: boolean;
  shortcut: string;
  title: string;
  /** Variáveis `{{…}}` que sobraram no texto viram etiqueta. */
  body: string;
  /** Nome de cada variável; sem isto, vale o catálogo dos modelos internos. */
  nameOf?: (key: string) => string | null;
  onPick: () => void;
  onMouseEnter?: () => void;
  /** O menu "/" mantém o foco no campo de mensagem ao clicar. */
  keepFocus?: boolean;
  disabled?: boolean;
  busy?: boolean;
  /** Estrela de favorito do menu "/"; sem `onToggleFavorite` ela não aparece. */
  favorite?: boolean;
  onToggleFavorite?: () => void;
  /** Sem endereço, o lápis fica desligado com `editHint`; sem os dois, não há lápis. */
  editHref?: string;
  editHint?: string;
  onEditNavigate?: () => void;
}) {
  return (
    <div id={id} className="d4-qr-item" role="row" aria-selected={selected} onMouseEnter={onMouseEnter}>
      <div className="d4-qr-cell" role="gridcell">
        <button
          type="button"
          className="d4-qr-main"
          tabIndex={-1}
          disabled={disabled}
          aria-busy={busy || undefined}
          onMouseDown={keepFocus ? (e) => e.preventDefault() : undefined}
          onClick={onPick}
        >
          <span className="d4-qr-top">
            <span className="d4-qr-short">{shortcut}</span>
            <strong title={title}>{title}</strong>
          </span>
          <span className="d4-qr-body">
            <D4VarText text={body} nameOf={nameOf ?? internalVariableName} />
          </span>
        </button>
      </div>
      {onToggleFavorite ? (
        <div role="gridcell">
          <D4Tip>
            <button
              type="button"
              className="d4-qr-edit d4-qr-fav"
              tabIndex={-1}
              aria-pressed={Boolean(favorite)}
              aria-label={favorite ? `Remover ${title} dos favoritos` : `Adicionar ${title} aos favoritos`}
              title={favorite ? "Remover dos favoritos" : "Favoritar"}
              onMouseDown={(e) => e.preventDefault()}
              onClick={onToggleFavorite}
            >
              {favorite ? <IconStarFilled aria-hidden /> : <IconStar aria-hidden />}
            </button>
          </D4Tip>
        </div>
      ) : null}
      {editHref || editHint ? (
        <div role="gridcell">
          {editHref ? (
            <Link href={editHref} className="d4-qr-edit" aria-label={`Editar ${shortcut}`} onClick={onEditNavigate}>
              <IconPencil aria-hidden />
            </Link>
          ) : (
            <D4Tip>
              <button type="button" className="d4-qr-edit" aria-label={`Editar ${shortcut}`} aria-disabled="true" title={editHint}>
                <IconPencil aria-hidden />
              </button>
            </D4Tip>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** Grupo da lista de Respostas rápidas: título, quantidade e uma dica curta (some no celular). */
export function D4QrGroup({
  label,
  count,
  hint,
  role = "rowgroup",
  children,
}: {
  label: string;
  /** `group` quando o conteúdo não são linhas da grade (aviso das automações). */
  role?: "rowgroup" | "group";
  count?: number;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="d4-qr-group" role={role} aria-label={label}>
      <p className="d4-qr-group-h" aria-hidden>
        <span>{label}</span>
        {typeof count === "number" ? <span className="d4-count" data-d4-quiet>{count}</span> : null}
        {hint ? <span className="d4-qr-group-hint">{hint}</span> : null}
      </p>
      <div className="d4-qr-group-rows" role="presentation">{children}</div>
    </div>
  );
}

export function RespostasRapidasD4<T extends Item>({
  open,
  onClose,
  query,
  setQuery,
  inputRef,
  items,
  isLoading,
  isError,
  onRetry,
  contactName,
  preview,
  pendingId,
  canManage,
  onPick,
  onOpenWhatsappTemplates,
  insertOnly = false,
  models = false,
  filters,
}: {
  open: boolean;
  onClose: () => void;
  query: string;
  setQuery: (q: string) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
  items: T[];
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  contactName: string | null;
  preview: (item: T) => string;
  pendingId: string | null;
  canManage?: boolean;
  onPick: (item: T) => void;
  onOpenWhatsappTemplates?: () => void;
  /** Só escolher e inserir (raio do campo de mensagem): sem criar, editar nem templates. */
  insertOnly?: boolean;
  /** Aberta por "Modelos internos" (menu +): o título e os textos dizem isso. */
  models?: boolean;
  /** Filtro entre a busca e a lista (grupos do raio). */
  filters?: React.ReactNode;
}) {
  const [idx, setIdx] = React.useState(0);
  const listRef = React.useRef<HTMLDivElement>(null);

  // Grupos por categoria, como na janela da produção; a busca também acha pela categoria.
  const groups = React.useMemo(() => {
    const k = norm(query.trim()).replace(/^\//, "");
    const byCat = new Map<string, T[]>();
    for (const t of items) {
      if (k && !norm(`${templateShortcut(t.name)} ${t.name} ${t.content ?? ""} ${t.category ?? ""} ${t.keywords ?? ""}`).includes(k)) continue;
      const label = t.category === undefined ? "" : t.category?.trim() || "Geral";
      const group = byCat.get(label);
      if (group) group.push(t);
      else byCat.set(label, [t]);
    }
    return [...byCat].map(([label, groupItems]) => ({ label, items: groupItems }));
  }, [items, query]);
  // ↑/↓ andam na ordem em que as linhas aparecem.
  const list = React.useMemo(() => groups.flatMap((g) => g.items), [groups]);

  // Ao reabrir, o ativo volta ao 1º (ajuste no render, sem efeito).
  const [wasOpen, setWasOpen] = React.useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setIdx(0);
  }

  const active = list[Math.min(idx, list.length - 1)] ?? null;
  const optionId = (t: T) => `d4-qr-${t.id}`;

  function move(step: 1 | -1) {
    if (!list.length) return;
    const next = (Math.min(idx, list.length - 1) + step + list.length) % list.length;
    setIdx(next);
    const el = listRef.current?.querySelector<HTMLElement>(`#${CSS.escape(optionId(list[next]))}`);
    el?.scrollIntoView?.({ block: "nearest" });
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      move(e.key === "ArrowDown" ? 1 : -1);
    } else if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      if (active && !pendingId) onPick(active);
    }
  }

  const nome = contactName ? firstName(contactName) : "";
  const description = nome
    ? `Insira no campo de mensagem para ${nome}. Você ainda pode editar antes de enviar.`
    : "Insira no campo de mensagem. Você ainda pode editar antes de enviar.";

  const novaHint = "Só gestores criam modelos";
  const newButton = (label: string, small = false) =>
    insertOnly ? null : canManage ? (
      <Link href={NEW_HREF} className="d4-qr-btn" data-d4-qr={small ? "sm" : "secondary"} onClick={onClose}>
        <IconPlus aria-hidden />
        {label}
      </Link>
    ) : (
      <button type="button" className="d4-qr-btn" data-d4-qr={small ? "sm" : "secondary"} aria-disabled="true" title={novaHint}>
        <IconPlus aria-hidden />
        {label}
      </button>
    );

  const waButton = onOpenWhatsappTemplates ? (
    <button type="button" className="d4-qr-btn d4-qr-start" data-d4-qr="ghost" onClick={onOpenWhatsappTemplates}>
      <IconTemplate aria-hidden />
      Templates do WhatsApp
    </button>
  ) : canManage ? (
    <Link href={WA_HREF} className="d4-qr-btn d4-qr-start" data-d4-qr="ghost" onClick={onClose}>
      <IconTemplate aria-hidden />
      Templates do WhatsApp
    </Link>
  ) : (
    <button
      type="button"
      className="d4-qr-btn d4-qr-start"
      data-d4-qr="ghost"
      aria-disabled="true"
      title="Templates do WhatsApp só em conversas do WhatsApp"
    >
      <IconTemplate aria-hidden />
      Templates do WhatsApp
    </button>
  );

  let body: React.ReactNode;
  if (isLoading) {
    body = (
      <div>
        <InboxPickerStateD4 loading />
      </div>
    );
  } else if (isError) {
    body = (
      <div>
        <InboxPickerStateD4 error="Falha ao carregar modelos." onRetry={onRetry} />
      </div>
    );
  } else if (!items.length) {
    body = (
      <div>
        <D4State
          kind="empty"
          icon={IconBolt}
          title={models ? "Nenhum modelo interno ainda" : "Nenhuma resposta rápida ainda"}
          text={insertOnly ? "Crie em Configurações, Respostas rápidas." : "Salve as frases que você mais repete e insira com um atalho."}
          actions={newButton(models ? "Criar o primeiro" : "Criar a primeira", true)}
        />
      </div>
    );
  } else if (!list.length) {
    body = (
      <div className="d4-qr-none-li">
        <p className="d4-qr-none">
          <IconSearch aria-hidden />
          {query.trim() ? <>{models ? "Nenhum modelo" : "Nenhuma resposta"} para “{query}”.</> : "Nenhuma resposta neste grupo."}
        </p>
        {newButton(models ? "Criar modelo com este atalho" : "Criar resposta com este atalho", true)}
      </div>
    );
  } else {
    body = groups.map((group) => {
      const rows = group.items.map((t) => (
        <D4QrItem
          key={t.id}
          id={optionId(t)}
          selected={t === active}
          shortcut={templateShortcut(t.name)}
          title={t.name}
          body={preview(t) || "Sem preview."}
          disabled={Boolean(pendingId)}
          busy={pendingId === t.id}
          onPick={() => onPick(t)}
          editHref={canManage && !insertOnly ? editHref(t.id) : undefined}
          editHint={insertOnly ? undefined : "Só gestores editam modelos"}
          onEditNavigate={onClose}
        />
      ));
      if (!group.label) return rows;
      return (
        <D4QrGroup key={group.label} label={group.label}>
          {rows}
        </D4QrGroup>
      );
    });
  }

  return (
    <InboxPickerDialogD4
      open={open}
      onClose={onClose}
      title={models ? "Modelos internos" : "Respostas rápidas"}
      description={description}
      maxHeight={666}
      footer={
        insertOnly ? undefined : (
          <>
            {waButton}
            {newButton(models ? "Novo modelo" : "Nova resposta")}
          </>
        )
      }
    >
      <div className="d4-qr">
        <InboxPickerSearchD4
          ref={inputRef}
          value={query}
          onChange={(v) => {
            setQuery(v);
            setIdx(0);
          }}
          label={models ? "Buscar modelo interno" : "Buscar resposta rápida"}
          placeholder="Buscar por atalho ou texto"
          listId={LIST_ID}
          popup="grid"
          activeId={active ? optionId(active) : undefined}
          onKeyDown={onKeyDown}
        />
        {filters}
        <div
          ref={listRef}
          className="d4-qr-list"
          id={LIST_ID}
          role={active && !isLoading && !isError ? "grid" : undefined}
          aria-label={active && !isLoading && !isError ? (models ? "Modelos internos" : "Respostas rápidas") : undefined}
        >
          {body}
        </div>
        <p className="d4-qr-hint">
          <span>
            <kbd className="d4-qr-kbd">↑</kbd> <kbd className="d4-qr-kbd">↓</kbd> escolher
          </span>
          <span>
            <kbd className="d4-qr-kbd">Enter</kbd> inserir
          </span>
          <span>
            Digite <kbd className="d4-qr-kbd">/</kbd> no campo de mensagem para abrir aqui
          </span>
        </p>
      </div>
    </InboxPickerDialogD4>
  );
}
