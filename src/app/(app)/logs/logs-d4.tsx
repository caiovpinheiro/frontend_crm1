"use client";

/**
 * Logs › Eventos na nova interface (D4) — protótipo d4-m3.js (`logsPage`): barra (busca, período
 * Hoje · Ontem · 7 dias, pessoa), chips de tipo, um cartão por dia com os eventos (pessoa ou
 * sistema, texto, hora · tipo · origem) e "Detalhes" que abre o que mudou (antes e depois), os
 * dados do evento e os atalhos. No computador a barra e os chips ficam no cabeçalho da página. Só apresentação: busca, filtros, período e paginação ficam em
 * `_client.tsx`, com as mesmas chamadas da clássica.
 *
 * O CRM tem também o período de 30 dias (o padrão da tela), o filtro de ator e o de fase do funil
 * (botão Filtrar) e a paginação por cursor. "Exportar" abre o menu do protótipo com as opções desligadas.
 */
import * as React from "react";
import Link from "next/link";
import {
  IconAlertCircle,
  IconBolt,
  IconCalendarEvent,
  IconChevronDown,
  IconChevronUp,
  IconCopy,
  IconDownload,
  IconExternalLink,
  IconFileText,
  IconLink,
  IconList,
  IconMail,
  IconMinus,
  IconPlug,
  IconPlus,
  IconSearch,
  IconSettings,
  IconSparkles,
  IconTable,
  IconX,
  type TablerIcon,
} from "@tabler/icons-react";

import { D4DeniedState } from "@/components/crm/d4/d4-denied-state";
import { D4Avatar, D4MenuPopup, D4State } from "@/components/crm/d4";
import { PaginationGlass } from "@/components/crm/pagination-glass";
import { D4Skeleton } from "@/components/crm/d4/d4-skeleton";
import { callDayLabel } from "@/features/softphone/components/calls-d4";
import { D4PendingBadge } from "@/components/crm/d4/d4-pending-badge";

export const LOGS_PENDING_EXPORT = "Dado pendente: a exportação de Logs ainda não existe";
/** Selo único no topo do menu Exportar. */
export const LOGS_PENDING_BADGE = "Dado pendente";

/**
 * Frase do protótipo ("Ana Souza criou o negócio Plano Pro — Acme Ltda"): verbo por tipo de evento.
 * Só os tipos em que o nome gravado no evento é, com certeza, o objeto da frase. Nos outros a linha fica neutra
 * ("Ana Souza · Tarefa criada · Acme Ltda"). "Nota adicionada" fica de fora: o evento grava o nome de quem
 * escreveu, não o do contato ou negócio.
 */
export const LOGS_VERB_D4: Record<string, string> = {
  CREATED: "criou o negócio",
  DEAL_DELETED: "excluiu o negócio",
  STAGE_CHANGED: "mudou a etapa de",
  STATUS_CHANGED: "mudou o status de",
  OWNER_CHANGED: "mudou o responsável de",
  FIELD_UPDATED: "atualizou um campo de",
  CUSTOM_FIELD_UPDATED: "atualizou um campo personalizado de",
  TAG_ADDED: "adicionou uma tag a",
  TAG_REMOVED: "removeu uma tag de",
  PRODUCT_ADDED: "adicionou um produto a",
  PRODUCT_REMOVED: "removeu um produto de",
  CONTACT_CREATED: "criou o contato",
  CONTACT_DELETED: "excluiu o contato",
  CONTACT_FIELD_CHANGED: "atualizou um campo de",
  CONTACT_TAG_ADDED: "adicionou uma tag a",
  CONTACT_TAG_REMOVED: "removeu uma tag de",
  CONTACT_OWNER_CHANGED: "mudou o responsável de",
};

export type LogsPeriodKey = "today" | "yesterday" | "last_7" | "last_30";

