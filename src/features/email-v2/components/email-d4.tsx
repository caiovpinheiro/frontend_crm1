"use client";

/**
 * E-mail na nova interface (D4) — protótipo d4.html `vEmail` (`.cvi`, `.em-reader`): cabeçalho
 * com Escrever, linha de pastas em chips, lista de cartões e leitura em cartão; no celular a
 * lista ocupa a tela e a leitura abre por cima com Voltar.
 *
 * Só apresentação: contas, pastas, busca, envio, mover/spam/excluir e regras continuam em
 * `inbox-refatorado.tsx`. Sem dado na API (desligados, "dado pendente"): pastas Rascunhos e
 * Arquivados, selo "Anexo"/chip de anexos recebidos e a empresa do remetente.
 */
import * as React from "react";
import Link from "next/link";
import {
  IconAdjustments,
  IconArchive,
  IconArrowBackUp,
  IconArrowForwardUp,
  IconArrowLeft,
  IconCircleCheck,
  IconDots,
  IconFolder,
  IconInbox,
  IconListCheck,
  IconMail,
  IconMailOpened,
  IconPencil,
  IconRefresh,
  IconSearch,
  IconSend,
  IconShieldExclamation,
  IconTrash,
  IconX,
} from "@tabler/icons-react";

import { D4HeaderChips } from "@/components/crm/d4/d4-header-parts";
import { useMediaQuery } from "@/hooks/use-media-query";
import { D4Avatar, D4Menu, D4Select, D4State } from "@/components/crm/d4";
import { D4SelectionBar } from "@/components/crm/d4/d4-selection-bar";
import { D4PageHeader } from "@/components/crm/d4/d4-page-header";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";

import type { EmailAccount, EmailCustomFolder, EmailDetail, EmailFolder, EmailListItem } from "../api/types";
import { fullDate, shortTime, stripHtml } from "../utils/email-format";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";
import { EMAIL_PENDING } from "./compose-d4";
import { HtmlEmailFrame, decodeIfQuotedPrintable } from "./html-email-frame";

/** Em Excluídos, excluir de novo não apaga: o e-mail continua na mesma pasta. Por isso o botão fica desligado. */
export const EMAIL_DELETE_PENDING = "Dado pendente: ainda não dá para excluir para sempre. O e-mail continua em Excluídos.";

