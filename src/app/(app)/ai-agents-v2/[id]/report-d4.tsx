"use client";

/** Aba "Relatório" na nova interface (D4) — protótipo d4-ag.js `RENDER.relatorio`, `scoreHero` e `barList`. */
import * as React from "react";
import {
  IconAlertTriangle,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconCircleCheck,
  IconDownload,
  IconExternalLink,
  IconLoader2,
  IconPlayerPlay,
  IconSearch,
} from "@tabler/icons-react";

import { D4Badge, type D4Tone } from "@/components/crm/d4";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";

import { CardD4, FieldD4, Input, SelectNative } from "./form";
import { D4Seg } from "./ui";
import { TilesD4 } from "./validation-d4";

/* ── Peças ───────────────────────────────────────────────────────────────── */

export type BarD4 = { id: string; label: string; count: number; title?: string; /** Parte do total, ao lado do nome. */ share?: string; tone?: D4Tone };

/** Ocorrências em barras, da maior para a menor; as zeradas viram uma linha só. */
export function BarListD4({ items }: { items: BarD4[] }) {
  const on = items.filter((i) => i.count > 0).sort((a, b) => b.count - a.count);
  const off = items.filter((i) => i.count === 0);
  if (on.length === 0) {
    return (
      <p className="d4-ag-ok">
        <IconCircleCheck aria-hidden />
        Nenhuma ocorrência no período.
      </p>
    );
  }
  return (
    <>
      <ul className="d4-ag-bars">
        {on.map((i) => (
          <li key={i.id} title={i.title}>
            <span>
              {i.label}
              {i.share ? <span className="d4-ag-hint"> {i.share}</span> : null}
            </span>
            <span className="d4-ag-meter" data-d4-tone={i.tone ?? "warning"} aria-hidden>
              <span style={{ width: `${Math.max(6, Math.round((i.count / on[0].count) * 100))}%` }} />
            </span>
            <strong>{i.count}</strong>
          </li>
        ))}
      </ul>
      {off.length > 0 ? (
        <p className="d4-ag-ok d4-ag-hint">
          <IconCircleCheck aria-hidden />
          Sem ocorrência: {off.map((i) => i.label).join(" · ")}
        </p>
      ) : null}
    </>
  );
}

export function ConversationLinkD4({ number }: { number: number | null }) {
  return (
    <a href={`/inbox?c=${number ?? ""}`} target="_blank" rel="noreferrer" className="d4-ag-src">
      Conversa {number ?? "—"}
      <IconExternalLink aria-hidden />
      <span className="d4-sr"> (abre em outra aba)</span>
    </a>
  );
}

/** Exemplos por trás dos números: fechados até pedir, com o filtro que a lista tem. */
export function ExamplesD4<T extends string>({
  summary,
  filterLabel,
  value,
  onChange,
  options,
  hint,
  children,
}: {
  summary: string;
  filterLabel: string;
  value: T;
  onChange: (v: T) => void;
  options: Array<{ value: T; label: string }>;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="d4-ag-det d4-ag-more-d">
      <summary>{summary}</summary>
      <div className="d4-ag-stack">
        {options.length > 2 ? (
          <FieldD4 label={filterLabel} hint={hint} className="d4-ag-addf">
            <SelectNative value={value} onChange={(e) => onChange(e.target.value as T)}>
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </SelectNative>
          </FieldD4>
        ) : null}
        <ul className="d4-ag-subs">{children}</ul>
      </div>
    </details>
  );
}

function ErrorD4({ children }: { children: React.ReactNode }) {
  return (
    <p className="d4-ag-err" role="alert">
      {children}
    </p>
  );
}

/* ── Auditoria do motor ──────────────────────────────────────────────────── */

export type AuditItemD4 = { id: string; number: number | null; contact: string | null; findings: Array<{ label: string; at: string; detail: string }> };