/** Um evento já resolvido pela tela (rótulos, origem, link). */
export interface LogRowD4 {
  id: string;
  occurredAt: string;
  time: string;
  /** Data e hora completas para os detalhes. */
  when: string;
  actor: {
    label: string;
    sublabel: string | null;
    kind: "HUMAN" | "AI" | "AUTOMATION" | "INTEGRATION" | "SYSTEM";
    avatarUrl: string | null;
    seed: string;
  };
  /** Rótulo do tipo do evento ("Etapa alterada"). */
  label: string;
  /** Verbo da frase do protótipo ("criou o negócio"), só para os tipos conhecidos. */
  verb?: string | null;
  /** Tipo da entidade ("Negócio") e o nome dela. */
  entityType: string | null;
  entityLabel: string | null;
  entityIcon: TablerIcon;
  origin: string | null;
  /** Resumo do evento quando não há campo com antes e depois. */
  detail: string;
  change: { field: string; before: string; after: string } | null;
  href: string | null;
  hrefLabel: string | null;
  entityId: string | null;
  danger: boolean;
}

export interface LogsTypeChip {
  value: string;
  label: string;
  icon: TablerIcon;
  /** Total do período (estatísticas da API); `null` enquanto carrega. */
  count?: number | null;
  /** Tipo do protótipo que a API ainda não filtra: chip desligado com este texto. */
  pending?: string;
}

export interface LogsFeedD4Props {
  rows: LogRowD4[];
  loading: boolean;
  /** 403 na consulta principal, sem dado carregado: estado "sem acesso" no lugar do erro. */
  denied?: boolean;
  error: boolean;
  onRetry: () => void;
  demoBanner: React.ReactNode;
  /** Aviso de escopo do protótipo (callout), com o texto do CRM. */
  scope: React.ReactNode;
  /** Barra do celular: busca + Filtrar (peça da tela) com o período e a pessoa no meio. Sem ela (computador) os chips também não aparecem. */
  searchBar: React.ReactNode;
  filtering: boolean;
  /** Texto buscado (o que já foi para a API), para o vazio dizer o que não foi encontrado. */
  query?: string;
  onClearFilters: () => void;
  types: LogsTypeChip[];
  type: string;
  onType: (v: string) => void;
  /** Rodapé. */
  page: number;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  perPage: number;
  onPerPage: (n: number) => void;
  onCopyId: (id: string) => void;
  onCopyLink: (href: string) => void;
}

const PERIODS: { key: LogsPeriodKey; label: string }[] = [
  { key: "today", label: "Hoje" },
  { key: "yesterday", label: "Ontem" },
  { key: "last_7", label: "7 dias" },
  { key: "last_30", label: "30 dias" },
];

/**
 * Período (protótipo: segmentado Hoje · Ontem · 7 dias). O CRM abre nos últimos 30 dias (padrão de
 * sempre da tela), então "30 dias" entra no segmentado e já vem marcado ao abrir. O período livre fica no ⋯.
 */
export function LogsPeriodSegD4({ value, onChange }: { value: LogsPeriodKey | null; onChange: (k: LogsPeriodKey) => void }) {
  return (
    <div className="d4-seg d4-k1-lg-seg" role="group" aria-label="Período">
      {PERIODS.map((p) => (
        <button key={p.key} type="button" className="d4-seg-item" aria-pressed={value === p.key} onClick={() => onChange(p.key)}>
          {p.label}
        </button>
      ))}
    </div>
  );
}

/**
 * "Exportar" do protótipo (d4-m3.js `lgExport`): menu Planilha (CSV) · JSON · Enviar por e-mail.
 * O CRM ainda não exporta os eventos de Logs (nem a API nem a tela clássica): o menu abre e as três
 * opções ficam desligadas, com "Dado pendente".
 */