export interface EmailD4Props {
  accounts: EmailAccount[];
  accountsLoading: boolean;
  accountsError: string | null;
  selectedAccountId?: string;
  onSelectAccount: (id?: string) => void;
  customFolders: EmailCustomFolder[];
  selectedFolder: EmailFolder;
  selectedCustomFolderId: string | null;
  counts: { inbox: number; sent: number; spam: number; trash: number };
  folderUnread: number;
  onSelectFolder: (f: EmailFolder) => void;
  onSelectCustomFolder: (id: string | null) => void;
  search: string;
  onSearch: (v: string) => void;
  unreadOnly: boolean;
  onUnreadOnly: (v: boolean) => void;
  emails: EmailListItem[];
  loading: boolean;
  error: string | null;
  hasMore: boolean;
  onLoadMore: () => void;
  activeId: string | null;
  onOpen: (id: string) => void;
  onBack: () => void;
  detail: EmailDetail | null;
  detailLoading: boolean;
  selected: string[];
  setSelected: (ids: string[] | ((prev: string[]) => string[])) => void;
  onArchive: () => void;
  onSpam: () => void;
  onTrash: () => void;
  onReply: () => void;
  onForward: () => void;
  onNew: () => void;
  onRefresh: () => void;
  refreshing: boolean;
  onOpenRules: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function EmailD4(p: EmailD4Props) {
  // O corte do CSS do cabeçalho: até aqui pastas, busca e conta ficam na barra de baixo.
  const phone = useMediaQuery("(max-width: 760px)");
  const [selecting, setSelecting] = React.useState(false);
  const listRef = React.useRef<HTMLDivElement>(null);
  const account = p.accounts.find((a) => a.id === p.selectedAccountId);
  const who = account?.email ?? (p.accounts.length === 1 ? p.accounts[0].email : p.accounts.length ? "Todas as contas" : "Nenhuma conta");
  const unread = p.counts.inbox;
  const subtitle = `${who} · ${unread ? plural(unread, "não lido", "não lidos") : "tudo lido"}`;
  const filtering = Boolean(p.search.trim() || p.unreadOnly);
  const sysActive = p.selectedCustomFolderId === null;

  const folders: { id: string; label: string; Icon: typeof IconInbox; count?: number; on: boolean; onClick?: () => void; disabled?: boolean }[] = [
    { id: "INBOX", label: "Entrada", Icon: IconInbox, count: p.counts.inbox, on: sysActive && p.selectedFolder === "INBOX", onClick: () => p.onSelectFolder("INBOX") },
    { id: "SENT", label: "Enviados", Icon: IconSend, on: sysActive && p.selectedFolder === "SENT", onClick: () => p.onSelectFolder("SENT") },
    { id: "DRAFTS", label: "Rascunhos", Icon: IconPencil, on: false, disabled: true },
    { id: "ARCHIVED", label: "Arquivados", Icon: IconArchive, on: false, disabled: true },
    { id: "SPAM", label: "Spam", Icon: IconShieldExclamation, count: p.counts.spam, on: sysActive && p.selectedFolder === "SPAM", onClick: () => p.onSelectFolder("SPAM") },
    { id: "TRASH", label: "Excluídos", Icon: IconTrash, on: sysActive && p.selectedFolder === "TRASH", onClick: () => p.onSelectFolder("TRASH") },
    ...p.customFolders.map((f) => ({ id: f.id, label: f.name, Icon: IconFolder, count: f.unreadCount, on: p.selectedCustomFolderId === f.id, onClick: () => p.onSelectCustomFolder(f.id) })),
  ];
  const curFolder = folders.find((f) => f.on);

  const loadingAccounts = p.accountsLoading && !p.accounts.length;
  const folderOptions = folders
    .filter((f) => !f.disabled)
    .map((f) => ({ id: f.id, label: f.label, icon: f.Icon, count: f.count || undefined, countLabel: f.count ? plural(f.count, "não lido", "não lidos") : undefined }));
  const searchField = (
    <label className="d4-search d4-em-search">
      <IconSearch aria-hidden />
      <input type="search" value={p.search} onChange={(e) => p.onSearch(e.target.value)} placeholder={phone ? "Buscar por remetente, assunto ou conteúdo" : "Buscar e-mails…"} aria-label="Buscar e-mails" autoComplete="off" />
      {p.search ? (
        <button type="button" className="d4-em-clear" aria-label="Limpar busca" onClick={() => p.onSearch("")}>
          <IconX aria-hidden />
        </button>
      ) : null}
    </label>
  );
  const unreadChip = (
    <button type="button" className="d4-tchip d4-em-chip" aria-pressed={p.unreadOnly} onClick={() => p.onUnreadOnly(!p.unreadOnly)}>
      <IconMailOpened aria-hidden />
      Não lidos
    </button>
  );
  const accountSelect =
    p.accounts.length > 1 ? (
      <D4Select
        className="d4-em-acc"
        aria-label="Conta"
        value={p.selectedAccountId ?? "all"}
        onValueChange={(v) => p.onSelectAccount(v === "all" ? undefined : v)}
        options={[{ value: "all", label: "Todas as contas" }, ...p.accounts.map((a) => ({ value: a.id, label: a.email }))]}
      />
    ) : null;

  const header = (
    <D4PageHeader
      as="header"
      title="E-mail"
      hint={who}
      standard={{
        narrowSplit: true, // protótipo: d4.html:2172
        phoneGap: 8,
        phoneSubtitle: loadingAccounts ? "Carregando contas…" : subtitle,
        summary: p.accounts.length
          ? { items: [unread ? <><strong>{unread.toLocaleString("pt-BR")}</strong> {unread === 1 ? "não lido" : "não lidos"}</> : "tudo lido"] }
          : undefined,
        ...(phone || !p.accounts.length
          ? null
          : {
              selector: accountSelect,
              search: searchField,
              shortcuts: (
                <>
                  <D4HeaderChips label="Pastas" options={folderOptions} value={curFolder?.id ?? null} onChange={(id) => folders.find((f) => f.id === id)?.onClick?.()} />
                  {unreadChip}
                </>
              ),
              refresh: { label: "Atualizar e-mails", onRefresh: p.onRefresh, refreshing: p.refreshing, status: "Atualizando e-mails" },
            }),
        primary: (
          <button type="button" className="d4-btn d4-tk-new d4-em-new" data-d4-cta onClick={p.onNew} disabled={!p.accounts.length}>
            <IconPencil aria-hidden />
            <span>Escrever</span>
          </button>
        ),
        menu: (
          <D4Menu
            label="Mais ações de e-mail"
            tip
            menuLabel="Ações de e-mail"
            icon={phone ? undefined : IconDots}
            align="end"
            items={[
              ...(phone
                ? [{ label: p.refreshing ? "Atualizando…" : "Atualizar", icon: IconRefresh, loading: p.refreshing, disabled: !p.accounts.length, onSelect: p.onRefresh }]
                : []),
              { label: selecting ? "Sair da seleção" : "Selecionar e-mails", icon: IconListCheck, disabled: !p.emails.length && !selecting, onSelect: () => { setSelecting((s) => !s); p.setSelected([]); } },
              { label: "Regras", icon: IconAdjustments, disabled: !p.accounts.length, onSelect: p.onOpenRules },
              // sem dado na API: no celular são pastas desligadas da barra; no computador ficam aqui
              ...(phone
                ? []
                : [
                    ...folders.filter((f) => f.disabled).map((f) => ({ group: "Pastas", label: f.label, icon: f.Icon, disabled: true, pending: EMAIL_PENDING })),
                    ...(p.selectedFolder === "TRASH" ? [{ label: "Excluir para sempre", icon: IconTrash, disabled: true, pending: EMAIL_DELETE_PENDING, separated: true }] : []),
                  ]),
            ]}
          />
        ),
      }}
    />
  );

  if (p.accountsLoading && !p.accounts.length) {
    return (
      <div className="d4-em-page" aria-busy="true">
        {header}
        {/* busy "split" do protótipo (d4.html skBody): busca + 5 cartões; conversa com cabeçalho, bolhas e resposta */}
        <div className="d4-em-sk d4-em-split" role="status" aria-label="Carregando e-mails…">
          <div className="d4-em-sklist">
            <D4Skeleton className="d4-em-sk-chip" />
            {[0, 1, 2, 3, 4].map((i) => (
              <D4Skeleton key={i} className="d4-em-sk-card" />
            ))}
          </div>
          <div className="d4-em-skconv">
            <D4Skeleton className="d4-em-sk-panel" />
            <div className="d4-em-skbubbles">
              <D4Skeleton className="d4-em-sk-bubble" />
              <D4Skeleton className="d4-em-sk-bubble" />
              <D4Skeleton className="d4-em-sk-bubble" />
            </div>
            <D4Skeleton className="d4-em-sk-reply" />
          </div>
        </div>
      </div>
    );
  }

  if (!p.accounts.length) {
    return (
      <div className="d4-em-page">
        {header}
        <div className="d4-em-card d4-em-none">
          {p.accountsError ? (
            <D4State kind="error" title="Não foi possível carregar as contas de e-mail" text={p.accountsError} actions={<button type="button" className="d4-btn d4-em-primary" onClick={p.onRefresh}>Tentar de novo</button>} />
          ) : (
            <D4State icon={IconMail} title="Nenhuma conta de e-mail conectada" text="Conecte uma caixa por IMAP e SMTP para ler e responder e-mails aqui." actions={<Link href="/settings/email-accounts" className="d4-btn d4-em-primary">Conectar conta</Link>} />
          )}
        </div>
      </div>
    );
  }

  let list: React.ReactNode;
  if (p.loading && !p.emails.length) {
    list = [0, 1, 2].map((i) => (
      <li key={i}>
        <D4Skeleton className="d4-em-sk-card" />
      </li>
    ));
  } else if (p.error && !p.emails.length) {
    list = (
      <li className="d4-em-card">
        <D4State kind="error" title="Não foi possível carregar os e-mails" text={p.error} actions={<button type="button" className="d4-btn d4-em-primary" onClick={p.onRefresh}>Tentar de novo</button>} />
      </li>
    );
  } else if (!p.emails.length) {
    list = (
      <li className="d4-em-card">
        {filtering ? (
          <D4State kind="noresults" title="Nenhum e-mail com esses filtros" text="Confira a busca ou mostre também os lidos." onClear={() => { p.onSearch(""); p.onUnreadOnly(false); }} />
        ) : sysActive && p.selectedFolder === "INBOX" ? (
          <D4State kind="success" icon={IconCircleCheck} title="Caixa de entrada em dia" text="Você não tem e-mails pendentes." />
        ) : (
          <D4State icon={curFolder?.Icon ?? IconFolder} title="Pasta vazia" text="Esta pasta não tem e-mails." />
        )}
      </li>
    );
  } else {
    list = p.emails.map((m) => {
      const name = m.fromName || m.fromAddress;
      const isUnread = !m.isRead;
      const current = m.id === p.activeId;
      const sel = p.selected.includes(m.id);
      return (
        <li key={m.id}>
          <article className="d4-cvi d4-em-item" data-current={current ? "" : undefined} data-unread={isUnread ? "" : undefined} data-selecting={selecting ? "" : undefined} data-selected={selecting && sel ? "" : undefined}>
            {selecting ? (
              <label className="d4-cvi-open d4-cvi-check">
                <input type="checkbox" checked={sel} onChange={() => p.setSelected((s) => (s.includes(m.id) ? s.filter((x) => x !== m.id) : [...s, m.id]))} aria-label={`Selecionar e-mail de ${name}`} />
              </label>
            ) : (
              <button type="button" className="d4-cvi-open" aria-current={current ? "true" : undefined} onClick={() => p.onOpen(m.id)}>
                <span className="d4-sr">
                  Abrir e-mail de {name}
                  {isUnread ? ", não lido" : ""}
                </span>
              </button>
            )}
            <span className="d4-cvi-av">
              <D4Avatar size="md" name={name} seed={m.contact?.id ?? m.fromAddress} imageUrl={m.contact?.avatarUrl ?? null} srLabel={false} />
            </span>
            <span className="d4-cvi-main">
              <span className="d4-cvi-top">
                <span className="d4-cvi-name" title={name}>
                  {name}
                </span>
                <span className="d4-meta d4-cvi-time">{shortTime(m.receivedAt)}</span>
              </span>
              <span className="d4-cvi-mid">
                <span className="d4-em-subj">{m.subject || "(sem assunto)"}</span>
              </span>
              <span className="d4-cvi-mid">
                <span className="d4-cvi-last">
                  <span>{stripHtml(m.bodyText) || "(sem conteúdo)"}</span>
                </span>
              </span>
            </span>
          </article>
        </li>
      );
    });
  }

  const open = p.activeId !== null;

  return (
    <div className="d4-em-page">
      {header}
      {phone ? (
        <div className="d4-em-bar">
          <div className="d4-em-folders" role="group" aria-label="Pastas">
            {folders.map((f) => (
              <button key={f.id} type="button" className="d4-tchip d4-em-chip" aria-pressed={f.on} disabled={f.disabled} title={f.disabled ? EMAIL_PENDING : undefined} onClick={f.onClick}>
                <f.Icon aria-hidden />
                {f.label}
                {f.count ? (
                  <span className="d4-em-cnt" aria-label={plural(f.count, "não lido", "não lidos")}>
                    {f.count}
                  </span>
                ) : null}
              </button>
            ))}
          </div>
          <div className="d4-em-tools">
            {p.selectedFolder === "TRASH" ? <D4PendingBadge title={EMAIL_DELETE_PENDING} text="Excluir para sempre: dado pendente" /> : null}
            {searchField}
            {unreadChip}
            {accountSelect}
          </div>
        </div>
      ) : null}

      <div className="d4-em-split" data-open={open ? "" : undefined}>
        <section className="d4-em-listwrap" aria-label="Mensagens">
          <div
            ref={listRef}
            className="d4-em-scroll"
            onScroll={(e) => {
              const el = e.currentTarget;
              if (p.hasMore && !p.loading && el.scrollTop + el.clientHeight >= el.scrollHeight - 100) p.onLoadMore();
            }}
          >
            <ul className="d4-em-list" aria-busy={p.loading || undefined}>
              {list}
            </ul>
            {p.loading && p.emails.length ? (
              <p className="d4-em-meta d4-em-more" role="status">
                Carregando mais…
              </p>
            ) : null}
          </div>
        </section>

        <ReaderD4 {...p} />
      </div>

      {selecting ? (
        <D4SelectionBar
          count={p.selected.length}
          noun={{ one: "e-mail", other: "e-mails" }}
          onClear={() => {
            p.setSelected([]);
            setSelecting(false);
          }}
          onSelectAll={() => p.setSelected(p.emails.map((m) => m.id))}
          allSelected={p.emails.length > 0 && p.selected.length === p.emails.length}
          actions={[
            { key: "archive", label: "Arquivar", icon: IconArchive, onSelect: p.onArchive, disabled: !p.selected.length },
            { key: "spam", label: p.selectedFolder === "SPAM" ? "Não é spam" : "Spam", icon: IconShieldExclamation, onSelect: p.onSpam, disabled: !p.selected.length },
            p.selectedFolder === "TRASH"
              ? { key: "trash", label: "Excluir para sempre", icon: IconTrash, tone: "danger", disabled: true, hint: EMAIL_DELETE_PENDING }
              : { key: "trash", label: "Excluir", icon: IconTrash, tone: "danger", onSelect: p.onTrash, disabled: !p.selected.length },
          ]}
        />
      ) : null}
    </div>
  );
}

function ReaderD4(p: EmailD4Props) {
  const ref = React.useRef<HTMLElement>(null);
  const email = p.detail;
  React.useEffect(() => {
    if (ref.current) ref.current.scrollTop = 0;
  }, [email?.id]);

  if (!p.activeId || (!email && !p.detailLoading)) {
    return (
      <div className="d4-em-reader d4-em-reader-empty">
        <D4State icon={IconMailOpened} title="Nenhum e-mail selecionado" text="Escolha uma mensagem na lista para ler aqui." />
      </div>
    );
  }
  if (p.detailLoading || !email) {
    return (
      <article className="d4-em-reader" aria-label="E-mail aberto" aria-busy="true">
        <button type="button" className="d4-btn d4-em-back" aria-label="Voltar para a lista" onClick={p.onBack}>
          <IconArrowLeft aria-hidden />
        </button>
        <D4Skeleton className="d4-em-sk-line" />
        <D4Skeleton className="d4-em-sk-line d4-em-sk-short" />
        <D4Skeleton className="d4-em-sk-body" />
      </article>
    );
  }

  const fromName = email.fromName || email.fromAddress;
  const text = decodeIfQuotedPrintable(email.bodyText ?? "");
  const hasHtml = Boolean(email.bodyHtml?.trim());
  const spam = p.selectedFolder === "SPAM";
  const trash = p.selectedFolder === "TRASH";

  return (
    <article ref={ref} className="d4-em-reader" aria-label="E-mail aberto">
      <div className="d4-em-acts">
        <button type="button" className="d4-btn d4-em-back" aria-label="Voltar para a lista" onClick={p.onBack}>
          <IconArrowLeft aria-hidden />
        </button>
        <button type="button" className="d4-btn d4-em-sbtn" onClick={p.onReply}>
          <IconArrowBackUp aria-hidden />
          Responder
        </button>
        <button type="button" className="d4-btn d4-em-sbtn" onClick={p.onForward}>
          <IconArrowForwardUp aria-hidden />
          Encaminhar
        </button>
        <button type="button" className="d4-btn d4-em-sbtn" onClick={p.onArchive}>
          <IconArchive aria-hidden />
          Arquivar
        </button>
        <D4Menu
          className="d4-em-rmenu"
          icon={IconDots}
          label="Mais ações do e-mail"
          menuLabel="Ações do e-mail"
          align="end"
          items={[
            { label: spam ? "Não é spam" : "Marcar como spam", icon: IconShieldExclamation, onSelect: p.onSpam },
            trash
              ? { label: "Excluir para sempre", icon: IconTrash, tone: "danger", disabled: true, description: "Dado pendente: o e-mail continua em Excluídos", title: EMAIL_DELETE_PENDING }
              : { label: "Excluir", icon: IconTrash, tone: "danger", onSelect: p.onTrash },
          ]}
        />
      </div>
      <h2 className="d4-em-title">{email.subject || "(sem assunto)"}</h2>
      <div className="d4-em-from">
        <D4Avatar size="md" name={fromName} seed={email.contact?.id ?? email.fromAddress} imageUrl={email.contact?.avatarUrl ?? null} srLabel={false} />
        <div className="d4-em-fromt">
          <strong>{fromName}</strong>
          <div className="d4-em-meta">
            {email.fromAddress} · para {email.toAddress}
          </div>
        </div>
        <span className="d4-em-meta d4-em-num">{fullDate(email.receivedAt)}</span>
      </div>
      <hr className="d4-em-hr" />
      <div className="d4-em-body">
        {hasHtml ? (
          <HtmlEmailFrame d4 html={email.bodyHtml ?? ""} />
        ) : text.trim() ? (
          text.split(/\n{2,}/).map((para, i) => <p key={i}>{para}</p>)
        ) : (
          <p className="d4-em-meta">(sem conteúdo)</p>
        )}
      </div>
    </article>
  );
}