export function EngineAuditD4<P extends string, F extends string>({
  period,
  periods,
  onPeriod,
  error,
  data,
  only,
  onOnly,
  flags,
}: {
  period: P;
  periods: Array<{ value: P; label: string }>;
  onPeriod: (p: P) => void;
  error: string | null;
  data: { index: number | null; conversations: number; withDefects: number; turns: number; truncated: boolean; items: AuditItemD4[]; totalItems: number } | null;
  only: F | "all";
  onOnly: (f: F | "all") => void;
  flags: Array<BarD4 & { id: F }>;
}) {
  const index = data?.index ?? null;
  const value = index === null ? "—" : `${index.toFixed(1).replace(".0", "").replace(".", ",")}%`;
  const tone: D4Tone = index === null ? "neutral" : index >= 99 ? "success" : index >= 95 ? "warning" : "danger";
  const found = flags.filter((f) => f.count > 0);
  return (
    <CardD4
      wide
      title="Auditoria do motor"
      description="O que o motor fez de errado, medido do rastro de cada conversa — sem depender de alguém reparar. Meta: 100%."
    >
      <D4Seg label="Período da auditoria" value={period} onChange={onPeriod} options={periods} />
      {error ? <ErrorD4>{error}</ErrorD4> : null}
      {!data && !error ? <Skeleton className="h-24 w-full" /> : null}
      {data ? (
        <>
          <div className="d4-ag-hero">
            <div>
              <span className="d4-ag-hint">Índice do motor</span>
              <strong className="d4-ag-hero-n">{value}</strong>
            </div>
            <div>
              <span className="d4-ag-meter" data-d4-tone={tone === "neutral" ? undefined : tone} aria-hidden>
                <span style={{ width: `${Math.min(100, index ?? 0)}%` }} />
              </span>
              <span className="d4-ag-hint">
                Meta: 100% ·{" "}
                {data.conversations === 0
                  ? "nenhuma conversa no período"
                  : `${data.withDefects} ${data.withDefects === 1 ? "conversa com defeito" : "conversas com defeito"} de ${data.conversations.toLocaleString("pt-BR")} atendidas · ${data.turns.toLocaleString("pt-BR")} ${data.turns === 1 ? "turno" : "turnos"}${data.truncated ? " (período truncado)" : ""}`}
              </span>
            </div>
          </div>
          <h4 className="d4-ag-label">Defeitos encontrados</h4>
          <BarListD4 items={flags} />
          {data.totalItems > 0 ? (
            <ExamplesD4<F | "all">
              summary={`Ver as conversas com defeito (${data.totalItems})`}
              filterLabel="Defeito"
              value={only}
              onChange={onOnly}
              hint={found.find((f) => f.id === only)?.title}
              options={[{ value: "all", label: "Todos" }, ...found.map((f) => ({ value: f.id, label: `${f.label} (${f.count})` }))]}
            >
              {data.items.map((it) => (
                <li key={it.id} className="d4-ag-sub">
                  <div className="d4-ag-row">
                    <ConversationLinkD4 number={it.number} />
                    {it.contact ? <span className="d4-ag-strong">{it.contact}</span> : null}
                  </div>
                  <ul className="d4-ag-notes">
                    {it.findings.map((f, i) => (
                      <li key={i} className="d4-ag-keyh">
                        <D4Badge tone="warning">{f.label}</D4Badge>
                        <span>{f.detail}</span>
                        <span className="d4-ag-hint">{f.at}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ExamplesD4>
          ) : null}
        </>
      ) : null}
    </CardD4>
  );
}

/* ── Qualidade da resposta ───────────────────────────────────────────────── */

export type QualityViewD4<K extends string, C extends string> = {
  /** "Análise de … a …, feita em … · custo …" */
  caption: string;
  tiles: Array<{ label: string; value: string; detail: string }>;
  live: string | null;
  themes: Array<{ theme: string; checked: number; flagged: number; share: string }>;
  kinds: Array<BarD4 & { id: K }>;
  kind: K | "all";
  onKind: (k: K | "all") => void;
  claims: Array<{ id: string; number: number | null; at: string; theme: string; kind: string; claim: string; rulesOnly: boolean }>;
  claimsTotal: number;
  categories: Array<BarD4 & { id: C }>;
  category: C | "all";
  onCategory: (c: C | "all") => void;
  handling: Array<{ id: string; number: number | null; category: string; excerpt: string; why: string }>;
  handlingTotal: number;
  showClaims: boolean;
  showHandling: boolean;
};

export function ReplyQualityD4<P extends string, S extends string, K extends string, C extends string>({
  period,
  periods,
  onPeriod,
  size,
  sizes,
  onSize,
  estimate,
  estimateError,
  canStart,
  starting,
  onStart,
  progress,
  error,
  loading,
  view,
}: {
  period: P;
  periods: Array<{ value: P; label: string }>;
  onPeriod: (p: P) => void;
  size: S;
  sizes: Array<{ value: S; label: string }>;
  onSize: (s: S) => void;
  estimate: string;
  estimateError: boolean;
  canStart: boolean;
  starting: boolean;
  onStart: () => void;
  progress: { text: string; done: number; total: number } | null;
  error: string | null;
  loading: boolean;
  view: QualityViewD4<K, C> | null;
}) {
  return (
    <CardD4
      wide
      title="Qualidade da resposta"
      description="O que saiu para o cliente sem estar nos materiais e como o agente conduziu a conversa — numa amostra do período, conferida por um modelo. É estimativa: confira os exemplos."
    >
      <div className="d4-ag-runrow">
        <D4Seg label="Período da análise" value={period} onChange={onPeriod} options={periods} />
        <D4Seg label="Tamanho da amostra" value={size} onChange={onSize} options={sizes} />
        <button type="button" className="d4-btn d4-ag-add" disabled={!canStart} onClick={onStart}>
          {starting ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconPlayerPlay aria-hidden />}
          <span>Analisar período</span>
        </button>
      </div>
      <p className={estimateError ? "d4-ag-err" : "d4-ag-hint"}>{estimate}</p>
      {progress ? <ProgressD4 {...progress} /> : null}
      {error ? <ErrorD4>{error}</ErrorD4> : null}
      {loading ? <Skeleton className="h-24 w-full" /> : null}
      {!loading && !view && !progress ? <p className="d4-ag-hint">Nenhuma análise ainda. Escolha o período e clique em Analisar período.</p> : null}
      {view ? (
        <>
          <p className="d4-ag-hint">{view.caption}</p>
          <TilesD4 items={view.tiles} />
          {view.live ? <p className="d4-ag-hint">{view.live}</p> : null}
          <div className="d4-ag-g2">
            {view.showClaims ? (
              <section className="d4-ag-stack">
                <h4 className="d4-ag-label">Afirmações sem fonte</h4>
                {view.themes.length > 0 ? (
                  <div className="d4-stbl-wrap" tabIndex={0} role="region" aria-label="Afirmações sem fonte por assunto">
                    <table className="d4-stbl d4-ag-tbl">
                      <thead>
                        <tr>
                          <th scope="col">Assunto</th>
                          <th scope="col">Conferidas</th>
                          <th scope="col">Com afirmação sem fonte</th>
                        </tr>
                      </thead>
                      <tbody>
                        {view.themes.map((t) => (
                          <tr key={t.theme}>
                            <th scope="row">{t.theme}</th>
                            <td>{t.checked}</td>
                            <td>
                              {t.flagged} <span className="d4-ag-hint">({t.share})</span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}
                <BarListD4 items={view.kinds} />
                {view.claimsTotal > 0 ? (
                  <ExamplesD4<K | "all">
                    summary={`Ver exemplos (${view.claimsTotal})`}
                    filterLabel="Tipo de afirmação"
                    value={view.kind}
                    onChange={view.onKind}
                    options={[{ value: "all", label: "Todas" }, ...view.kinds.filter((k) => k.count > 0).map((k) => ({ value: k.id, label: `${k.label} (${k.count})` }))]}
                  >
                    {view.claims.map((e) => (
                      <li key={e.id} className="d4-ag-sub">
                        <div className="d4-ag-row">
                          <ConversationLinkD4 number={e.number} />
                          <D4Badge tone="warning">{e.kind}</D4Badge>
                          {e.rulesOnly ? <D4Badge>Checagem por modelo desligada</D4Badge> : null}
                        </div>
                        <p>“{e.claim}”</p>
                        <p className="d4-ag-hint">
                          {e.theme} · {e.at}
                        </p>
                      </li>
                    ))}
                  </ExamplesD4>
                ) : null}
              </section>
            ) : null}
            {view.showHandling ? (
              <section className="d4-ag-stack">
                <h4 className="d4-ag-label">Condução da conversa</h4>
                <BarListD4 items={view.categories} />
                {view.handlingTotal > 0 ? (
                  <ExamplesD4<C | "all">
                    summary={`Ver exemplos (${view.handlingTotal})`}
                    filterLabel="Problema na condução"
                    value={view.category}
                    onChange={view.onCategory}
                    options={[{ value: "all", label: "Todos" }, ...view.categories.filter((c) => c.count > 0).map((c) => ({ value: c.id, label: `${c.label} (${c.count})` }))]}
                  >
                    {view.handling.map((e) => (
                      <li key={e.id} className="d4-ag-sub">
                        <div className="d4-ag-row">
                          <ConversationLinkD4 number={e.number} />
                          <D4Badge tone="warning">{e.category}</D4Badge>
                        </div>
                        {e.excerpt ? <p>“{e.excerpt}”</p> : null}
                        {e.why ? <p className="d4-ag-hint">{e.why}</p> : null}
                      </li>
                    ))}
                  </ExamplesD4>
                ) : null}
              </section>
            ) : null}
          </div>
        </>
      ) : null}
    </CardD4>
  );
}

/** Andamento de um trabalho em segundo plano. */
export function ProgressD4({ text, done, total, children }: { text: string; done: number; total: number; children?: React.ReactNode }) {
  const pct = total ? Math.round((done / total) * 100) : 3;
  return (
    <div className="d4-ag-sub">
      <div className="d4-ag-line">
        <p className="d4-ag-ok" role="status">
          <IconLoader2 className="animate-spin" aria-hidden />
          <span>
            {text} {done}/{total || "…"}
          </span>
        </p>
        {children}
      </div>
      <div className="d4-ag-meter" role="progressbar" aria-label={text} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
        <span style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ── Relatório de ações ──────────────────────────────────────────────────── */

type FilterOption = { value: string; label: string };

/** Filtro com mais de uma escolha, no desenho do seletor. */
function FilterD4({ label, all, options, selected, onChange }: { label: string; all: string; options: FilterOption[]; selected: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = React.useState(false);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const id = React.useId();
  const chosen = options.filter((o) => selected.includes(o.value));
  const text = selected.length === 0 ? all : selected.length === 1 ? (chosen[0]?.label ?? "1 escolhida") : `${selected.length} escolhas`;
  return (
    <div className="d4-ag-field">
      <span id={`${id}-l`} className="d4-ag-label">
        {label}
      </span>
      <DropdownMenu open={open} onOpenChange={setOpen} className="d4-ag-mm">
        <DropdownMenuTrigger ref={trigger} className="d4-ag-trigger" aria-haspopup="dialog" aria-labelledby={`${id}-l ${id}-v`}>
          <span id={`${id}-v`}>{text}</span>
          <IconChevronDown aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          role="dialog"
          aria-labelledby={undefined}
          aria-label={label}
          className="d4-ag-pop d4-ag-fpop"
          onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.preventDefault();
            setOpen(false);
            trigger.current?.focus();
          }}
        >
          <div className="d4-ag-picks">
            {options.map((o, i) => (
              <label key={o.value} className="d4-ag-checkline">
                <input
                  type="checkbox"
                  className="d4-check"
                  autoFocus={i === 0}
                  checked={selected.includes(o.value)}
                  onChange={(e) => onChange(e.target.checked ? [...selected, o.value] : selected.filter((v) => v !== o.value))}
                />
                <span>{o.label}</span>
              </label>
            ))}
          </div>
          <div className="d4-ag-line">
            <button type="button" className="d4-btn" data-variant="ghost" disabled={selected.length === 0} onClick={() => onChange([])}>
              Limpar
            </button>
            <button
              type="button"
              className="d4-btn d4-ag-add"
              onClick={() => {
                setOpen(false);
                trigger.current?.focus();
              }}
            >
              Pronto
            </button>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export type ActionRowD4 = {
  id: string;
  when: string;
  client: string;
  phone: string | null;
  number: number | null;
  test: boolean;
  action: string;
  detail: string;
  reason: string | null;
  rule: string | null;
  theme: string | null;
  status: { label: string; tone: D4Tone };
  clientMessage: string;
};

export function ActionsReportD4<P extends string>({
  period,
  periods,
  onPeriod,
  custom,
  onCustom,
  search,
  onSearch,
  filters,
  hasFilters,
  onClear,
  summary,
  truncated,
  busy,
  error,
  exportError,
  exporting,
  canExport,
  onExport,
  rows,
  pager,
}: {
  period: P;
  periods: Array<{ value: P; label: string }>;
  onPeriod: (p: P) => void;
  /** Só com "Escolher". */
  custom: { from: string; to: string } | null;
  onCustom: (v: { from: string; to: string }) => void;
  search: string;
  onSearch: (v: string) => void;
  filters: Array<{ label: string; all: string; options: FilterOption[]; selected: string[]; onChange: (v: string[]) => void }>;
  hasFilters: boolean;
  onClear: () => void;
  summary: string;
  truncated: string | null;
  busy: boolean;
  error: string | null;
  exportError: string | null;
  exporting: boolean;
  canExport: boolean;
  onExport: () => void;
  rows: ActionRowD4[] | null;
  pager: { text: string; prev: (() => void) | null; next: (() => void) | null } | null;
}) {
  const [text, setText] = React.useState(search);
  const [open, setOpen] = React.useState<string | null>(null);
  return (
    <CardD4 wide title="Relatório de ações" description="Tudo o que o agente fez nas conversas, e o que ele tentou e foi barrado pela configuração.">
      <D4Seg label="Período do relatório" value={period} onChange={onPeriod} options={periods} />
      {custom ? (
        <div className="d4-ag-pair">
          <FieldD4 label="De">
            <Input type="date" value={custom.from} max={custom.to} onChange={(e) => onCustom({ ...custom, from: e.target.value })} />
          </FieldD4>
          <FieldD4 label="Até">
            <Input type="date" value={custom.to} min={custom.from} onChange={(e) => onCustom({ ...custom, to: e.target.value })} />
          </FieldD4>
        </div>
      ) : null}
      <form
        role="search"
        className="d4-ag-li-add d4-ag-asrch"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch(text);
        }}
      >
        <input
          type="search"
          value={text}
          placeholder="Cliente, telefone, mensagem ou nº da conversa"
          aria-label="Buscar nas ações"
          onChange={(e) => {
            setText(e.target.value);
            if (!e.target.value) onSearch("");
          }}
        />
        <button type="submit" className="d4-btn d4-ag-add">
          <IconSearch aria-hidden />
          <span>Buscar</span>
        </button>
      </form>
      <div className="d4-ag-fgrid">
        {filters.map((f) => (
          <FilterD4 key={f.label} {...f} />
        ))}
      </div>
      <div className="d4-ag-line">
        <p className="d4-ag-hint" role="status">
          {summary}
        </p>
        <div className="d4-ag-acts">
          {hasFilters ? (
            <button
              type="button"
              className="d4-btn"
              data-variant="ghost"
              onClick={() => {
                setText("");
                onClear();
              }}
            >
              Limpar filtros
            </button>
          ) : null}
          <button type="button" className="d4-btn d4-ag-add" disabled={!canExport || exporting} onClick={onExport}>
            {exporting ? <IconLoader2 className="animate-spin" aria-hidden /> : <IconDownload aria-hidden />}
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>
      {exportError ? <ErrorD4>{exportError}</ErrorD4> : null}
      {truncated ? (
        <div className="d4-callout d4-ag-callout" data-d4-tone="warning">
          <IconAlertTriangle aria-hidden />
          <p className="d4-callout-text">{truncated}</p>
        </div>
      ) : null}
      {error ? <ErrorD4>{error}</ErrorD4> : null}
      {!rows && !error ? <Skeleton className="h-32 w-full" /> : null}
      {rows?.length === 0 ? <p className="d4-ag-hint">Nenhuma ação com esses filtros no período.</p> : null}
      {rows && rows.length > 0 ? (
        <div className="d4-stbl-wrap" tabIndex={0} role="region" aria-label="Lista de ações" aria-busy={busy}>
          <table className="d4-stbl d4-ag-acttbl">
            <thead>
              <tr>
                <th scope="col">Quando</th>
                <th scope="col">Cliente</th>
                <th scope="col">Ação</th>
                <th scope="col">Detalhe</th>
                <th scope="col">Assunto</th>
                <th scope="col">Situação</th>
                <th scope="col">
                  <span className="d4-sr">Ver mais</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const on = open === r.id;
                return (
                  <React.Fragment key={r.id}>
                    <tr>
                      <td>{r.when}</td>
                      <td>
                        <span className="d4-ag-keyh">
                          {r.client}
                          {r.test ? <D4Badge tone="warning">teste</D4Badge> : null}
                        </span>
                      </td>
                      <td>{r.action}</td>
                      <td>
                        {r.detail || "—"}
                        {r.reason ? <span className="d4-ag-hint">{r.reason}</span> : null}
                      </td>
                      <td>{r.theme ?? <span className="d4-ag-hint">Sem assunto</span>}</td>
                      <td>
                        <D4Badge tone={r.status.tone}>{r.status.label}</D4Badge>
                      </td>
                      <td className="d4-stbl-act">
                        <button
                          type="button"
                          className="d4-btn"
                          data-variant="icon"
                          aria-expanded={on}
                          aria-label={`Ver mais de ${r.action}, ${r.client}, ${r.when}`}
                          onClick={() => setOpen(on ? null : r.id)}
                        >
                          <IconChevronDown aria-hidden />
                        </button>
                      </td>
                    </tr>
                    {on ? (
                      <tr className="d4-ag-actmore">
                        <td colSpan={7}>
                          <dl className="d4-ag-mark">
                            <dt>Mensagem do cliente</dt>
                            <dd>{r.clientMessage || "—"}</dd>
                            <dt>{r.action}</dt>
                            <dd>{r.detail || "—"}</dd>
                            {r.phone ? (
                              <>
                                <dt>Telefone</dt>
                                <dd>{r.phone}</dd>
                              </>
                            ) : null}
                            {r.rule ? (
                              <>
                                <dt>Atalho</dt>
                                <dd>{r.rule}</dd>
                              </>
                            ) : null}
                            <dt>Origem</dt>
                            <dd>{r.test ? "Número de teste" : "Conversa real"}</dd>
                          </dl>
                          {r.number ? <ConversationLinkD4 number={r.number} /> : null}
                        </td>
                      </tr>
                    ) : null}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}
      {pager ? (
        <div className="d4-ag-line">
          <p className="d4-ag-hint">{pager.text}</p>
          <div className="d4-ag-acts">
            <button type="button" className="d4-btn d4-ag-add" disabled={!pager.prev} onClick={pager.prev ?? undefined}>
              <IconChevronLeft aria-hidden />
              Anterior
            </button>
            <button type="button" className="d4-btn d4-ag-add" disabled={!pager.next} onClick={pager.next ?? undefined}>
              Próxima
              <IconChevronRight aria-hidden />
            </button>
          </div>
        </div>
      ) : null}
    </CardD4>
  );
}