/** `summary`: linha do topo ("248 eventos dos últimos 30 dias"), só quando o total já está na tela. */
export function LogsExportD4({ summary }: { summary?: string } = {}) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={ref}
        type="button"
        className="d4-btn d4-k1-lg-export"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <IconDownload aria-hidden />
        <span>Exportar</span>
        <IconChevronDown aria-hidden className="d4-k1-lg-chev" />
      </button>
      {open ? (
        <D4MenuPopup
          anchor={ref}
          align="end"
          label="Exportar eventos"
          className="d4-k1-lg-export-menu"
          header={
            <span className="d4-k1-lg-exphead">
              {summary ? <span>{summary}</span> : null}
              <D4PendingBadge title={LOGS_PENDING_EXPORT} text={LOGS_PENDING_BADGE} />
            </span>
          }
          items={[
            { label: "Planilha (CSV)", icon: IconTable, description: "Uma linha por evento, com antes e depois", title: LOGS_PENDING_EXPORT, disabled: true },
            { label: "JSON", icon: IconFileText, description: "Para auditoria ou integração", title: LOGS_PENDING_EXPORT, disabled: true },
            { label: "Enviar por e-mail", icon: IconMail, title: LOGS_PENDING_EXPORT, disabled: true, separated: true },
          ]}
          onClose={(refocus) => {
            setOpen(false);
            if (refocus) ref.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}


const ACTOR_TILE: Record<"AI" | "AUTOMATION" | "INTEGRATION" | "SYSTEM", { icon: TablerIcon; tone: "ai" | "neutral" }> = {
  AI: { icon: IconSparkles, tone: "ai" },
  AUTOMATION: { icon: IconBolt, tone: "ai" },
  INTEGRATION: { icon: IconPlug, tone: "neutral" },
  SYSTEM: { icon: IconSettings, tone: "neutral" },
};

function ActorVisual({ actor }: { actor: LogRowD4["actor"] }) {
  if (actor.kind === "HUMAN") {
    return <D4Avatar size="sm" name={actor.label} imageUrl={actor.avatarUrl} srLabel={false} />;
  }
  const t = ACTOR_TILE[actor.kind];
  const Icon = t.icon;
  return (
    <span className="d4-k1-lg-tile" data-tone={t.tone}>
      <Icon aria-hidden />
    </span>
  );
}

function LogItem({ row, open, onToggle, onCopyId, onCopyLink }: { row: LogRowD4; open: boolean; onToggle: () => void; onCopyId: (id: string) => void; onCopyLink: (href: string) => void }) {
  const detailId = `d4-k1-ld-${row.id}`;
  const EntIcon = row.entityIcon;
  const person = row.actor.kind === "HUMAN";
  const facts: [string, string][] = [];
  if (!row.change && row.detail) facts.push(["Detalhe", row.detail]);
  if (row.entityType) facts.push([row.entityType, row.entityLabel ?? "—"]);
  facts.push(["Responsável", row.actor.sublabel ? `${row.actor.label} · ${row.actor.sublabel}` : row.actor.label]);
  facts.push(["Origem", row.origin ?? "—"]);
  facts.push(["Data", row.when]);
  facts.push(["Identificador", row.id]);
  return (
    <li className="d4-k1-lg-log" data-tone={row.danger ? "danger" : undefined} data-open={open ? "" : undefined}>
      <div className="d4-k1-lg-row d4-stbl-fr">
        <ActorVisual actor={row.actor} />
        <div className="d4-k1-lg-main">
          <p className="d4-k1-lg-text">
            {row.danger ? (
              <span className="d4-k1-lg-flag">
                <IconAlertCircle aria-hidden />
                <span className="d4-sr">Falha: </span>
              </span>
            ) : null}
            {person && row.verb && row.entityLabel ? (
              <>
                <b>{row.actor.label}</b> <span>{row.verb}</span> <b>{row.entityLabel}</b>
              </>
            ) : null}
            {person && !(row.verb && row.entityLabel) ? (
              <>
                <b>{row.actor.label}</b> <span className="d4-k1-lg-in">·</span>{" "}
              </>
            ) : null}
            {person && row.verb && row.entityLabel ? null : <span>{row.label}</span>}
            {row.entityLabel && !(person && row.verb) ? (
              <>
                {" "}
                <span className="d4-k1-lg-in">·</span> <b>{row.entityLabel}</b>
              </>
            ) : null}
          </p>
          <p className="d4-k1-lg-meta">
            <span className="d4-k1-num" suppressHydrationWarning>
              {row.time}
            </span>
            {row.entityType ? (
              <span className="d4-k1-lg-inline">
                <EntIcon aria-hidden />
                {row.entityType}
              </span>
            ) : null}
            {row.origin ? <span>{row.origin}</span> : null}
            {!person ? <span>{row.actor.label}</span> : null}
            {row.change ? <span>1 campo alterado</span> : row.detail ? <span className="d4-k1-lg-sum" suppressHydrationWarning>{row.detail}</span> : null}
          </p>
        </div>
        <button type="button" className="d4-btn d4-k1-lg-x" data-variant="ghost" aria-expanded={open} aria-controls={detailId} onClick={onToggle}>
          <span>{open ? "Ocultar" : "Detalhes"}</span>
          {open ? <IconChevronUp aria-hidden /> : <IconChevronDown aria-hidden />}
          <span className="d4-sr"> do evento {row.label}</span>
        </button>
      </div>
      {open ? (
        <div className="d4-k1-lg-detail" id={detailId}>
          {row.change ? (
            <div className="d4-k1-lg-diff" role="table" aria-label="O que mudou">
              <div className="d4-k1-lg-diffhead" role="row">
                <span role="columnheader">Campo</span>
                <span role="columnheader">Antes</span>
                <span role="columnheader">Depois</span>
              </div>
              <div className="d4-k1-lg-diffrow" role="row">
                <span role="cell" className="d4-k1-lg-field">
                  {row.change.field}
                </span>
                <span role="cell" className="d4-k1-lg-before">
                  <IconMinus aria-hidden />
                  <span className="d4-k1-lg-lbl">Antes: </span>
                  <span>{row.change.before}</span>
                </span>
                <span role="cell" className="d4-k1-lg-after">
                  <IconPlus aria-hidden />
                  <span className="d4-k1-lg-lbl">Depois: </span>
                  <span>{row.change.after}</span>
                </span>
              </div>
            </div>
          ) : null}
          <dl className="d4-k1-lg-facts">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd suppressHydrationWarning>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="d4-k1-lg-cluster">
            {row.href && row.hrefLabel ? (
              <Link href={row.href} className="d4-btn d4-k1-sbtn">
                <IconExternalLink aria-hidden />
                {row.hrefLabel}
              </Link>
            ) : null}
            <button type="button" className="d4-btn d4-k1-sbtn" data-variant="ghost" onClick={() => onCopyId(row.id)}>
              <IconCopy aria-hidden />
              Copiar identificador
            </button>
            {row.href ? (
              <button type="button" className="d4-btn d4-k1-sbtn" data-variant="ghost" onClick={() => onCopyLink(row.href!)}>
                <IconLink aria-hidden />
                Copiar link
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function LogsFeedD4(p: LogsFeedD4Props) {
  const [open, setOpen] = React.useState<Record<string, boolean>>({});
  const days = React.useMemo(() => {
    const map = new Map<string, LogRowD4[]>();
    for (const r of p.rows) {
      const k = callDayLabel(r.occurredAt);
      const arr = map.get(k);
      if (arr) arr.push(r);
      else map.set(k, [r]);
    }
    return Array.from(map.entries());
  }, [p.rows]);

  let body: React.ReactNode;
  if (p.loading) {
    body = (
      <div className="d4-k1-lg-sk" aria-hidden>
        <D4Skeleton className="d4-k1-lg-sk-title" />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <D4Skeleton key={i} className="d4-k1-lg-sk-row" />
        ))}
      </div>
    );
  } else if (p.denied) {
    body = <D4DeniedState to="aos Logs" />;
  } else if (p.error) {
    body = (
      <div className="d4-cl-day d4-k1-lg-fill">
        <D4State
          kind="error"
          title="Não foi possível carregar os eventos"
          text="A conexão falhou. Tente de novo em instantes."
          actions={
            <button type="button" className="d4-btn d4-k1-primary" onClick={p.onRetry}>
              Tentar de novo
            </button>
          }
        />
      </div>
    );
  } else if (p.rows.length === 0) {
    body = (
      <div className="d4-cl-day d4-k1-lg-fill">
        {p.filtering ? (
          <D4State
            icon={IconSearch}
            title="Nenhum evento com esses filtros"
            // A API procura no nome de quem fez e no nome gravado no evento; não procura por identificador.
            text={
              p.query
                ? `Nada encontrado para “${p.query}”. Busque pelo nome da pessoa ou do contato.`
                : "Mude o tipo, a pessoa ou o período para ver mais eventos."
            }
            actions={
              <button type="button" className="d4-btn d4-k1-primary" onClick={p.onClearFilters}>
                <IconX aria-hidden />
                Limpar filtros
              </button>
            }
          />
        ) : (
          <D4State icon={IconList} title="Nenhum evento ainda" text="Os eventos da operação aparecem aqui." />
        )}
      </div>
    );
  } else {
    body = days.map(([label, rows], i) => (
      <section key={label} className="d4-cl-day d4-k1-lg-day" aria-labelledby={`d4-k1-lg-day-${i}`}>
        <div className="d4-cl-dayhead">
          <span className="d4-cl-daytile">
            <IconCalendarEvent aria-hidden />
          </span>
          <h2 className="d4-cl-daytitle" id={`d4-k1-lg-day-${i}`} suppressHydrationWarning>
            {label}
          </h2>
          <span className="d4-cl-meta d4-k1-num">
            {rows.length} {rows.length === 1 ? "evento" : "eventos"}
          </span>
        </div>
        <ol className="d4-k1-lg-list d4-stbl-fl">
          {rows.map((r) => (
            <LogItem
              key={r.id}
              row={r}
              open={!!open[r.id]}
              onToggle={() => setOpen((o) => ({ ...o, [r.id]: !o[r.id] }))}
              onCopyId={p.onCopyId}
              onCopyLink={p.onCopyLink}
            />
          ))}
        </ol>
      </section>
    ));
  }

  const start = (p.page - 1) * p.perPage + 1;
  return (
    <div className="d4-k1-lg">
      {p.scope}
      {p.searchBar ? (
        <div className="d4-k1-lg-tools">
          <div className="d4-k1-lg-bar">
            {p.searchBar}
            {p.filtering ? (
              <button type="button" className="d4-btn d4-k1-tbtn" data-variant="ghost" onClick={p.onClearFilters}>
                <IconX aria-hidden />
                Limpar filtros
              </button>
            ) : null}
          </div>
          <div className="d4-k1-lg-types" role="group" aria-label="Tipo de evento">
            {p.types.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.value}
                  type="button"
                  className="d4-tchip d4-k1-lg-chip"
                  aria-pressed={p.type === t.value}
                  disabled={!!t.pending}
                  title={t.pending}
                  onClick={() => p.onType(t.value)}
                >
                  <Icon aria-hidden />
                  <span>{t.label}</span>
                  {t.value !== "ALL" && !t.pending && t.count != null ? (
                    <span className="d4-k1-lg-n d4-k1-num">{t.count.toLocaleString("pt-BR")}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
      {p.demoBanner}
      <div className="d4-k1-lg-body" aria-busy={p.loading}>
        {body}
      </div>
      {!p.loading && !p.error && p.rows.length > 0 ? (
        <PaginationGlass
          variant="d4"
          className="d4-k1-lg-foot"
          label={`${start.toLocaleString("pt-BR")}–${(start + p.rows.length - 1).toLocaleString("pt-BR")} ${p.rows.length === 1 && start === 1 ? "evento" : "eventos"} · página ${p.page}`}
          page={p.page}
          canPrev={p.canPrev}
          canNext={p.canNext}
          onPrev={p.onPrev}
          onNext={p.onNext}
          perPage={p.perPage}
          onPerPageChange={p.onPerPage}
        />
      ) : null}
    </div>
  );
}
